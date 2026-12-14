'use strict';
// Parsing is independent of the form. Reject ambiguous input before applying any changes.
const PrintPaste=(()=>{
  const number=s=>Number(s.replace(',','.'));
  const valid=ok=>{if(!ok)throw Error('paste')};
  function duration(text){
    const clock=text.match(/(?:^|[^\d:])(\d+):([0-5]\d)(?::([0-5]\d))?(?![\d:])/);
    if(clock)return +clock[1]*60 + +clock[2] + (clock[3]||0)/60;
    const h=text.match(/(\d+(?:[.,]\d+)?)\s*(?:час(?:а|ов)?|ч|hours?|hrs?|h|stundas?|st\.?)(?!\p{L})/iu);
    const m=text.match(/(\d+(?:[.,]\d+)?)\s*(?:минут(?:а|ы)?|мин|м|minutes?|min|m)(?!\p{L})/iu);
    const s=text.match(/(\d+(?:[.,]\d+)?)\s*(?:секунд[аы]?|сек|с|seconds?|sec|s)(?!\p{L})/iu);
    if(h||m||s)return (h?number(h[1])*60:0)+(m?number(m[1]):0)+(s?number(s[1])/60:0);
  }
  function timeFrom(text){
    // Full slicer time takes precedence over preparation or model-only time.
    const total=text.match(/(?:total (?:estimated |print )?time|общее время(?: печати)?|итоговое время|kopējais laiks)[\s:=–-]*([^\n;]+)/iu);
    if(total)return duration(total[1]);
    const labeled=text.match(/(?:время(?: печати)?|print(?:ing)? time|laiks)[\s:=–-]*([^\n;]+)/iu);
    if(labeled)return duration(labeled[1]);
    // Metres of filament commonly precede grams on a slicer's report.
    return duration(text.replace(/\d+(?:[.,]\d+)?\s*[mм]\s*(?=[/(]?\s*\d+(?:[.,]\d+)?\s*[gг])/giu,''));
  }
  function row(text){
    if(text.includes('\n')||!/[;\t]/.test(text))return;
    const fields=text.split(/[;\t]/).map(s=>s.trim());
    const decimal=v=>/^\d+(?:[.,]\d+)?$/.test(v);
    const name=decimal(fields[0])?undefined:fields.shift();
    if(fields.length<2||fields.length>4||!decimal(fields[0])||!fields.slice(2).every(decimal))return;
    const [g,time,count,changes]=fields;
    // Spreadsheet times are H:MM, H:MM:SS or decimal hours.
    const minutes=decimal(time)?number(time)*60:duration(time);
    if(minutes)return {name,colors:[{g:number(g)}],minutes,count:count?+count:undefined,changes:changes?+changes:undefined};
  }
  function parse(raw){
    const text=raw.trim().replace(/\r\n?/g,'\n').replace(/[\u00a0\u202f]/g,' ');
    valid(text.length>0&&text.length<=32768&&!/\d{16}/.test(text));
    let result=row(text);
    if(!result){
      const grams=[...text.matchAll(/(?<![-\d.,])(\d+(?:[.,]\d+)?)\s*(?:kg|кг|грамм(?:а|ов)?|гр|г|grams?|g)(?!\p{L})/giu)];
      const total=grams.filter(m=>/(?:итого|всего|общий вес|total|kopā)[^;\n]*$/iu.test(text.slice(Math.max(0,m.index-70),m.index)));
      const parts=grams.filter(m=>!total.includes(m));
      const byColor=parts.length>1&&total.length===1&&
        Math.abs(parts.reduce((sum,m)=>sum+number(m[1]),0)-number(total[0][1]))<0.03;
      const weights=byColor?parts:total.length?[total.at(-1)]:grams;
      const colors=weights.map(m=>{
        const prefix=text.slice(Math.max(0,m.index-60),m.index).split(/[\n;]/).pop();
        const type=prefix.match(/(?:petg|pla\+?|abs|asa|tpu)(?!\p{L})/giu)?.at(-1);
        return {g:number(m[1])*(/кг|kg/i.test(m[0])?1000:1),...(type?{type}:{})};
      });
      const weight=text.match(/(?:вес(?: модели)?|масса|weight|svars)\s*(?:\([гg]\)|[гg])?\s*[:=]\s*(\d+(?:[.,]\d+)?)/iu);
      if(!colors.length&&weight)colors.push({g:number(weight[1])});
      const count=text.match(/(?:количество(?: изделий| штук)?|штук на столе|кол-во|qty|pieces|skaits)\s*[:=]?\s*(\d+)/iu)?.[1]??
        text.match(/(\d+)[ \t]*(?:шт(?:ук[аи]?)?|pcs|gab)(?!\p{L})/iu)?.[1];
      const changes=text.match(/(?:смен[аы]? (?:цвета|пластика|филамента)|замен[аы]? (?:цвета|филамента)|(?:filament|colou?r) changes?|krāsu maiņas|смены)\s*[:=]?\s*(\d+)/iu)?.[1]??
        text.match(/(\d+)[ \t]*(?:смен[аы]?|замен[аы]?|(?:filament |colou?r )?changes?|maiņas?)(?!\p{L})/iu)?.[1];
      const label=text.match(/^(?:название(?: изделия)?|изделие|name|nosaukums)[ \t]*[:=][ \t]*([^;\n,]+)/imu)?.[1];
      let name=label?.trim();
      if(!name&&grams.length){
        const prefix=text.slice(0,grams[0].index).replace(/[,;:\s–-]+$/,'').trim();
        if(/^[\p{L}][\p{L} \d_.-]{0,80}$/u.test(prefix)&&
           !/(?:вес|масс|модел|пластик|цвет|всего|итого|total|filament|weight|bambu|pla|petg|svars|kopā|мин|час|шт|\d\s*[чhm])/iu.test(prefix))name=prefix;
      }
      result={colors,minutes:timeFrom(text),name,count:count===undefined?undefined:+count,
        changes:changes===undefined?undefined:+changes,
        included:/(?:bambu\s*studio|total estimated time|общее время|filament changes?|смены учтены)/iu.test(text)};
    }
    const {colors,minutes,name,count,changes,included}=result;
    if(colors.length>4)throw Error('tooMany');
    valid(colors.length&&colors.every(c=>c.g>0&&c.g<=1e8)&&minutes>0&&minutes<6e9);
    valid((count===undefined||Number.isInteger(count)&&count>=1&&count<=1e8)&&
      (changes===undefined||Number.isInteger(changes)&&changes>=0&&changes<=1e8));
    const rounded=Math.round(minutes*10000)/10000;
    valid(rounded>0);
    return {colors,hours:Math.floor(rounded/60),min:+(rounded%60).toFixed(4),
      ...(name?{name:name.slice(0,250)}:{}),...(count!==undefined?{count}:{}),
      ...(changes!==undefined?{changes}:{}),...(included?{included:true}:{})};
  }
  return {parse};
})();
if(typeof module!=='undefined')module.exports=PrintPaste;
