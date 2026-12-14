'use strict';
const Catalog=(()=>{
  const {check,blank,calculate,validateItem,validateSettings}=Model;
  const uid=()=>'x'+crypto.getRandomValues(new Uint32Array(2)).join('-');
  function record(item,settings,id=uid(),date=new Date().toISOString()){
    validateItem(item,settings);
    const {cost,sales}=calculate(item,settings);
    return {id,date,item:structuredClone(item),cost,currency:settings.currency,
      prices:sales.map(({id,price})=>({id,price}))};
  }
  function validate(data) {
    check(data.version===1&&Array.isArray(data.items)&&new Set(data.items.map(r=>r.id)).size===data.items.length);
    validateSettings(data.settings);
    for(const r of data.items){
      validateItem(r.item,data.settings);
      check(typeof r.id==='string'&&/^x\d+-\d+$/.test(r.id)&&Number.isFinite(Date.parse(r.date)));
      check(Number.isFinite(r.cost)&&r.cost>=0&&['EUR','GBP','USD','PLN'].includes(r.currency));
      check(Array.isArray(r.prices)&&r.prices.every(p=>Number.isFinite(p.price)&&data.settings.channels.some(c=>c.id===p.id)));
    }
    return data;
  }
  function rows(text) {
    const table=[];
    let line=[],value='',quoted=false;
    text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')+'\n';
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(c==='"'&&quoted&&text[i+1]==='"'){value+='"';i++}
      else if(c==='"'&&(quoted||!value))quoted=!quoted;
      else if(!quoted&&(c===';'||c==='\n')){
        line.push(value);
        value='';
        if(c==='\n'){
          if(line.some(s=>s.trim()))table.push(line);
          line=[];
        }
      }else value+=c;
    }
    check(!quoted&&table.length>1);
    return table;
  }
  const number=v=>{
    check(typeof v==='string'&&v.trim()!=='');
    const n=Number(v.replace(',','.'));
    check(Number.isFinite(n));
    return n;
  };
  function example([,name,,type,g,time,,,pack,,,retail,shop]){
    const item=blank(name);
    item.colors=[{id:type==='PLA+'?'plus':type==='PLA'?'pla':'petg',g:number(g)}];
    const minutes=Math.round(number(time)*60);
    return {...item,hours:Math.floor(minutes/60),min:minutes%60,pack:number(pack),custom:{retail:number(retail),shop:number(shop)}};
  }
  const templates=[['Брелок-звезда крепости',8,42],['Магнит крепость',10,48],['Значок-пин',6,30],
    ['Костер (подставка)',25,90],['Формочка для печенья',20,90],['Снежинка на окно',15,90],
    ['Ёлочная игрушка-звезда',12,72],['Медаль соревнований',30,120],['Тейлайт-домик',70,330],
    ['Мини-модель крепости',80,360],['3D-пазл крепости',60,300],['Кубок (сборный)',120,480]];
  function template(index) {
    const [name,g,time]=templates[index];
    return {...blank(name),colors:[{id:'pla',g}],hours:Math.floor(time/60),min:time%60,pack:.2,labor:time*.2};
  }
  const unguard=s=>s.replace(/^'(?=['=+@\s-])/,'');
  function cell(v){
    if(typeof v==='number')return String(v).replace('.',',');
    const safe=String(v).replace(/^(?=['=+@\s-])/,"'");
    return '"'+safe.replaceAll('"','""')+'"';
  }
  function csv(data,label) {
    const {printers,spools,channels}=data.settings;
    const table=[['Изделие','Дата','Принтер','Часы','Минуты','Штук','Смены','Смены учтены','Труд мин','Ставка','Упаковка',
      ...[1,2,3,4].flatMap(n=>['Пластик '+n,'Граммы '+n,'Цвет '+n]),'Валюта','Себестоимость',
      ...channels.flatMap(c=>['Цена '+label(c),'Своя цена '+c.id])]];
    for(const r of data.items){
      const i=r.item;
      const row=[i.name,r.date,printers.find(p=>p.id===i.printer).name,i.hours,i.min,i.count,i.changes,+i.included,i.labor,i.rate,i.pack];
      for(let n=0;n<4;n++){
        const color=i.colors[n],s=color&&spools.find(p=>p.id===color.id);
        row.push(...(s?[s.brand+' '+s.type,color.g,color.hex||'']:['','','']));
      }
      row.push(r.currency,+r.cost.toFixed(6));
      for(const c of channels)row.push(r.prices.find(p=>p.id===c.id)?.price??'',i.custom[c.id]??'');
      table.push(row);
    }
    return '\uFEFF'+table.map(row=>row.map(cell).join(';')).join('\r\n');
  }
  function fromCSV(text,s) {
    const [header,...body]=rows(text);
    if(header[0]==='Код'&&header[1]==='Товар')return body.map(row=>record(example(row),s));
    check(header[0]==='Изделие'&&header[24]==='Себестоимость');
    return body.map(row=>{
      check(row.length===header.length&&row[23]===s.currency);
      const item=blank(unguard(row[0]));
      item.printer=s.printers.find(p=>p.name===unguard(row[2]))?.id;
      [item.hours,item.min,item.count,item.changes,item.included,item.labor,item.rate,item.pack]=row.slice(3,11).map(number);
      check([0,1].includes(item.included));
      item.included=!!item.included;
      item.colors=[];
      for(let k=11;k<23;k+=3)if(row[k]){
        const id=s.spools.find(p=>p.brand+' '+p.type===unguard(row[k]))?.id;
        item.colors.push({id,g:number(row[k+1]),...(row[k+2]?{hex:row[k+2]}:{})});
      }
      header.forEach((v,k)=>{if(v.startsWith('Своя цена ')&&row[k]!=='')item.custom[v.slice(10)]=number(row[k])});
      return record(item,s,uid(),new Date(row[1]).toISOString());
    });
  }
  return {uid,record,validate,templates,template,csv,fromCSV,example};
})();
