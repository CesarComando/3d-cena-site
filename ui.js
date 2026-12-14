'use strict';
const paths={
  camera:'M3 7h4l2-3h6l2 3h4q1 0 1 1v11H2V8q0-1 1-1zM16 13a4 4 0 1 0-8 0 4 4 0 0 0 8 0',
  paste:'M8 5H5v16h14V5h-3M8 3h8v4H8zM9 12h6M9 16h4',
  calc:'M5 2h14v20H5z M8 6h8v3H8z M9 13h.1m3 0h.1m3 0h.1M9 17h.1m3 0h.1m3 0h.1',
  folder:'M2 6q0-2 2-2h6l2 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2z M2 10h20',
  settings:'M3 6h6m4 0h8M3 12h11m4 0h3M3 18h3m4 0h11 M13 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0M18 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0M10 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  down:'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',
  up:'M12 16V3M7 8l5-5 5 5M3 15v5h18v-5',
  save:'M6 3h12v18l-6-4-6 4z',
  plus:'M12 5v14M5 12h14',close:'M6 6l12 12M6 18 18 6',
  cube:'M12 2 22 7.5v9L12 22 2 16.5v-9zM2 7.5 12 13 22 7.5M12 13v9M7 4.8l10 5.5',
  reset:'M3 11a9 9 0 1 1 2 7M3 5v6h6',
  clock:'M12 3a9 9 0 1 0 .1 0M12 7v5l3 2',
  chart:'M4 20v-6h3v6zM11 20V9h3v11zM18 20V4h3v16z',
  layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  retail:'M3 10v10h18V10M2 10l2-6h16l2 6q-2 4-5 0-2 4-5 0-2 4-5 0-2 4-5 0M9 20v-6h6v6',
  shop:'M4 7h16l1 14H3zM8 9V6a4 4 0 0 1 8 0v3',
  stripe:'M12 2a10 10 0 1 0 .01 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
  edit:'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4',
  copy:'M9 9h12v12H9zM15 5V3H3v12h2',
  trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  arrow:'M6 9l6 6 6-6',check:'M4 12l5 5L20 6',
  printer:'M6 8V3h12v5M6 17H2V8h20v9h-4M6 14h12v7H6zM17 11h1',
  money:'M3 5h18v14H3zM3 9h18M7 15h2',
  new:'M5 3h10l4 4v14H5zM9 13h6m-3-3v6'
};
const icon=(name,size=19)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.money}"/></svg>`;
const escapeHTML=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=id=>document.getElementById(id);
const t=(ru,lv)=>document.documentElement.lang==='lv'?lv:ru;
const currency=code=>({EUR:'€',USD:'$',GBP:'£',PLN:'zł'})[code];
const money=(n,code=settings.currency)=>n==null?'—':(n<0?'−':'')+currency(code)+Math.abs(n).toFixed(2);
const num=n=>+n.toFixed(3);
const channelName=c=>c.name||({
  retail:t('Розница','Mazumtirdzniecība'),shop:t('Лавка / инфоцентр','Veikals / infocentrs'),
  etsy:'Etsy',stripe:t('Свой сайт / Stripe','Sava vietne / Stripe')
})[c.id];
const btn=(action,title,ico='',style='',val='')=>`<button type="button" class="${style}" data-action="${action}" data-value="${escapeHTML(val)}">${ico?icon(ico):''}${title}</button>`;
const square=(action,title,ico,val='')=>`<button type="button" class="square" title="${title}" aria-label="${title}" data-action="${action}" data-value="${escapeHTML(val)}">${icon(ico)}</button>`;
const option=(val,text,current)=>`<option value="${escapeHTML(val)}" ${val===current?'selected':''}>${escapeHTML(text)}</option>`;
const select=(key,label,options,extra='')=>`<label>${label}<span class="control">${extra}<select id="${key}">${options}</select>${icon('arrow',16)}</span></label>`;
const input=(key,label,value,unit='',kind='decimal',extra='')=>`<label>${label}<span class="control"><input id="${key}" value="${escapeHTML(value)}" inputmode="${kind}" ${kind==='text'?'maxlength="250"':'autocomplete="off"'} ${extra}>${unit?`<span>${unit}</span>`:''}</span></label>`;
const heading=(ico,title,action='')=>`<div class="row heading"><h2>${icon(ico,22)}${title}</h2>${action}</div>`;
const errorMessages=()=>({
  photo:t('Не удалось открыть изображение. Выберите JPG, PNG или WebP.','Attēlu nevar atvērt. Izvēlieties JPG, PNG vai WebP.'),
  paste:t('Не удалось определить вес и время. Пример для вставки — 193 г, 10 ч 44 мин, 12 шт, 21 смена.','Neizdevās noteikt svaru un laiku. Piemērs — 193 g, 10 h 44 min, 12 gab., 21 maiņa.'),
  pasteFile:t('Вставьте один файл .gcode.3mf, .gcode или текст с весом и временем.','Ielīmējiet vienu .gcode.3mf, .gcode failu vai tekstu ar svaru un laiku.'),
  slice:t('Сначала нарежьте модель в Bambu Studio и экспортируйте нарезанный файл','Vispirms sagrieziet modeli Bambu Studio un eksportējiet sagriezto failu.'),
  noWeight:t('В файле нет веса. Проверьте плотность пластика в Bambu Studio и повторите нарезку.','Failā nav svara. Pārbaudiet materiāla blīvumu un sagrieziet modeli vēlreiz.'),
  tooMany:t('На столе больше четырёх цветов. Выберите другой стол.','Uz platformas ir vairāk nekā četras krāsas. Izvēlieties citu platformu.'),
  unzip:t('Для этого архива экспортируйте отдельный .gcode.','Eksportējiet atsevišķu .gcode failu.'),
  badfile:t('Не удалось прочитать файл. Проверьте формат и данные.','Neizdevās nolasīt failu. Pārbaudiet formātu un datus.'),
  invalid:t('Проверьте поля. Нужны название, вес, время и целое число штук. Минуты должны быть меньше 60.','Pārbaudiet laukus. Norādiet nosaukumu, svaru, laiku un veselu vienību skaitu. Minūtēm jābūt mazāk par 60.'),
  storage:t('Браузер не смог сохранить данные. Экспортируйте копию JSON.','Pārlūks nevarēja saglabāt datus. Eksportējiet JSON kopiju.'),
  csv:t('Проверьте формат CSV, валюту, названия принтеров и пластиков. Для переноса настроек используйте JSON.','Pārbaudiet CSV formātu, valūtu, printeru un materiālu nosaukumus. Iestatījumu pārcelšanai izmantojiet JSON.')
});
