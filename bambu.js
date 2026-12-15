'use strict';
const Bambu=(()=>{
  // Read the ZIP directory once. Meshes stay compressed.
  async function archive(file) {
    const bytes=async (start,end)=>new DataView(await file.slice(start,end).arrayBuffer());
    const tail=await bytes(Math.max(0,file.size-65557),file.size);
    let pos=tail.byteLength-22;
    while(pos>=0&&tail.getUint32(pos,true)!==0x06054b50)pos--;
    if(pos<0)throw Error('slice');
    const start=tail.getUint32(pos+16,true),size=tail.getUint32(pos+12,true);
    if(size>16e6||start+size>file.size)throw Error('badfile');
    const directory=await bytes(start,start+size),entries=[];
    for(let i=0;i<size;){
      const u16=k=>directory.getUint16(i+k,true),u32=k=>directory.getUint32(i+k,true);
      if(u32(0)!==0x02014b50)break;
      const name=new TextDecoder().decode(new Uint8Array(directory.buffer,i+46,u16(28)));
      const offset=u32(42),compressed=u32(20),method=u16(10);
      if(/\.gcode$|(?:^|\/)(?:plate_\d+(?:_small)?|thumbnail)\.(?:png|jpe?g)$|^Metadata\/(?:model|project)_settings\.config$/i.test(name))entries.push({name,async stream(){
        const h=await bytes(offset,offset+30);
        if(h.getUint32(0,true)!==0x04034b50)throw Error('badfile');
        const from=offset+30+h.getUint16(26,true)+h.getUint16(28,true);
        const data=file.slice(from,from+compressed).stream();
        if(method===0)return data;
        if(method!==8||!globalThis.DecompressionStream)throw Error('unzip');
        return data.pipeThrough(new DecompressionStream('deflate-raw'));
      }});
      i+=46+u16(28)+u16(30)+u16(32);
    }
    return entries;
  }
  async function plates(file){
    if(/\.gcode$/i.test(file.name))return [{name:file.name,stream:()=>file.stream()}];
    const entries=await archive(file);
    const codes=entries.filter(e=>/\.gcode$/i.test(e.name));
    if(!codes.length){
      const readConfig=async name=>{
        const entry=entries.find(e=>e.name.toLowerCase()==='metadata/'+name+'_settings.config');
        return entry?(await previewBlob(entry)).text():'';
      };
      const model=await readConfig('model');
      const project=JSON.parse(await readConfig('project')||'{}');
      const tables=[...model.matchAll(/<plate\b[^>]*>([\s\S]*?)<\/plate>/gi)];
      if(!tables.length)tables.push(['','']);
      return tables.map(([,xml],i)=>{
        const id=xml.match(/key="plater_id"\s+value="(\d+)"/)?.[1]||i+1;
        const count=xml.match(/<model_instance\b/g)?.length;
        const colors=Array.from({length:Math.min(4,project.filament_type?.length||1)},(_,n)=>
          material(project,n,0));
        return {name:'plate_'+id,preview:entries.find(e=>e.name.toLowerCase()==='metadata/plate_'+id+'.png')||
          entries.find(e=>/thumbnail\.(png|jpe?g)$/i.test(e.name)),
          draft:{printerName:project.printer_model||project.printer_settings_id,count,colors,hours:0,min:0,changes:0}};
      });
    }
    for(const entry of codes){
      const base=entry.name.slice(0,-6).toLowerCase();
      const find=stem=>entries.find(e=>e.name.toLowerCase().replace(/\.(png|jpe?g)$/,'')===stem);
      entry.preview=find(base)||find(base+'_small');
      if(!entry.preview&&codes.length===1)entry.preview=find('metadata/thumbnail');
    }
    return codes;
  }
  async function previewBlob(entry){
    const reader=(await entry.stream()).getReader();
    const chunks=[];
    let size=0;
    try{
      while(true){
        const {value,done}=await reader.read();
        if(done)break;
        size+=value.length;
        if(size>4*1024*1024)throw Error('photo');
        chunks.push(value);
      }
    }finally{await reader.cancel()}
    return new Blob(chunks,{type:/png$/i.test(entry.name)?'image/png':'image/jpeg'});
  }
  function embeddedPreview(text){
    const blocks=[...text.matchAll(/^;\s*thumbnail(?:_JPG|_PNG)? begin (\d+)x(\d+)[^\n]*\n([\s\S]*?)^;\s*thumbnail(?:_JPG|_PNG)? end/gim)];
    const block=blocks.sort((a,b)=>b[1]*b[2]-a[1]*a[2])[0];
    if(!block)return;
    try{
      const binary=atob(block[3].replace(/[;\s]/g,''));
      return new Blob([Uint8Array.from(binary,c=>c.charCodeAt(0))],{type:binary.charCodeAt(0)===255?'image/jpeg':'image/png'});
    }catch{ /* A broken thumbnail must not prevent importing print data. */ }
  }
  function material(profile,index,g){
    const value=k=>String(profile[k]?.[index]||'').replace(/^"|"$/g,'').slice(0,200);
    const type=value('filament_type'),vendor=value('filament_vendor'),label=value('filament_settings_id');
    const hex=value('filament_colour').slice(0,7);
    return {g,type,vendor,label,...(/^#[0-9a-f]{6}$/i.test(hex)?{hex}:{})};
  }
  function parse(text,tools=0) {
    const field=regex=>text.match(regex)?.[1]?.trim()||'';
    const list=regex=>field(regex).split(/[,;]/).map(v=>v.trim());
    const weights=list(/^;\s*(?:total )?filament (?:weight|used)\s*\[g\]\s*[:=]\s*([0-9.,; \t]+)/im);
    const slots=list(/^;\s*filament\s*:\s*([\d, ]+)/im);
    const profile={
      filament_type:list(/^;\s*filament_type\s*=\s*(.+)$/im),
      filament_colour:list(/^;\s*filament_colou?r\s*=\s*(.+)$/im),
      filament_vendor:list(/^;\s*filament_vendor\s*=\s*(.+)$/im),
      filament_settings_id:list(/^;\s*filament_settings_id\s*=\s*(.+)$/im)
    };
    const colors=[];
    weights.forEach((v,i)=>{
      if(+v>0){
        const index=(+slots[i]||i+1)-1;
        colors.push(material(profile,index,+v));
      }
    });
    if(colors.length>4)throw Error('tooMany');
    const duration=field(/total estimated time\s*[:=]\s*([^;\r\n]+)/i)||
      field(/(?:estimated printing time(?: \(normal mode\))?|model printing time|print time)\s*[:=]\s*([^;\r\n]+)/i);
    let seconds=0;
    for(const [,n,u] of duration.matchAll(/(\d+(?:\.\d+)?)\s*([dhms])/gi))
      seconds+=Number(n)*({d:86400,h:3600,m:60,s:1})[u.toLowerCase()];
    if(!seconds&&/^\d+:\d\d:\d\d$/.test(duration))seconds=duration.split(':').reduce((n,v)=>n*60+Number(v),0);
    if(!seconds)throw Error('slice');
    if(!colors.length)throw Error('noWeight');
    const swaps=field(/^;\s*(?:total )?(?:filament changes?|filament_change_times|tool ?changes?|number of tool changes)\s*[:=]\s*(\d+)/im);
    // Bambu Studio's multi-material counter includes the first tool selection.
    const changes=swaps!==''?Number(swaps):colors.length===1?0:Math.max(0,tools-(/BambuStudio/i.test(text)?0:1));
    const ids=list(/^;\s*model label id\s*[:=]\s*([\d,; \t]+)/im).filter(Boolean);
    const count=ids.length||undefined;
    const printerName=field(/^;\s*printer_model\s*=\s*(.+)$/im)||field(/^;\s*printer_settings_id\s*=\s*(.+)$/im);
    return {hours:Math.floor(seconds/3600),min:+((seconds%3600)/60).toFixed(4),changes,colors,count,printerName};
  }
  async function read(entry) {
    const reader=(await entry.stream()).pipeThrough(new TextDecoderStream()).getReader();
    let head='',tail='',rest='',tools=0,size=0;
    try{
      while(true){
        const {value='',done}=await reader.read();
        if((size+=value.length)>1024**3)throw Error('badfile');
        if(head.length<256*1024)head+=value.slice(0,256*1024-head.length);
        tail=(tail+value).slice(-65536);
        const chunk=rest+value;
        const end=done?chunk.length:chunk.lastIndexOf('\n')+1;
        tools+=(chunk.slice(0,end).match(/^T\d{1,2}\b/gm)||[]).length;
        rest=chunk.slice(end).slice(-1024);
        if(done)break;
      }
    }finally{await reader.cancel()}
    if(!entry.preview)entry.embedded=embeddedPreview(head);
    return parse(head+'\n'+tail,tools);
  }
  async function cover(file){
    if(/\.gcode$/i.test(file.name))return embeddedPreview(await file.slice(0,262144).text());
    const pictures=(await archive(file)).filter(x=>/\.(png|jpe?g)$/i.test(x.name));
    const entry=pictures.find(p=>/plate_\d+\.png$/i.test(p.name))||pictures[0];
    if(entry)return previewBlob(entry);
  }
  return {plates,read,parse,previewBlob,embeddedPreview,cover};
})();
if(typeof module!=='undefined')module.exports=Bambu;
