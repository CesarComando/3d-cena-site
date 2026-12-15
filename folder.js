'use strict';
const Folder=(()=>{
  let directory=null,rows=[],state='off',generation=0,scanning=false,temporary='',remembered=true;
  const types=['gcode.3mf','gcode','3mf','stl','jpg','jpeg','png','webp','mp4','webm','mov'];
  const extension=file=>types.find(ext=>file.name.toLowerCase().endsWith('.'+ext));
  const read={mode:'read'};
  // Directory handles cannot be serialized to JSON. Store only this handle, never the files.
  function handleStore(action,value){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('3d-cena-folder',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('selection');
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>{
        const db=req.result;
        const tx=db.transaction('selection',action==='get'?'readonly':'readwrite');
        const store=tx.objectStore('selection');
        let op;
        try{op=action==='put'?store.put(value,'folder'):store[action]('folder')}
        catch(error){db.close();reject(error);return}
        tx.oncomplete=()=>{db.close();resolve(op.result)};
        tx.onabort=()=>{db.close();reject(tx.error)};
      };
    });
  }
  async function restore(){
    if(!window.showDirectoryPicker)return;
    const token=generation;
    try{
      const handle=await handleStore('get');
      if(!handle)return;
      const allowed=await handle.queryPermission(read)==='granted';
      if(token!==generation)return;
      directory=handle;
      state=allowed?'ready':'permission';
      show();
    }catch{ /* The browser may have cleared local folder access. */ }
  }
  async function connect(){
    if(!window.showDirectoryPicker){
      const input=document.createElement('input');
      input.type='file';input.webkitdirectory=true;input.multiple=true;
      input.onchange=()=>{
        const files=[...input.files];
        if(!files.length)return;
        temporary=files[0].webkitRelativePath.split('/')[0];
        generation++;state='snapshot';rows=[];
        reconcile(files.filter(f=>f.webkitRelativePath.split('/').length===2&&extension(f)));
      };
      input.click();return;
    }
    try{
      const handle=directory&&state==='permission'?directory:
        await window.showDirectoryPicker({id:'models',mode:'read',startIn:'desktop'});
      if(await handle.requestPermission(read)!=='granted')return;
      directory=handle;generation++;rows=[];state='ready';remembered=true;
      show();
      try{await handleStore('put',handle)}catch{remembered=false;draw()}
    }catch(err){
      if(err.name!=='AbortError')toast(t('Папка недоступна. Выберите папку с моделями.','Mape nav pieejama. Izvēlieties modeļu mapi.'));
    }
  }
  async function disconnect(){
    linked=null;
    generation++;directory=null;temporary='';rows=[];state='off';draw();
    try{await handleStore('delete')}catch{ /* No persistent storage available. */ }
  }
  function show(){
    draw();
    if(directory&&state==='ready')refresh();
  }
  async function refresh(){
    if(!directory||scanning||state!=='ready')return;
    const token=generation;
    scanning=true;
    try{
      const files=[];
      for await(const entry of directory.values()){
        if(token!==generation)return;
        if(entry.kind!=='file'||!extension(entry)||entry.name.startsWith('.'))continue;
        try{files.push(await entry.getFile())}catch(err){if(err.name!=='NotFoundError')throw err}
      }
      const results=new Map();
      for(const file of files){
        if(!['3mf','stl'].includes(extension(file)))continue;
        const result=await resultFor(file);
        if(result)results.set(file,result);
      }
      if(token===generation){
        reconcile(files,results);
        await updateLinked();
      }
    }catch(err){
      if(token===generation){
        state=err.name==='NotAllowedError'?'permission':'missing';
        rows=[];draw();
      }
    }finally{scanning=false}
  }
  async function resultFor(file){
    if(!directory||state!=='ready'||!['3mf','stl'].includes(extension(file)))return;
    try{
      const summaries=await directory.getDirectoryHandle('Расчёты 3D');
      const handle=await summaries.getFileHandle(file.name+'.json');
      const summary=await handle.getFile();
      if(summary.size>2e6)return;
      const result=JSON.parse(await summary.text());
      if(result.version!=='3d-cena-1'||result.source!==file.name||result.size!==file.size||
          !Number.isSafeInteger(result.modified)||Math.abs(result.modified-file.lastModified)>1)return;
      if(result.status==='ready'&&(!Array.isArray(result.flags)||!Array.isArray(result.plates)||
        !result.plates.length||result.plates.length>100||!result.plates.every(p=>
          /^plate_\d+$/.test(p.name)&&typeof p.header==='string'&&p.header.length<65536&&
          Number.isSafeInteger(p.tools)&&p.tools>=0)))return;
      return result;
    }catch{ /* The local helper is optional. */ }
  }
  async function updateLinked(){
    if(tab!=='calc'||!linked||$('modal').open)return;
    const row=rows.find(r=>r.files[0].name===linked.name);
    if(!row||row.signature===linked.signature||row===linked.pending)return;
    const file=row.files[0];
    if(!linked.signature){
      if(file.size!==linked.size||file.lastModified!==linked.time)return;
      if(linked.status===row.result?.status){linked.signature=row.signature;return}
    }
    if(linked.dirty){
      linked.pending=row;
      $('newSource')?.removeAttribute('hidden');
      return;
    }
    const link=linked;
    await (row.pending??=preview(row));
    if(link!==linked||tab!=='calc')return;
    try{await importBambu(file,{row,auto:true,link})}catch(err){report(err)}
  }
  function reconcile(files,results=new Map()){
    const groups=new Map();
    for(const file of files){
      const name=file.name.slice(0,-extension(file).length-1);
      const key=name.toLowerCase();
      if(!groups.has(key))groups.set(key,{name,files:[]});
      groups.get(key).files.push(file);
    }
    const previous=new Map(rows.map(r=>[r.signature,r]));
    const next=[...groups.values()].map(group=>{
      group.files.sort((a,b)=>types.indexOf(extension(a))-types.indexOf(extension(b)));
      const result=results.get(group.files[0]);
      const signature=JSON.stringify([group.files.map(f=>[f.name,f.lastModified,f.size]),result]);
      const modified=Math.max(...group.files.map(f=>f.lastModified));
      return previous.get(signature)||{...group,signature,modified,result};
    }).sort((a,b)=>b.modified-a.modified||a.name.localeCompare(b.name));
    if(state==='ready'&&rows.length===next.length&&rows.every((r,i)=>r===next[i]))return;
    rows=next;draw();queue();
  }
  function summary(result){
    if(result?.status==='working')return t('Идёт нарезка…','Sagriež…');
    if(result?.status==='error')return t('Проверьте в Bambu Studio','Pārbaudiet Bambu Studio');
    if(result?.status!=='ready')return '';
    if(result.plates.length>1)return result.plates.length+t(' столов',' platformas');
    try{
      const {header,tools}=result.plates[0];
      const {hours,min,colors}=Bambu.parse(header,tools);
      return num(colors.reduce((s,c)=>s+c.g,0))+t(' г · ',' g · ')+hours+t(' ч ',' h ')+Math.floor(min)+t(' мин',' min');
    }catch{return t('Проверьте файл','Pārbaudiet failu')}
  }
  function draw(){
    const area=$('workspace');
    if(!area)return;
    const live=state==='ready';
    const title=directory?.name||temporary||t('Мои модели','Mani modeļi');
    const hints={
      off:window.showDirectoryPicker?t('Выберите папку «Мои модели». Новые файлы появятся здесь автоматически.','Izvēlieties modeļu mapi. Jaunie faili šeit parādīsies automātiski.'):
        t('Выберите папку. Для автообновления откройте сайт в Chrome или Edge на ПК.','Izvēlieties mapi. Automātiskai atjaunošanai datorā izmantojiet Chrome vai Edge.'),
      ready:t('Автообновление каждые 5 секунд. Нажмите на модель для расчёта.','Atjauno ik pēc 5 sekundēm. Nospiediet uz modeļa, lai aprēķinātu izmaksas.'),
      permission:t('Подтвердите доступ для обновления списка.','Apstipriniet piekļuvi, lai atjaunotu sarakstu.'),
      snapshot:t('Для обновления выберите папку ещё раз.','Lai atjaunotu, vēlreiz izvēlieties mapi.'),
      missing:t('Папка недоступна. Выберите её заново.','Mape nav pieejama. Izvēlieties to vēlreiz.')
    };
    const connectLabel=state==='permission'?t('Разрешить доступ','Atļaut piekļuvi'):
      state==='off'?t('Подключить папку','Pievienot mapi'):t('Выбрать папку','Izvēlēties mapi');
    area.innerHTML=`<div class="row folderHead"><div><h2>${icon('folder',23)}${escapeHTML(title)}${live||temporary?'<small>'+rows.length+'</small>':''}</h2>
      <p class="hint">${hints[state]} ${live&&!remembered?t('После закрытия подключите папку заново.','Pēc aizvēršanas vēlreiz pievienojiet mapi.'):''}</p></div>
      <div class="actions">${live?square('refreshFolder',t('Обновить','Atjaunot'),'reset'):''}
      ${btn('connectFolder',connectLabel,'folder',live?'':'primary')}
      ${state!=='off'?square('disconnectFolder',t('Отключить папку','Atvienot mapi'),'close'):''}</div></div>
      ${rows.length?`<div class="models">${rows.map((r,i)=>btn('folderItem',`<span class="cover">${r.photo?'<img alt="" src="'+r.photo+'">':icon('cube',38)}</span><strong>${escapeHTML(r.name)}</strong><small>${r.files.map(f=>extension(f).toUpperCase()).join(' + ')}</small>`,'','model',i)).join('')}</div>`:
        '<p class="folderTypes">'+t('Положите сюда STL, 3MF, G-code, фото или видео. Для обложки дайте фото и модели одинаковое имя.','Pievienojiet STL, 3MF, G-code, foto vai video. Vākam piešķiriet foto un modelim vienādu nosaukumu.')+'</p>'}`;
    area.querySelectorAll('.model').forEach((el,i)=>{
      const info=summary(rows[i].result);
      if(info){
        const label=document.createElement('span');
        label.className='summary';
        label.textContent=info;
        el.append(label);
      }
    });
    filter();
  }
  function filter(){
    const q=$('search')?.value.trim().toLowerCase()||'';
    for(const button of document.querySelectorAll('.model'))button.hidden=!button.textContent.toLowerCase().includes(q);
  }
  function mesh(file){
    return new Promise(resolve=>{
      const worker=new Worker('./mesh.js');
      const finish=value=>{clearTimeout(timer);worker.terminate();resolve(value)};
      const timer=setTimeout(()=>finish(null),10000);
      worker.onmessage=e=>finish(e.data);
      worker.onerror=()=>finish(null);
      worker.postMessage(file);
    });
  }
  function videoFrame(file){
    return new Promise(resolve=>{
      const video=document.createElement('video');
      const url=URL.createObjectURL(file);
      const finish=value=>{clearTimeout(timer);URL.revokeObjectURL(url);video.removeAttribute('src');resolve(value)};
      const timer=setTimeout(()=>finish(null),6000);
      video.muted=true;video.playsInline=true;video.preload='auto';
      video.onerror=()=>finish(null);
      video.onloadeddata=()=>{
        const canvas=document.createElement('canvas');
        const scale=Math.min(1,480/Math.max(video.videoWidth,video.videoHeight));
        canvas.width=video.videoWidth*scale;canvas.height=video.videoHeight*scale;
        canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);
        canvas.toBlob(finish);
      };
      video.src=url;
    });
  }
  async function preview(r){
    const order=['jpg','jpeg','png','webp','mp4','webm','mov','gcode.3mf','3mf','gcode','stl'];
    for(const file of [...r.files].sort((a,b)=>order.indexOf(extension(a))-order.indexOf(extension(b)))){
      try{
        const type=extension(file);
        const blob=type==='stl'?await mesh(file):/^(mp4|webm|mov)$/.test(type)?await videoFrame(file):
          /3mf|gcode/.test(type)?await Bambu.cover(file):file;
        if(!blob)continue;
        r.photo=await Pictures.compress(blob);
        r.external=order.indexOf(type)<7;
        break;
      }catch{ /* A broken image should not hide the rest of the folder. */ }
    }
    if(!r.photo&&r.result?.preview){
      try{
        const bytes=Uint8Array.from(atob(r.result.preview),c=>c.charCodeAt(0));
        r.photo=await Pictures.compress(new Blob([bytes],{type:'image/jpeg'}));
        r.external=true;
      }catch{ /* Ignore an invalid optional preview. */ }
    }
    r.done=true;
    const el=$('workspace')?.querySelectorAll('.cover')[rows.indexOf(r)];
    if(el&&r.photo)el.innerHTML='<img alt="" src="'+r.photo+'">';
  }
  let processing=false;
  async function queue(){
    if(processing)return;
    processing=true;
    try{
      let row;
      while((row=rows.find(r=>!r.done)))await (row.pending??=preview(row));
    }finally{processing=false}
  }
  async function open(i){
    const row=rows[i];
    if(!row)return;
    await (row.pending??=preview(row));
    if(!rows.includes(row)||tab!=='folder')return;
    const file=row.files[0];
    if(isModel(file))return importBambu(file,{row});
    const draft=Model.blank(row.name.slice(0,250));
    if(row.photo)draft.photo=row.photo;
    start(draft);
    toast(t('Введите вес и время печати или вставьте их через Ctrl+V.','Ievadiet svaru un drukas laiku vai ielīmējiet ar Ctrl+V.'));
  }
  function tick(){if(!document.hidden&&(tab==='folder'||tab==='calc'&&linked)&&state==='ready')refresh()}
  setInterval(tick,5000);
  document.addEventListener('visibilitychange',tick);
  window.addEventListener('focus',tick);
  return {connect,disconnect,restore,show,refresh,filter,open,mesh,resultFor};
})();
