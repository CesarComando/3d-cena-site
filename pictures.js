'use strict';
const Pictures=(()=>{
  // Schematic illustrations for the named examples only. Never infer the shape of an unknown model.
  const examples=[
    ['Фонтан «Слава русского оружия»','fountain'],['Памятник МиГ-19','plane'],
    ['Николаевские ворота с мостом','gate'],['Крепостной собор','church'],
    ['Историческая пушка на 3 камнях','monument'],['Кирпичный столб 100 мм','column'],
    ['Именной брелок-свисток','whistle'],['Магнит-звезда «Dinaburga','star'],
    ['Гермобокс с резьбой','case'],['Органайзер патронов','box'],
    ['Кронштейн/клипса','clip'],['Набор для леса','kit'],['Тейлайт-ночник','lantern'],
    ['Настенный держатель хоккейных','holder'],['Сушилка для боксёрских','dryer'],
    ['Медаль/кубок с логотипом','medal'],['Набор 12 знаков','zodiac'],
    ['Брелок-звезда крепости','keyring'],['Магнит крепость','gate'],['Значок-пин','medal'],
    ['Костер (подставка)','coaster'],['Формочка для печенья','star'],['Снежинка на окно','snow'],
    ['Ёлочная игрушка-звезда','keyring'],['Медаль соревнований','medal'],['Тейлайт-домик','lantern'],
    ['Мини-модель крепости','gate'],['3D-пазл крепости','gate'],['Кубок (сборный)','cup']
  ];
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const star='<path d="M50 14 60 39 88 41 66 59 73 86 50 71 27 86 34 59 12 41 40 39Z"/>';
  const shapes={
    fountain:'<ellipse cx="50" cy="79" rx="39" ry="12"/><ellipse cx="50" cy="75" rx="37" ry="10" fill="#9cdadd"/><path d="M34 79Q49 64 43 40H57Q51 64 66 79Z"/><path d="M18 39Q50 78 82 39Z"/><ellipse cx="50" cy="39" rx="32" ry="8" fill="#a3e4e6"/><path d="M45 39V26H55V39Z"/><circle cx="50" cy="22" r="8"/>',
    plane:'<path d="M19 87L29 78H70L82 87Z"/><path d="M32 79 56 48 63 47 62 79Z"/><path d="M17 56 40 41 27 25 36 22 58 31Q88 9 91 15T68 42L71 65 64 69 51 51 26 64 14 75 7 67Z" fill="#6192b2"/><path d="M24 59 72 29" stroke="#e5f5ff" fill="none"/>',
    gate:'<path d="M9 85V42H30V31H70V42H91V85H66V63a16 16 0 0 0-32 0V85Z"/><path d="M8 40H32M68 40H92M26 30H74M26 25H74M14 78H27M73 78H86M20 50V69M80 50V69" stroke-width="5"/><path d="M31 24 50 13 69 24Z"/><path d="M38 71 18 90H82L62 71Z" fill="#af7756"/><path d="M33 78H67M26 84H74"/>',
    church:'<path d="M17 85V55H33V39H67V55H83V85Z" fill="#fffaf0"/><path d="M32 40Q22 26 50 13Q78 26 68 40ZM13 55Q7 46 25 34Q42 47 34 55ZM66 55Q58 47 75 34Q93 46 87 55Z" fill="#384455"/><path d="M50 6V16M46 9H54M24 64V74M76 64V74M50 46V53"/><path d="M41 85V67a9 9 0 0 1 18 0V85Z" fill="#786254"/>',
    monument:'<path d="M12 85 17 74 35 65 55 68 78 64 91 85Z"/><path d="M14 48 24 42 79 27 84 39 34 59Z" fill="#466f68"/><circle cx="38" cy="61" r="17" fill="#986341"/><circle cx="38" cy="61" r="9" fill="#f3c196"/>',
    column:'<path d="M23 87V77L30 72V25H70V72L77 77V87Z"/><path d="M24 24V15L50 9 76 15V24Z"/><path d="M30 37H70M30 49H70M30 61H70M30 72H70M23 78H77M44 25V37M56 37V49M44 49V61M56 61V72" stroke="#ffdbbd"/>',
    whistle:'<g transform="rotate(-27 50 50)"><circle cx="15" cy="50" r="11" fill="none" stroke-width="5"/><path d="M24 37H61V43H89V61H61Q55 80 28 65Z"/><circle cx="42" cy="52" r="12"/><path d="M63 45V52H73V45" fill="#613522"/></g>',
    star:star+'<circle cx="50" cy="53" r="11" fill="#fff2c8"/>',
    keyring:'<circle cx="50" cy="19" r="13" fill="none" stroke-width="5"/><g transform="translate(10 19) scale(.8)">'+star+'</g>',
    case:'<g transform="rotate(22 50 50)"><rect x="28" y="24" width="44" height="62" rx="10"/><ellipse cx="50" cy="76" rx="22" ry="8"/><rect x="25" y="14" width="50" height="21" rx="6"/><ellipse cx="50" cy="15" rx="23" ry="6"/><path d="M33 24V32M41 24V32M50 24V32M59 24V32M67 24V32"/></g>',
    box:'<path d="M9 35 48 17 91 36V65L50 85 9 65Z"/><path d="M9 35 50 55 91 36M50 55V85"/><g fill="#27444f">'+repeat(3,j=>repeat(3,i=>'<ellipse cx="'+(23+i*13+j*13)+'" cy="'+(35+i*6-j*6)+'" rx="6" ry="3"/>'))+'</g>',
    clip:'<g transform="rotate(-22 50 50)"><path d="M20 15H35V64H84V81H20Z"/><path d="M35 64V36L63 64Z"/><circle cx="27" cy="29" r="4" fill="white"/><circle cx="74" cy="73" r="4" fill="white"/></g>',
    kit:'<path d="M16 21H66V31H59V69H66V79H16V69H23V31H16Z"/><path d="M18 31H65M18 69H65"/>'+repeat(5,i=>'<path d="M23 '+(34+i*7)+'l36 5" stroke-width="4"/>')+'<rect x="71" y="37" width="16" height="46" rx="6"/><path d="M76 48H82"/>',
    lantern:'<path d="M22 44H78V85H22Z"/><path d="M12 47 50 13 88 47Z" fill="#b45638"/><path d="M30 55H42V71H30ZM58 55H70V71H58ZM44 85V75a6 6 0 1 1 12 0V85Z" fill="#fff4a8"/>',
    holder:'<rect x="14" y="25" width="72" height="27" rx="6"/><path d="M21 39V72Q21 87 34 78L47 63 38 55 30 64V39ZM57 39V72Q57 87 70 78L83 63 74 55 66 64V39Z"/><circle cx="48" cy="34" r="3"/>',
    dryer:'<path d="M10 84V75H90V84Z"/>'+repeat(2,i=>'<g transform="translate('+i*38+' 0)"><rect x="17" y="15" width="28" height="60" rx="11"/><path d="M24 28H38M24 38H38M24 48H38M24 58H38"/></g>'),
    medal:'<path d="M17 9H36L61 46H40Z" fill="#3c74b6"/><path d="M64 9H83L60 46H39Z" fill="#679beb"/><circle cx="50" cy="61" r="28"/><g transform="translate(27 37) scale(.46)" fill="#fff3c9">'+star+'</g>',
    cup:'<path d="M30 25H12Q12 53 38 52M70 25H88Q88 53 62 52" stroke-width="6" fill="none"/><path d="M27 15H73Q73 54 55 58V74H67V85H33V74H45V58Q27 54 27 15Z"/>',
    coaster:'<ellipse cx="50" cy="57" rx="40" ry="25"/><ellipse cx="50" cy="51" rx="40" ry="25"/><ellipse cx="50" cy="51" rx="30" ry="17"/>',
    snow:'<g stroke-width="5" stroke="#4895bf">'+repeat(6,i=>'<path transform="rotate('+i*60+' 50 50)" d="M50 50V10M37 19L50 30 63 19" fill="none"/>')+'</g>',
    zodiac:'<circle cx="50" cy="50" r="41"/><circle cx="50" cy="50" r="24" fill="#324871"/><g fill="#ffe89b" stroke="none">'+repeat(12,i=>'<circle transform="rotate('+i*30+' 50 50)" cx="50" cy="17" r="4"/>')+'<g transform="translate(31 30) scale(.38)">'+star+'</g></g>'
  };
  function sketch(name){
    const type=examples.find(([prefix])=>name.startsWith(prefix))?.[1];
    if(!type)return '';
    const palette=['case','box','holder','kit','dryer','clip','fountain'].includes(type)?['#e3f2ef','#79c4b8','#307769','#224842']:
      ['cup','medal','star','keyring','zodiac','lantern'].includes(type)?['#fff2d6','#ffdb70','#e69a34','#845126']:
      ['plane','snow','church'].includes(type)?['#e6f0fa','#b7d4ee','#5d8bb1','#34465a']:['#fff0e7','#fcb083','#dc6138','#773922'];
    const [bg,light,dark,ink]=palette;
    const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="t" x2=".7" y2="1"><stop stop-color="'+light+'"/><stop offset="1" stop-color="'+dark+'"/></linearGradient></defs><rect width="100" height="100" fill="'+bg+'"/><ellipse cx="50" cy="86" rx="37" ry="6" fill="'+ink+'" opacity=".14"/><g fill="url(#t)" stroke="'+ink+'" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">'+shapes[type]+'</g></svg>';
    return 'data:image/svg+xml,'+encodeURIComponent(svg);
  }
  async function compress(file){
    if(!file||file.size>32*1024*1024||!/^image\/(png|jpeg|webp)$/i.test(file.type))throw Error('photo');
    const url=URL.createObjectURL(file);
    try{
      const image=new Image();
      image.src=url;
      await image.decode();
      const canvas=document.createElement('canvas');
      const ctx=canvas.getContext('2d');
      for(const size of [480,360,240,160]){
        const scale=Math.min(1,size/Math.max(image.naturalWidth,image.naturalHeight));
        canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
        canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
        ctx.fillStyle='#f1f3f6';
        ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(image,0,0,canvas.width,canvas.height);
        let src=canvas.toDataURL('image/webp',.81);
        if(!src.startsWith('data:image/webp;'))src=canvas.toDataURL('image/jpeg',.78);
        if(src.length<=48000)return src;
      }
    }catch{throw Error('photo')}finally{URL.revokeObjectURL(url)}
    throw Error('photo');
  }
  return {sketch,compress};
})();
