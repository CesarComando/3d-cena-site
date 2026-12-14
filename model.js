'use strict';
const Model = (() => {
  function defaults() {
    return {
      lang:'ru', currency:'EUR', ending:50, tariff:0.19, reject:10, waste:0.5, delay:1,
      printers:[{id:'a1',name:'Bambu Lab A1 Combo (AMS lite)',watts:95,price:400,life:3000,wear:0.04}],
      spools:[
        {id:'pla',brand:'Sunlu',type:'PLA',price:12,grams:1000},
        {id:'petg',brand:'Sunlu',type:'PETG',price:14,grams:1000},
        {id:'plus',brand:'Sunlu',type:'PLA+',price:12,grams:1000}
      ],
      channels:[
        ['retail',3,0,0,0,0],['shop',2,0,0,0,0],['etsy',3.5,6.5,.20,4,.30],['stripe',3,0,0,1.5,.25]
      ].map(([id,factor,percent,fixed,pay,fee])=>({id,name:'',factor,percent,fixed,pay,fee,on:true}))
    };
  }
  function blank(name='') {
    return {name,printer:'a1',colors:[{id:'pla',g:0}],hours:0,min:0,count:1,changes:0,
      labor:0,rate:0,pack:0,included:false,custom:{}};
  }
  // Prices ending in the selected number of cents never undercut the target.
  function roundUp(value, ending) {
    return value<=0 ? 0 : Math.ceil(value-ending/100-1e-10)+ending/100;
  }
  function calculate(item,settings) {
    const {tariff,reject,waste,delay,ending,printers,spools,channels}=settings;
    const printer=printers.find(p=>p.id===item.printer);
    const n=item.count, changes=item.included?0:item.changes;
    const hours=(item.hours*60+item.min+changes*delay)/60/n;
    const grams=item.colors.reduce((sum,c)=>sum+c.g,0);
    const base=item.colors.reduce((sum,c)=>{
      const spool=spools.find(s=>s.id===c.id);
      return sum+c.g*spool.price/spool.grams;
    },0);
    // Allocate purge by each colour's share of the model weight.
    const plastic=grams ? base*(1+changes*waste/grams)/n : 0;
    const power=printer.watts/1000*hours*tariff;
    const wear=(printer.price/printer.life+printer.wear)*hours;
    const subtotal=plastic+power+wear;
    const defect=subtotal*reject/100;
    const labor=item.labor*item.rate/60;
    const cost=subtotal+defect+labor+item.pack;
    const sales=channels.filter(c=>c.on).map(c=>{
      const suggested=roundUp(cost*c.factor,ending);
      const price=item.custom[c.id]??suggested;
      const commission=price*(c.percent+c.pay)/100+c.fixed+c.fee;
      const profit=price-commission-cost;
      return {id:c.id,suggested,price,commission,profit,hourly:hours?profit/hours:null};
    });
    return {cost,grams,hours,daily:hours?Math.floor(20/hours+1e-10):null,
      parts:[plastic,power,wear,defect,labor,item.pack],sales};
  }
  const check=ok=>{if(!ok) throw Error('invalid')};
  function validNumber(v,min=0,max=1e8) {return Number.isFinite(v)&&v>=min&&v<=max}
  function validateSettings(s) {
    check(['ru','lv'].includes(s.lang)&&['EUR','USD','GBP','PLN'].includes(s.currency)&&[50,90].includes(s.ending));
    const numbers=(o,keys)=>check(keys.every(k=>validNumber(o[k])));
    numbers(s,['tariff','reject','waste','delay']);
    for(const list of [s.printers,s.spools,s.channels]){
      check(Array.isArray(list)&&list.length&&new Set(list.map(x=>x.id)).size===list.length);
      for(const x of list) check(typeof x.id==='string'&&/^[a-z][a-z0-9-]{0,60}$/.test(x.id)&&!(x.id in Object.prototype));
    }
    const label=v=>typeof v==='string'&&v.trim().length>0&&v.length<=200;
    for(const p of s.printers){check(label(p.name)&&validNumber(p.life,.001)); numbers(p,['watts','price','wear'])}
    for(const p of s.spools){check(label(p.brand)&&label(p.type)&&validNumber(p.grams,.001)); numbers(p,['price'])}
    for(const c of s.channels){
      check((label(c.name)||(c.name===''&&['retail','shop','etsy','stripe'].includes(c.id)))&&typeof c.on==='boolean');
      numbers(c,['factor','percent','fixed','pay','fee']);
      check(c.percent+c.pay<=100);
    }
    check(s.printers.some(p=>p.id==='a1')&&['pla','petg','plus'].every(id=>s.spools.some(p=>p.id===id)));
  }
  function validateItem(i,s) {
    if(i.photo!==undefined)check(typeof i.photo==='string'&&i.photo.length<=64000&&
      /^data:image\/(?:jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(i.photo));
    check(typeof i.name==='string'&&i.name.trim()&&i.name.length<=250&&s.printers.some(p=>p.id===i.printer));
    check(Array.isArray(i.colors)&&i.colors.length>=1&&i.colors.length<=4);
    for(const c of i.colors) check(validNumber(c.g)&&s.spools.some(p=>p.id===c.id)&&
      (c.hex===undefined||/^#[\da-f]{6}$/i.test(c.hex)));
    check(i.colors.some(c=>c.g>0)&&['hours','min','changes','labor','rate','pack'].every(k=>validNumber(i[k])));
    check([i.hours,i.count,i.changes].every(Number.isInteger)&&validNumber(i.count,1)&&i.min<60&&i.hours+i.min>0);
    check(typeof i.included==='boolean'&&i.custom&&typeof i.custom==='object'&&!Array.isArray(i.custom));
    for(const [id,value] of Object.entries(i.custom)) check(s.channels.some(c=>c.id===id)&&validNumber(value));
  }
  return {defaults,blank,calculate,validateSettings,validateItem,check,roundUp};
})();
if(typeof module!=='undefined') module.exports=Model;
