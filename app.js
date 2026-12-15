'use strict';
const key='3d-cena-v1';
let data,settings,item,editing='',tab='calc',installPrompt,timer,expanded=false;
let beforePaste;
const copy=structuredClone;
const symbol=()=>currency(settings.currency);
function toast(message){
  clearTimeout(timer);
  $('toast').textContent=message;
  $('toast').hidden=false;
  timer=setTimeout(()=>$('toast').hidden=true,4200);
}
function report(error){
  const messages=errorMessages();
  const msg=Object.hasOwn(messages,error.message)?messages[error.message]:messages.badfile;
  if($('modal').open)$('problem').textContent=msg;
  else toast(msg);
}
function persist(next){
  Catalog.validate(next);
  try{localStorage.setItem(key,JSON.stringify(next))}catch{throw Error('storage')}
  data=next;
  settings=data.settings;
}
function render(){
  document.documentElement.lang=settings.lang;
  document.title=t('3D Цена','3D Cena');
  const tabs=[['calc',t('Калькулятор','Kalkulators')],['folder',t('Изделия','Izstrādājumi')],['settings',t('Настройки','Iestatījumi')]];
  $('top').innerHTML=`<strong class="logo"><img src="logo.svg" alt="">${document.title}</strong>
    <nav>${tabs.map(([id,text])=>btn('tab',text,id,id===tab?'active':'',id)).join('')}</nav>
    <div class="actions">${btn('lang',settings.lang.toUpperCase()+icon('arrow',14),'stripe','plain language')}
    ${btn('install',t('Установить','Instalēt'),'down','install')}</div>`;
  $('main').innerHTML=tab==='calc'?calculator():tab==='folder'?library():preferences();
  if(tab==='calc')update();
  if(tab==='folder')Folder.show();
}
function navigate(id){tab=id;render();window.scrollTo(0,0)}
function thumbnail(product,id=''){
  const src=product.photo||Pictures.sketch(product.name);
  const label=src?t('Увеличить изображение','Palielināt attēlu'):t('Добавить фото','Pievienot foto');
  return `<button type="button" class="thumb ${src?'':'empty'}" data-action="picture" data-value="${id}" title="${label}" aria-label="${label} — ${escapeHTML(product.name)}">
    ${src?`<img alt="" src="${src}" loading="lazy">`:icon('camera',22)+'<small>'+t('Фото','Foto')+'</small>'}
  </button>`;
}
function pictureDialog(id){
  const product=id?data.items.find(r=>r.id===id).item:item;
  const src=product.photo||Pictures.sketch(product.name);
  modal(escapeHTML(product.name)||t('Фото изделия','Izstrādājuma foto'),`
    <div id="pictureView" data-id="${id}">
      ${src?`<img class="enlarged" src="${src}" alt="${escapeHTML(product.name)}">`:''}
      ${src&&!product.photo?'<p class="hint">'+t('Эскиз примера. Добавьте фото своего изделия.','Parauga skice. Pievienojiet sava izstrādājuma foto.')+'</p>':''}
      <p class="hint">${t('Выберите фото или вставьте его через Ctrl+V.','Izvēlieties foto vai ielīmējiet ar Ctrl+V.')} JPG, PNG, WebP.</p>
      ${btn('uploadPhoto',product.photo?t('Заменить фото','Mainīt foto'):t('Добавить фото','Pievienot foto'),'camera','primary',id)}
      ${product.photo?btn('removePhoto',t('Удалить фото','Dzēst foto'),'trash','plain',id):''}
    </div>`);
}
function setPicture(id,photo){
  function change(original){
    const updated={...original};
    if(photo)updated.photo=photo;
    else delete updated.photo;
    return updated;
  }
  if(id){
    // Change only the image. Keep the saved date and historical cost snapshot.
    persist({...data,items:data.items.map(r=>r.id===id?{...r,item:change(r.item)}:r)});
    if(editing===id)item=change(item);
    if(beforePaste?.editing===id)beforePaste.item=change(beforePaste.item);
  }else item=change(item);
  if($('modal').open)$('modal').close();
  const button=document.querySelector(`.thumb[data-value="${id}"]`);
  if(button)button.outerHTML=thumbnail(id?data.items.find(r=>r.id===id).item:item,id);
  toast(id?t('Изображение обновлено','Attēls atjaunināts'):t('Сохраните изделие, чтобы запомнить изменение.','Saglabājiet izstrādājumu, lai paturētu izmaiņas.'));
}
async function uploadPhoto(file,id){
  const target=item;
  const photo=await Pictures.compress(file);
  if(id?$('pictureView')?.dataset.id!==id:target!==item||tab!=='calc')return;
  setPicture(id,photo);
}
function calculator(){
  const {colors,changes,hours,min,count,labor,rate,pack}=item;
  const add=colors.length<4?btn('color',t('Добавить цвет','Pievienot krāsu'),'plus','plain orange'):'';
  const unit=t('ч','h'),minutes=t('мин','min');
  const printers=settings.printers.map(p=>option(p.id,p.name,item.printer)).join('')+option('+',t('+ Добавить принтер','+ Pievienot printeri'));
  return `<div class="row title"><h1>${t('Расчёт стоимости','Izmaksu aprēķins')}</h1>
    <div class="actions entry">${btn('paste',t('Вставить','Ielīmēt')+' <kbd>Ctrl+V</kbd>','paste','paste')}
      ${btn('bambu',t('Файл Bambu Studio','Bambu Studio fails'),'up','upload')}
      ${btn('save',editing?t('Сохранить изменения','Saglabāt izmaiņas'):t('Сохранить изделие','Saglabāt izstrādājumu'),'save','primary')}</div></div>
    ${beforePaste?`<div class="row pasteNote" role="status"><span>${importNote()}</span>
      <div id="newSource" ${linked?.pending?'':'hidden'}>${btn('useSource',t('Файл изменился · Обновить','Fails mainīts · Atjaunot'),'reset')}</div>
      ${btn('undoPaste',t('Отменить','Atsaukt'),'reset','plain')}</div>`:''}
    <div class="columns"><section class="panel parameters">
      ${heading('cube',t('Параметры печати','Drukas parametri'),btn('reset',editing?t('Новое изделие','Jauns izstrādājums'):t('Сбросить','Atiestatīt'),editing?'plus':'reset','plain muted'))}
      <div class="inputs">
        <div class="pair identity">${thumbnail(item)}${input('name',t('Название изделия','Nosaukums'),item.name,'','text')}
        ${select('printer',t('Принтер','Printeris'),printers)}</div>
        <div>${colors.map((c,i)=>{
          const list=settings.spools.map(p=>option(p.id,p.brand+' '+p.type+' · '+money(p.price*1000/p.grams)+'/'+t('кг','kg'),c.id)).join('');
          const marker=`<i class="swatch" style="background:${c.hex||['#ff713e','#42bfad','#8281f1','#f7be41'][i]}"></i>`;
          return `<div class="material">${select('spool'+i,t('Пластик','Materiāls')+(colors.length>1?' '+(i+1):''),list+option('+',t('+ Добавить пластик','+ Pievienot materiālu')),marker)}
          ${input('g'+i,colors.length===1?t('Вес модели','Modeļa svars'):t('Вес','Svars'),c.g,t('г','g'))}
          ${i?square('remove',t('Убрать цвет','Noņemt krāsu'),'close',i):''}</div>`;
        }).join('')}
        <div class="row sub">${add}<span id="sum"></span></div></div>
        <div class="print"><div><span class="caption">${t('Время печати','Drukas laiks')}</span>
          <div class="time">${input('hours','',hours,unit,'numeric','aria-label="'+t('Часы','Stundas')+'"')}${input('min','',min,minutes,'decimal','aria-label="'+t('Минуты','Minūtes')+'"')}</div></div>
          ${input('count',t('Штук на столе','Vienības'),count,t('шт','gab.'),'numeric')}
          ${input('changes',t('Смены цвета','Krāsu maiņas'),changes,'','numeric')}</div>
        <div class="hint">${t('Укажите вес и время за весь стол.','Norādiet visas platformas svaru un laiku.')}</div>
        ${changes||item.included?`<label class="check"><input type="checkbox" id="included" ${item.included?'checked':''}>${t('Вес и время уже включают смены цвета','Svars un laiks jau ietver krāsu maiņas')}</label>`:'<div id="showIncluded" hidden></div>'}
      </div>
      <details ${expanded?'open':''}><summary>${icon('settings')}${t('Дополнительные расходы','Papildu izmaksas')}${icon('arrow',17)}</summary>
      <div class="pair extra">${input('labor',t('Труд на штуку','Darbs vienībai'),labor,minutes)}
      ${input('rate',t('Ставка','Likme'),rate,symbol()+'/'+unit)}
      ${input('pack',t('Упаковка и детали','Iepakojums un detaļas'),pack,symbol())}
      <div class="hint">${t('Брак','Brāķis')} ${settings.reject}%<br>${money(settings.tariff)}/${t('кВт·ч','kWh')} ${btn('tab',t('Изменить','Mainīt'),'','plain orange','settings')}</div></div></details>
    </section>
    <section class="result" id="result" aria-live="polite"></section></div>
    <a class="quick" href="#result" id="quick"></a>
    <section class="panel sales">${heading('chart',t('Каналы продаж','Pārdošanas kanāli'),`<div class="round">${t('Округлять вверх до','Noapaļot uz augšu līdz')}<div>${[50,90].map(n=>btn('ending','.'+n,'',settings.ending===n?'chosen':'',n)).join('')}</div></div>`)}
    <div class="sale labels">${saleLabels().map(x=>'<span>'+x+'</span>').join('')}</div>
    ${settings.channels.filter(c=>c.on).map(c=>`<div class="sale"><div class="channel"><b class="tile ${c.id}">${c.id==='etsy'?'E':icon(c.id)}</b>
    <strong>${escapeHTML(channelName(c))}</strong><small>×${c.factor}</small></div>
    <strong id="suggested${c.id}"></strong>
    ${input('custom'+c.id,'',item.custom[c.id]??'',symbol(),'decimal','aria-label="'+saleLabels()[2]+' '+escapeHTML(channelName(c))+'" placeholder="—"')}
    <span id="commission${c.id}"></span><strong id="profit${c.id}"></strong><strong id="hourly${c.id}"></strong></div>`).join('')}
    <div class="row notes"><span>${t('Проверьте актуальные комиссии на','Pārbaudiet aktuālās maksas vietnē')} <a href="https://help.etsy.com/hc/en-us/articles/115014483627-" target="_blank" rel="noopener">etsy.com</a> ${t('и','un')} <a href="https://stripe.com/en-lv/pricing" target="_blank" rel="noopener">Stripe</a>.</span>${btn('tab',t('Настроить каналы','Mainīt kanālus'),'settings','plain','settings')}</div></section>`;
}
function saleLabels(){return [t('Канал','Kanāls'),t('Рекомендация','Ieteicamā cena'),t('Своя цена','Mana cena'),t('Комиссия','Komisija'),t('Чистая прибыль','Neto peļņa'),t('Прибыль в час','Peļņa stundā')]}
function update(){
  const r=Model.calculate(item,settings);
  const labels=[t('Пластик','Materiāls'),t('Электричество','Elektrība'),t('Износ','Nolietojums'),t('Брак','Brāķis'),t('Труд','Darbs'),t('Упаковка','Iepakojums')];
  const incomplete=beforePaste?.info?.draft&&(!r.grams||!r.hours);
  const invalid=incomplete||$('main').querySelector('[aria-invalid=true]');
  const total=invalid?'—':money(r.cost);
  $('quick').textContent=t('Себестоимость 1 шт','Vienības pašizmaksa')+'   '+total+' ↓';
  $('sum').textContent=item.colors.length>1?num(r.grams)+' '+t('г всего','g kopā'):'';
  $('result').innerHTML=`<div class="amount"><div>${t('Себестоимость 1 шт','Vienības pašizmaksa')}</div><output style="font-size:${Math.max(28,Math.min(62,280/total.length))}px">${total}</output></div>
  ${invalid?`<p>${incomplete?t('Нужны вес и время печати','Nepieciešams svars un drukas laiks'):t('Проверьте выделенное поле','Pārbaudiet iezīmēto lauku')}</p>`:`
  <div class="bar">${r.parts.map((v,i)=>v?`<i class="c${i}" style="flex:${100*v/r.cost}"></i>`:'').join('')}</div>
  <div class="legend">${labels.map((text,i)=>`<div><i class="c${i}"></i>${text}<b title="${symbol()}${r.parts[i].toFixed(6)}">${money(r.parts[i])}</b></div>`).join('')}</div>
  <div class="stats"><div>${icon('clock',21)}<strong>${(+r.hours.toFixed(2))} ${t('ч','h')}</strong><span>${t('Время на штуку','Laiks vienībai')}</span></div>
  <div>${icon('layers',21)}<strong>${r.daily??'—'} ${t('шт','gab.')}</strong><span>${t('За 20 ч печати','20 drukas stundās')}</span></div></div>`}`;
  for(const s of r.sales)for(const [i,k] of ['suggested','commission','profit','hourly'].entries()){
    const el=$(k+s.id);
    el.className=i<2?k:s[k]<0?'negative':'positive';
    el.innerHTML='<small>'+saleLabels()[[1,3,4,5][i]]+'</small>'+(invalid?'—':money(s[k]));
  }
}
function library(){
  const ru=t('Сохранённые изделия','Saglabātie izstrādājumi');
  return `<div class="row title"><h1>${t('Изделия','Izstrādājumi')}</h1>
   <div class="actions">${btn('recalc',t('Пересчитать все','Pārrēķināt visus'),'reset')}${btn('reset',t('Новое изделие','Jauns izstrādājums'),'plus','primary')}</div></div>
   <section id="workspace" class="panel"></section>
   <h2 class="savedCount">${ru} <small>${data.items.length}</small></h2>
   <div class="row tools">${input('search','','','','text','placeholder="'+t('Найти изделие','Meklēt izstrādājumu')+'" aria-label="'+t('Поиск','Meklēt')+'"')}
   <div class="actions">${btn('templates',t('Примеры','Piemēri'),'folder')}${btn('exportCSV','CSV','down')}${btn('importCSV','CSV','up')}${btn('backup','JSON','down')}${btn('restore','JSON','up')}</div></div>
   ${data.items.length?`<p class="hint photoHelp">${t('Нажмите на картинку, чтобы увеличить её или добавить фото.','Nospiediet uz attēla, lai to palielinātu vai pievienotu foto.')}</p>`:''}
   <section class="panel records">${data.items.map(r=>`<article><div class="product">${thumbnail(r.item,r.id)}<div><h3>${escapeHTML(r.item.name)}</h3><span class="hint">${new Date(r.date).toLocaleDateString(settings.lang==='ru'?'ru-RU':'lv-LV')} • ${t('Себестоимость','Pašizmaksa')} <b>${money(r.cost,r.currency)}</b></span></div></div>
    <div class="prices">${r.prices.map(p=>`<span>${escapeHTML(channelName(settings.channels.find(c=>c.id===p.id)))} <b>${money(p.price,r.currency)}</b></span>`).join('')}</div>
    <div class="actions">${btn('open',t('Открыть','Atvērt'),'edit','',r.id)}${square('copy',t('Скопировать','Kopēt'),'copy',r.id)}${square('delete',t('Удалить','Dzēst'),'trash',r.id)}</div></article>`).join('')||'<p>'+t('Пока нет изделий','Nav izstrādājumu')+'</p>'}</section>
   <p class="hint">${t('Стрелка вниз сохраняет файл, вверх — загружает. CSV содержит список, JSON — изделия, фото и настройки.','Lejupvērstā bulta saglabā failu, augšupvērstā to ielādē. CSV satur sarakstu, JSON arī foto un iestatījumus.')}</p>`;
}
const types=()=>({printers:t('Принтеры','Printeri'),spools:t('Пластики','Materiāli'),channels:t('Каналы продаж','Pārdošanas kanāli')});
function preferences(){
  return `<div class="row title"><h1>${t('Настройки','Iestatījumi')}</h1>${btn('recalc',t('Пересчитать все','Pārrēķināt visus'),'reset')}</div>
    <div class="config"><div><section class="panel">
    ${heading('settings',t('Расчёт','Aprēķins'))}<div class="pair">
    ${select('language',t('Язык','Valoda'),['ru','lv'].map((l,i)=>option(l,['Русский','Latviešu'][i],settings.lang)).join(''))}
    ${select('currency',t('Валюта','Valūta'),['EUR','USD','GBP','PLN'].map(c=>option(c,c,settings.currency)).join(''))}
    ${input('tariff',t('Электроэнергия','Elektrība'),settings.tariff,symbol()+'/'+t('кВт·ч','kWh'))}
    ${input('reject',t('Брак','Brāķis'),settings.reject,'%')}
    ${input('waste',t('Отходы на смену','Atlikumi maiņai'),settings.waste,t('г','g'))}
    ${input('delay',t('Время на смену','Laiks maiņai'),settings.delay,t('мин','min'))}</div>
    <p class="hint">${t('Валюта меняет обозначение без пересчёта по курсу. Проверьте цены и тариф.','Valūta maina apzīmējumu bez konvertēšanas. Pārbaudiet cenas un tarifu.')}</p>
    ${btn('apply',t('Сохранить настройки','Saglabāt iestatījumus'),'check','primary')}</section>
    ${group('printers')}</div><div>${group('spools')}${group('channels')}</div></div>`;
}
function group(type){
  return `<section class="panel">${heading(({printers:'printer',spools:'layers',channels:'chart'})[type],types()[type],btn('edit',t('Добавить','Pievienot'),'plus','plain orange',type))}
    ${settings[type].map(p=>{
      let title,info,control='';
      const hour=t('ч','h');
      if(type==='printers'){title=p.name;info=p.watts+' '+t('Вт','W')+' · '+money(p.price/p.life+p.wear)+'/'+hour}
      if(type==='spools'){title=p.brand+' '+p.type;info=money(p.price*1000/p.grams)+'/'+t('кг','kg')}
      if(type==='channels'){
        title=channelName(p);
        info='×'+p.factor+' · '+num(p.percent+p.pay)+'% + '+money(p.fixed+p.fee);
        control=`<input type="checkbox" class="switch" data-toggle="${p.id}" aria-label="${escapeHTML(title)}" ${p.on?'checked':''}>`;
      }
      return `<div class="profile">${control}<div><strong>${escapeHTML(title)}</strong><div class="hint">${info}</div></div>${square('edit',t('Изменить','Mainīt')+' '+escapeHTML(title),'edit',type+':'+p.id)}</div>`;
    }).join('')}</section>`;
}
function modal(title,content){
  $('modal').innerHTML=`<div class="row"><h2>${title}</h2>${square('close',t('Закрыть','Aizvērt'),'close')}</div>${content}<div id="problem" role="alert"></div>`;
  $('modal').showModal();
}
function edit(type,id,source){
  const current=settings[type].find(p=>p.id===id);
  const p=current||{id:Catalog.uid(),name:'',on:true};
  const field=(k,title,unit='',v=0)=>input('f_'+k,title,p[k]??v,unit,typeof v==='string'?'text':'decimal');
  const hour=t('ч','h'),cash=symbol();
  const fields={
    printers:()=>[field('name',t('Название','Nosaukums'),'',''),field('watts',t('Мощность','Jauda'),t('Вт','W'),95),field('price',t('Цена','Cena'),cash,400),field('life',t('Ресурс','Darbmūžs'),hour,3000),field('wear',t('Износ','Nolietojums'),cash+'/'+hour,.04)],
    spools:()=>[field('brand',t('Марка','Zīmols'),'',''),field('type',t('Тип','Veids'),'',''),field('price',t('Цена катушки','Spoles cena'),cash,12),field('grams',t('Вес пластика','Materiāla svars'),t('г','g'),1000)],
    channels:()=>[input('f_name',t('Название','Nosaukums'),channelName(p)||'','','text'),field('factor',t('Наценка','Reizinātājs'),'×',3),field('percent',t('С продажи','No pārdošanas'),'%'),field('fixed',t('За объявление','Par sludinājumu'),cash),field('pay',t('За оплату','Par maksājumu'),'%'),field('fee',t('За транзакцию','Par darījumu'),cash)]
  };
  modal(types()[type],`<form><div class="pair">${fields[type]().join('')}</div><button class="primary">${t('Сохранить','Saglabāt')}</button></form>`);
  $('modal').querySelector('form').onsubmit=e=>{
    e.preventDefault();
    try{
      const changed={...p};
      for(const field of e.target.querySelectorAll('input')){
        const k=field.id.slice(2);
        changed[k]=field.inputMode==='text'?field.value.trim():numeric(field);
      }
      if(type==='channels'&&changed.name===channelName(p))changed.name=p.name;
      const list=settings[type].filter(x=>x.id!==p.id);
      if(type!=='channels')Model.check(!list.some(x=>type==='spools'?x.brand+' '+x.type===changed.brand+' '+changed.type:x.name===changed.name));
      const next=current?settings[type].map(x=>x.id===id?changed:x):[...list,changed];
      persist({...data,settings:{...settings,[type]:next}});
      if(source==='printer')item.printer=p.id;
      else if(source)item.colors[+source.slice(5)].id=p.id;
      $('modal').close();
      render();
    }catch(error){
      if(error.message==='storage')report(error);
      else $('problem').textContent=t('Проверьте название, числа и единицы. Вес катушки и ресурс должны быть больше нуля. Названия профилей должны различаться.','Pārbaudiet nosaukumu un skaitļus. Svaram un darbmūžam jābūt pozitīviem. Profilu nosaukumiem jāatšķiras.');
    }
  };
}
function numeric(el){
  const value=el.value.trim().replace(',','.');
  const n=Number(value);
  const ok=/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)&&n<=1e8&&
    (el.inputMode!=='numeric'||Number.isInteger(n))&&(el.id!=='min'||n<60)&&(el.id!=='count'||n>=1);
  el.setAttribute('aria-invalid',!ok);
  Model.check(ok);
  return n;
}
$('main').oninput=e=>{
  const el=e.target,k=el.id;
  if(k==='search'){
    Folder.filter();
    for(const a of document.querySelectorAll('article'))a.hidden=!a.querySelector('h3').textContent.toLowerCase().includes(el.value.toLowerCase());
    return;
  }
  if(tab!=='calc'||el.tagName!=='INPUT')return;
  if(linked)linked.dirty=true;
  try{
    if(k==='name'){
      item.name=el.value;
      document.querySelector('.identity .thumb').outerHTML=thumbnail(item);
    }
    else if(k==='included')item.included=el.checked;
    else if(k.startsWith('custom')){
      const id=k.slice(6);
      if(!el.value.trim()){delete item.custom[id];el.removeAttribute('aria-invalid')}
      else item.custom[id]=numeric(el);
    }else if(/^g\d/.test(k))item.colors[+k[1]].g=numeric(el);
    else item[k]=numeric(el);
    if(k==='changes'&&$('showIncluded')&&item.changes){
      $('showIncluded').outerHTML='<label class="check"><input type="checkbox" id="included">'+t('Вес и время уже включают смены цвета','Svars un laiks jau ietver krāsu maiņas')+'</label>';
    }
  }catch{ /* Keep the last valid number while editing. */ }
  update();
};
$('main').onchange=e=>{
  const el=e.target,id=el.id;
  if(el.dataset.toggle){
    const channels=settings.channels.map(c=>c.id===el.dataset.toggle?{...c,on:el.checked}:c);
    try{persist({...data,settings:{...settings,channels}})}catch(err){el.checked=!el.checked;report(err)}
  }
  if(tab!=='calc'||el.tagName!=='SELECT')return;
  if(linked)linked.dirty=true;
  const printer=id==='printer';
  const o=printer?item:item.colors[+id.slice(5)],k=printer?'printer':'id';
  if(el.value==='+'){
    el.value=o[k];
    edit(printer?'printers':'spools',null,id);
  }else{o[k]=el.value;update()}
};
function start(next,id=''){
  beforePaste=null;
  item=next;
  linked=null;
  editing=id;
  expanded=!!(next.pack||next.labor||next.rate);
  navigate('calc');
}
function download(name,content,type){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([content],{type}));
  link.download=name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function choose(accept,callback){
  const input=$('file');
  input.value='';
  input.accept=accept;
  input.onchange=async()=>{
    if(!input.files.length)return;
    try{await callback(input.files[0])}catch(err){report(err)}
  };
  input.click();
}
let importVersion=0, linked=null;
const isModel=file=>/\.(gcode|3mf|stl)$/i.test(file.name);
function matchPrint(values){
  const norm=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,' ');
  const device=s=>norm(s).replace(/^bambu lab /,'').replace(/(?: combo| \(ams| \d+\.\d+ nozzle).*$/,'');
  const printer=settings.printers.find(p=>device(p.name)===device(values.printerName));
  const check=new Set();
  if(!printer)check.add(values.printerName||t('принтер','printeri'));
  if(!values.count)check.add(t('количество','skaitu'));
  const colors=values.colors.map(({type,vendor,label,g,hex},i)=>{
    const current=item.colors[i]?.id||item.colors[0].id;
    const known=settings.spools.find(p=>p.id===current);
    const family=norm(type)==='pla'&&/\bpla\s*(?:\+|plus\b)/i.test(label)?'pla+':norm(type);
    const candidates=settings.spools.filter(p=>norm(p.type)===family||
      (family&&norm(p.type).startsWith(family+' ')&&norm(label).includes(norm(p.type))));
    const brand=norm(vendor).replace(/^(generic|\(undefined\))$/,'');
    const exact=candidates.filter(p=>brand?norm(p.brand)===brand:norm(label).startsWith(norm(p.brand)+' '));
    const pool=exact.length?exact:candidates;
    const spool=pool.find(p=>norm(label).includes(norm(p.brand+' '+p.type)))||
      pool.find(p=>p.id===current)||pool[0]||known;
    if(!pool.length||brand&&!exact.length||pool.length>1)check.add([brand,family].filter(Boolean).join(' ')||t('пластик','materiālu'));
    return {id:spool.id,g,...hex&&{hex}};
  });
  const {hours,min,changes}=values;
  return {fields:{printer:printer?.id||item.printer,count:values.count||1,colors,hours,min,changes},check:[...check]};
}
function importNote(){
  const info=beforePaste.info;
  if(!info)return t('Данные вставлены. Проверьте пластик, количество и смены цвета.','Dati ielīmēti. Pārbaudiet materiālu, skaitu un krāsu maiņas.');
  const {draft,status,flags,check,count}=info;
  const lines=[];
  if(status==='working')lines.push(t('Bambu Studio нарезает модель. Расчёт обновится сам.','Bambu Studio sagriež modeli. Aprēķins atjaunosies automātiski.'));
  else if(draft){
    if(status==='error')lines.push(t('Автонарезка не удалась. Проверьте проект в Bambu Studio.','Automātiskā sagriešana neizdevās. Pārbaudiet projektu Bambu Studio.'));
    else lines.push(t('Для авторасчёта положите файл в подключённую папку «Мои модели» и запустите «Автонарезку».','Automātiskam aprēķinam ievietojiet failu pievienotajā mapē un palaidiet “Автонарезка”.'));
    lines.push(t('Для ручного экспорта сначала нарежьте модель в Bambu Studio и экспортируйте нарезанный файл. Можно ввести вес и время вручную.','Varat arī sagriezt modeli Bambu Studio un eksportēt sagriezto failu vai ievadīt svaru un laiku manuāli.'));
  }else{
    lines.push(t('Расчёт обновлён по файлу.','Aprēķins atjaunots no faila.'));
    if(count>1)lines.push(t('На столе '+count+' объектов. Цена за штуку средняя.','Uz platformas ir '+count+' objekti. Cena ir vidējā par vienību.'));
  }
  if(flags.includes('stl'))lines.push(t('Для STL принят A1, сопло 0,4 мм, слой 0,2 мм, SUNLU PLA+.','STL pieņemts A1, 0,4 mm sprausla, 0,2 mm slānis, SUNLU PLA+.'));
  if(flags.includes('profile'))lines.push(t('Использован базовый профиль A1 с соплом 0,2 мм и стандартной плотностью.','Izmantots A1 pamata profils.'));
  if(flags.includes('density'))lines.push(t('Вес оценён по стандартной плотности пластика.','Svars aprēķināts pēc materiāla standarta blīvuma.'));
  if(flags.includes('warning'))lines.push(t('У слайсера есть предупреждения. Проверьте проект перед печатью.','Sagriezējs rāda brīdinājumus. Pirms drukas pārbaudiet projektu.'));
  if(check.length)lines.push(t('Проверьте ','Pārbaudiet ')+check.join(', ')+'.');
  return escapeHTML(lines.join(' '));
}
async function importBambu(file,options={}){
  const version=++importVersion;
  const initial=item;
  const {row,auto=false}=options;
  const cover=row?.external?row.photo:null;
  const stl=/\.stl$/i.test(file.name);
  toast(t('Читаю файл…','Nolasa failu…'));
  const result=row?.result||await Folder.resultFor(file);
  const list=stl?[{name:'plate_1',draft:{colors:[{g:0}],hours:0,min:0,changes:0,count:1}}]:await Bambu.plates(file);
  const ready=list[0].draft&&result?.status==='ready';
  const plates=ready?result.plates.map(p=>({...list.find(e=>e.name===p.name),name:p.name,summary:p})):list;
  const valid=()=>version===importVersion&&initial===item&&(auto?linked===options.link:tab==='calc'||tab==='folder');
  async function load(entry){
    const draft=!!entry.draft&&!entry.summary;
    const values=entry.summary?Bambu.parse(entry.summary.header,entry.summary.tools):entry.draft||await Bambu.read(entry);
    if(entry.summary&&!values.count)values.count=entry.draft?.count;
    const {fields,check}=matchPrint(values);
    const name=file.name.replace(/(?:\.gcode)?\.3mf$|\.(?:gcode|stl)$/i,'').slice(0,250);
    const next={...Model.blank(name),...fields,included:!draft};
    if(auto)for(const k of ['labor','rate','pack','custom'])next[k]=item[k];
    if(cover||stl&&row?.photo)next.photo=cover||row.photo;
    else try{
      const blob=stl?await Folder.mesh(file):entry.preview?await Bambu.previewBlob(entry.preview):entry.embedded;
      if(blob)next.photo=await Pictures.compress(blob);
      else if(result?.preview){
        const bytes=Uint8Array.from(atob(result.preview),c=>c.charCodeAt(0));
        next.photo=await Pictures.compress(new Blob([bytes],{type:'image/jpeg'}));
      }
    }catch{ /* The image is optional. */ }
    if(!valid())return;
    if(!draft)Model.validateItem(next,settings);
    if(auto&&linked.dirty){
      linked.pending=row;
      document.getElementById('newSource')?.removeAttribute('hidden');
      return;
    }
    const info={draft,status:result?.status,flags:result?.flags||[],check,count:values.count};
    insertValues(next,'',info);
    linked={name:file.name,size:file.size,time:file.lastModified,plate:entry.name,signature:row?.signature,
      status:result?.status,dirty:false};
  }
  if(!valid())return;
  if(plates.length===1)return load(plates[0]);
  const same=auto&&plates.find(p=>p.name===linked.plate);
  if(same)return load(same);
  modal(t('Выберите стол','Izvēlieties platformu'),plates.map((p,i)=>btn('plate',escapeHTML(p.name),'layers','',i)).join(''));
  $('modal').querySelectorAll('[data-action="plate"]').forEach((el,i)=>el.onclick=()=>{
    $('modal').close();
    load(plates[i]).catch(report);
  });
}
function insertValues(next,id,info){
  if($('modal').open)$('modal').close();
  clearTimeout(timer);
  $('toast').hidden=true;
  beforePaste={item,editing,info};
  linked=null;
  item=next;
  editing=id;
  expanded=!!document.querySelector('details')?.open;
  navigate('calc');
}
function pasteText(raw){
  const cells=raw.trim().split(/[;\t]/);
  if(cells.length===19&&/^W\d+-\d+$/.test(cells[0])){
    const example=Catalog.example(cells);
    Model.validateItem(example,settings);
    return insertValues(example,'');
  }
  const header=/^;\s*(?:total )?filament (?:weight|used)\s*\[g\]/im.test(raw);
  const parsed=header?Bambu.parse(raw,(raw.match(/^T\d{1,2}\b/gm)||[]).length):PrintPaste.parse(raw);
  const matched=matchPrint(parsed);
  const next={...item,count:1,changes:0,...(header?matched.fields:parsed),colors:matched.fields.colors,included:header||!!parsed.included};
  if(header||parsed.name&&parsed.name!==item.name)delete next.photo;
  // An unnamed draft can still be priced and named later.
  Model.validateItem({...next,name:next.name.trim()||'…'},settings);
  insertValues(next,editing,header?{check:matched.check,count:parsed.count,flags:[]}:null);
}
function pasteDialog(){
  const title=t('Вставить данные','Ielīmēt datus');
  modal(title,`<p class="hint">${t('Вставьте текст с весом и временем или скопированный файл Bambu. Поля можно исправить вручную.','Ielīmējiet tekstu ar svaru un laiku vai kopētu Bambu failu. Laukus var labot manuāli.')}</p>
    <textarea id="pasteBox" rows="4" aria-label="${title}" placeholder="${t('Брелок 193 г, 10 ч 44 мин, 12 шт, 21 смена','Piekariņš 193 g, 10 h 44 min, 12 gab., 21 maiņa')}"></textarea>
    ${btn('applyPaste',t('Заполнить поля','Aizpildīt laukus'),'check','primary')}`);
  $('pasteBox').focus();
}
async function pasteButton(){
  // Only an explicit click may request clipboard access. Native paste needs no permission.
  let text;
  try{text=await navigator.clipboard?.readText()}catch{/* Focus the manual paste target below. */}
  if(tab!=='calc'||$('modal').open)return;
  if(text){
    try{pasteText(text);return}catch(error){
      pasteDialog();report(error);return;
    }
  }
  pasteDialog();
}
document.addEventListener('dragover',event=>{
  if(event.dataTransfer.types.includes('Files'))event.preventDefault();
});
document.addEventListener('drop',event=>{
  const files=event.dataTransfer.files;
  if(!files.length)return;
  event.preventDefault();
  if(!item||$('modal').open||tab==='settings')return;
  if(files.length===1&&isModel(files[0]))importBambu(files[0]).catch(report);
  else report(Error('pasteFile'));
});
document.addEventListener('paste',event=>{
  if(!item||!event.clipboardData)return;
  const dialog=$('modal').open;
  const view=dialog&&$('pictureView');
  const files=event.clipboardData.files;
  if(!dialog&&tab==='folder'&&files.length===1&&isModel(files[0])){
    event.preventDefault();
    importBambu(files[0]).catch(report);
    return;
  }
  if(!view&&(tab!=='calc'||dialog&&!$('pasteBox')))return;
  const text=event.clipboardData.getData('text/plain');
  if(files.length===1&&files[0].type.startsWith('image/')&&(view||!text.trim())){
    event.preventDefault();
    uploadPhoto(files[0],view?view.dataset.id:'').catch(report);
    return;
  }
  if(view)return;
  // Excel can attach an image of the range alongside the tab-separated text.
  if(files.length&&(!text.trim()||isModel(files[0]))){
    event.preventDefault();
    if(files.length!==1||!isModel(files[0]))return report(Error('pasteFile'));
    if(dialog)$('modal').close();
    importBambu(files[0]).catch(report);
    return;
  }
  if(!text.trim())return;
  const field=event.target.closest('input,textarea');
  if(field&&!dialog&&/^[\d.,\s]+$/.test(text)&&!text.includes('\t'))return;
  try{
    pasteText(text);
    event.preventDefault();
  }catch(error){
    if(field&&!dialog&&!/[\n\t]/.test(text.trim()))return;
    if(!dialog)event.preventDefault();
    report(error);
  }
});
function apply(){
  const s={...settings,lang:$('language').value,currency:$('currency').value};
  for(const k of ['tariff','reject','waste','delay'])s[k]=numeric($(k));
  persist({...data,settings:s});
}
async function action(a,v){
  if(linked&&['color','remove','removePhoto','uploadPhoto'].includes(a))linked.dirty=true;
  if(tab==='calc')expanded=document.querySelector('details').open;
  const saved=()=>data.items.find(r=>r.id===v);
  switch(a){
    case 'tab':navigate(v);break;
    case 'picture':pictureDialog(v);break;
    case 'uploadPhoto':choose('image/png,image/jpeg,image/webp',file=>uploadPhoto(file,v));break;
    case 'removePhoto':setPicture(v,null);break;
    case 'close':$('modal').close();break;
    case 'reset':start(Model.blank());$('name').focus();break;
    case 'lang':
      persist({...data,settings:{...settings,lang:t('lv','ru')}});render();break;
    case 'ending':persist({...data,settings:{...settings,ending:+v}});render();break;
    case 'color':if(item.colors.length<4)item.colors.push({id:item.colors[0].id,g:0});render();break;
    case 'remove':item.colors.splice(+v,1);render();break;
    case 'save':{
      Model.check(!$('main').querySelector('[aria-invalid=true]'));
      const r=Catalog.record(item,settings,editing||undefined);
      persist({...data,items:[r,...data.items.filter(x=>x.id!==editing)]});
      editing=r.id;linked=null;beforePaste=null;render();toast(t('Изделие сохранено','Izstrādājums saglabāts'));break;
    }
    case 'open':start(copy(saved().item),v);break;
    case 'copy':{
      const i=copy(saved().item);
      i.name=i.name.slice(0,235)+t(' (копия)',' (kopija)');
      const r=Catalog.record(i,settings);
      persist({...data,items:[r,...data.items]});
      start(i,r.id);break;
    }
    case 'delete':
      if(confirm(t('Удалить изделие','Dzēst izstrādājumu')+' «'+saved().item.name+'»?')){
        persist({...data,items:data.items.filter(r=>r.id!==v)});
        if(editing===v)editing='';
        beforePaste=null;
        render();
      }break;
    case 'edit':edit(...v.split(':'));break;
    case 'apply':
      apply();render();toast(t('Настройки сохранены','Iestatījumi saglabāti'));break;
    case 'recalc':
      if(tab==='settings')apply();
      persist({...data,items:data.items.map(r=>Catalog.record(r.item,settings,r.id,r.date))});
      render();toast(t('Изделий пересчитано','Pārrēķināts')+' — '+data.items.length);break;
    case 'templates':
      modal(t('Примеры изделий','Izstrādājumu piemēri'),'<p class="hint photoHelp">'+t('На картинках эскизы. Откройте пример и сохраните его, если он вам нужен.','Attēli ir skices. Atveriet piemēru un saglabājiet, ja nepieciešams.')+'</p>'+
        [...Catalog.templates.map(([name])=>name),...examples.map(x=>x.name)].map((name,i)=>btn('template','<img class="sample" alt="" src="'+Pictures.sketch(name)+'">'+escapeHTML(name),'','',i)).join(''));break;
    case 'template':$('modal').close();start(+v<Catalog.templates.length?Catalog.template(+v):copy(examples[+v-Catalog.templates.length]));break;
    case 'connectFolder':await Folder.connect();break;
    case 'refreshFolder':await Folder.refresh();break;
    case 'disconnectFolder':await Folder.disconnect();break;
    case 'folderItem':await Folder.open(+v);break;
    case 'exportCSV':download('3d-cena.csv',Catalog.csv(data,channelName),'text/csv;charset=utf-8');break;
    case 'importCSV':
      choose('.csv',async file=>{
        let records;
        try{records=Catalog.fromCSV(await file.text(),settings)}catch{throw Error('csv')}
        if(confirm(t('Добавить в список','Pievienot sarakstam')+' ('+records.length+')?')){
          persist({...data,items:[...records,...data.items]});navigate('folder');
        }
      });break;
    case 'backup':download('3d-cena.json',JSON.stringify(data,null,2),'application/json');break;
    case 'restore':
      choose('.json',async file=>{
        const next=Catalog.validate(JSON.parse(await file.text()));
        if(confirm(t('Заменить текущие изделия и настройки из копии','Aizstāt izstrādājumus un iestatījumus no kopijas')+' ('+next.items.length+')?')){
          persist({...next,separateExamples:true});editing='';beforePaste=null;linked=null;item=Model.blank();navigate('folder');
        }
      });break;
    case 'bambu':choose('.3mf,.gcode,.stl',importBambu);break;
    case 'useSource':
      if(linked?.pending)await importBambu(linked.pending.files[0],{row:linked.pending});
      break;
    case 'paste':await pasteButton();break;
    case 'applyPaste':pasteText($('pasteBox').value);break;
    case 'undoPaste':
      if(beforePaste)start(beforePaste.item,beforePaste.editing);
      break;
    case 'install':
      if(installPrompt){await installPrompt.prompt();installPrompt=null}
      else modal(t('Установить 3D Цена','Instalēt 3D Cena'),'<p>'+(location.protocol==='file:'?
        t('Откройте сайт через HTTPS для установки.','Instalēšanai atveriet vietni ar HTTPS.'):
        t('На iPhone откройте сайт в Safari, нажмите «Поделиться» и «На экран Домой». В Chrome или Edge выберите «Установить приложение» или «Добавить на главный экран» в меню браузера.','iPhone pārlūkā Safari izvēlieties “Kopīgot” un “Pievienot sākuma ekrānam”. Chrome vai Edge izvēlnē izvēlieties lietotnes instalēšanu vai pievienošanu sākuma ekrānam.'))+'</p>');break;
  }
}
document.addEventListener('click',event=>{
  const button=event.target.closest('button[data-action]');
  if(button)action(button.dataset.action,button.dataset.value).catch(report);
});
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event});
if('serviceWorker' in navigator&&location.protocol!=='file:'){
  navigator.serviceWorker.register('./sw.js').catch(()=>toast(t('Офлайн-режим недоступен','Bezsaistes režīms nav pieejams')));
}
async function init(){
  settings=Model.defaults();
  data={version:1,settings,items:[],separateExamples:true};
  let stored;
  try{
    stored=localStorage.getItem(key);
    if(stored){
      data=Catalog.validate(JSON.parse(stored));
      settings=data.settings;
      if(!data.separateExamples){
        // Move only unchanged starter rows. Preserve all user edits and the original snapshots.
        const defaults=new Set(examples.map(x=>JSON.stringify(x)));
        const items=[],archivedExamples=[];
        for(const row of data.items){
          (defaults.delete(JSON.stringify(row.item))?archivedExamples:items).push(row);
        }
        persist({...data,items,archivedExamples,separateExamples:true});
      }
    }else{
      persist(data);
    }
  }catch(err){
    if(stored){
      $('main').innerHTML='<p>Не удалось прочитать данные браузера. Сохраните копию перед восстановлением.</p>'+btn('raw','JSON','down');
      $('main').querySelector('button').onclick=()=>download('recovery.json',stored,'application/json');
      return;
    }
    report(err);
  }
  item={...Model.blank(t('Брелок','Atslēgu piekariņš')),colors:[{id:'pla',g:14}],min:27};
  if(location.hash==='#models')tab='folder';
  render();
  Folder.restore();
}
// file:// cannot fetch sibling CSV files. Keep only the input columns here.
const localExamples="Код;Товар;;Материал;Вес_г;Время_ч;;;Упаковка_EUR;;;Розница_EUR;Опт_лавка_EUR\nW1-01;Фонтан «Слава русского оружия» 1912 (без орла, 2-цвет PETG);;PETG;72;3.2;;;0.6;;;24.0;14.0\nW1-02;Памятник МиГ-19 ДВВАИУ 1973 (2-цвет PETG);;PETG;88;3.8;;;0.6;;;26.0;15.0\nW1-03;Николаевские ворота с мостом (2-цвет PETG);;PETG;175;6.2;;;0.8;;;35.0;21.0\nW1-04;Крепостной собор (белый + чёрные купола PETG);;PETG;125;5.2;;;0.8;;;29.0;17.0\nW1-05;Историческая пушка на 3 камнях / Дворовая / На лафете;;PETG;55;2.2;;;0.4;;;16.0;9.5\nW1-06;Кирпичный столб 100 мм (2-цвет PETG);;PETG;60;2.4;;;0.4;;;15.0;9.0\nW1-07;Именной брелок-свисток (Meshy + клуб/турист);;PETG;12;0.4;;;0.15;;;5.0;2.8\nW1-08;Магнит-звезда «Dinaburga 1810» + QR-код;;PLA/PETG;14;0.45;;;0.25;;;4.5;2.5\nW2-01;Гермобокс с резьбой под спички/18650/аптечку (PETG);;PETG;42;1.5;;;0.3;;;12.0;7.0\nW2-02;Органайзер патронов / рыболовных снастей (PETG);;PETG;68;2.3;;;0.4;;;16.0;9.5\nW2-03;Кронштейн/клипса для фотоловушки или фонаря (PETG);;PETG;48;1.7;;;0.3;;;13.0;7.5\nW2-04;Набор для леса: свисток + катушка паракорда + 2 клипсы;;PETG;38;1.3;;;0.35;;;11.0;6.5\nW3-01;Тейлайт-ночник (Собор / Ворота / Капонир под LED);;PLA+;85;3.5;;;0.75;;;22.0;13.0\nW3-02;Настенный держатель хоккейных клюшек / коньков (PETG);;PETG;95;3.2;;;0.4;;;18.0;11.0\nW3-03;Сушилка для боксёрских перчаток (с лого клуба);;PETG;110;3.6;;;0.5;;;19.0;12.0\nW3-04;Медаль/кубок с логотипом для турниров (под заказ);;PLA/PETG;35;1.4;;;0.25;;;8.0;5.5\nW3-05;Набор 12 знаков Зодиака / Символ года (праздники);;PLA/PETG;45;1.8;;;0.4;;;12.0;7.0";
const examples=Catalog.fromCSV(localExamples,Model.defaults()).map(r=>r.item);
init();
