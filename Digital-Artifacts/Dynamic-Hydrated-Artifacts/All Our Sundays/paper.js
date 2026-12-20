// The book is drawn in 800 × 1040 paper units. The same artwork is used on
// the resting page and the surface that bends around the spine.
'use strict';
const Paper = (() => {
  const a = window.ALBUM, ink = '#193f35', gold = '#ba8544', berry = '#a6402c';
  const serif = 'SerifBook, Georgia, serif', pen = 'Pen, cursive', sans = 'DM, sans-serif';
  const pi = Math.PI;
  function sheet(w = 960, h = 1248) {
    const el = document.createElement('canvas');
    el.width = w;
    el.height = h;
    return el;
  }
  function ctx(el) {
    const c = el.getContext('2d');
    c.setTransform(el.width / 800,0,0,el.width / 800,0,0);
    c.imageSmoothingQuality = 'high';
    c.lineCap = c.lineJoin = 'round';
    return c;
  }
  function line(c, d, color, w = 2, fill = false) {
    const path = new Path2D(d);
    c.lineWidth = w;
    if (fill) { c.fillStyle = color; c.fill(path); }
    else { c.strokeStyle = color; c.stroke(path); }
  }
  function dot(c,x,y,r,color) {
    c.fillStyle = color; c.beginPath(); c.arc(x,y,r,0,2*pi); c.fill();
  }
  function at(c,x,y,angle,scale,fn) {
    c.save(); c.translate(x,y); c.rotate(angle); c.scale(scale,scale); fn(); c.restore();
  }
  function gradient(c,x1,y1,x2,y2,colors) {
    const g = c.createLinearGradient(x1,y1,x2,y2);
    colors.forEach((col,i) => g.addColorStop(i/(colors.length-1), col));
    return g;
  }
  // Reproducible woven buckram and uncoated paper, generated once per session.
  function texture(fabric) {
    const tile = sheet(300,300), c = tile.getContext('2d');
    const img = c.createImageData(300,300);
    let seed=31;
    for(let y=0;y<300;y++) for(let x=0;x<300;x++) {
      seed = (Math.imul(1664525,seed)+1013904223) >>> 0;
      const weave = fabric ? [8,-4,2,-6][x%4] + [9,0,-5,3][y%4] : 0;
      const v = (seed/4294967296-.5) * (fabric ? 23 : 12) + weave;
      const j = 4*(y*300+x);
      img.data[j]=img.data[j+1]=img.data[j+2] = v>0 ? 255:0;
      img.data[j+3] = Math.abs(v) * (v>0 ? 1 : fabric?3.8:1.4);
    }
    c.putImageData(img,0,0); return tile;
  }
  const linen = texture(true), paper = texture(false);
  function grain(c, tile, opacity = 1) {
    c.save(); c.globalAlpha=opacity; c.scale(.75,.75);
    c.fillStyle=c.createPattern(tile,'repeat'); c.fillRect(0,0,1100,1450); c.restore();
  }
  function flower(c,x,y,r,color,center,angle=0) {
    at(c,x,y,angle,r/40,()=>{
      for(let j=0;j<13;j++) {
        c.rotate(2*pi/13);
        c.fillStyle=color; c.beginPath();
        c.ellipse(0,-24+1.3*Math.sin(j*4),4.2,15+j%3,.03,0,2*pi); c.fill();
      }
      dot(c,0,0,9.5,center); dot(c,-2,-2,4,'#fff7bc70');
    });
  }
  function star(c,x,y,size,col) {
    at(c,x,y,0,size/12,()=>line(c,'M0 -14 Q1 -1 10 0 Q1 1 0 14 Q-1 1 -10 0 Q-1 -1 0 -14Z',col,1,true));
  }
  function heart(c,x,y,r,col) {
    at(c,x,y,-.16,r/22,()=>line(c,'M0 19 C-42 -2 -11 -33 0 -8 C14 -30 38 -13 0 19Z',col,1,true));
  }
  function sprig(c,x,y,size,col) {
    at(c,x,y,-.07,size,()=>{
      line(c,'M1 0 Q-63 -88 -13 -198 M-25 -86 Q-16 -146 22 -155 M-22 -67 Q-64 -117 -62 -140',col,2.5);
      for(const [x0,y0,t,k] of [[-6,-10,-1,1],[-17,-40,.38,1],[-20,-49,-1.12,.79],[-27,-100,-.5,.75],
        [-26,-124,-.7,.98],[-25,-135,.56,.74],[-8,-136,.1,.61],[-55,-107,-.99,.55],[-13,-25,.9,.69]]) {
        at(c,x0,y0,t,k,()=>line(c,'M0 0 Q-20 -27 0 -60 Q9 -47 7 -24 Q5 -8 0 0',col,1,true));
      }
      flower(c,-14,-206,31,col,col,.1);
      flower(c,27,-157,15,col,col);
      dot(c,-62,-143,6,col);
      dot(c,-34,-191,4,col); dot(c,15,-181,3.3,col);
    });
  }
  function gild(el) {
    const c=ctx(el);
    c.fillStyle=gradient(c,0,80,790,960,['#225849','#144638','#113f33','#0f3b31','#11342c']);
    c.fillRect(0,0,800,1040);
    grain(c,linen,.97);
    const foil=gradient(c,106,90,721,914,['#bb8c52','#ffedae','#ebc678','#ffdf9a','#bc8d4e','#ffdc8a','#e4b979']);
    c.strokeStyle=foil;
    c.lineWidth=2.7;
    c.strokeRect(89,36,672,968);
    c.lineWidth=1;
    c.strokeRect(96,43,658,954);
    for(const x of [89,761]) for(const y of [36,1004]) {
      c.save(); c.translate(x,y);c.scale(x===89?1:-1,y===36?1:-1);
      line(c,'M0 116 Q0 53 25 53 Q53 53 53 25 Q53 0 116 0 M7 93 Q23 49 69 40 M93 7 Q49 23 40 69',foil,1.8);
      flower(c,29,29,19,foil,foil);
      star(c,61,61,8,foil);dot(c,82,14,2.5,foil);dot(c,14,82,2.5,foil);
      c.restore();
    }
    c.save();c.translate(424,0);
    for(const dir of [1,-1]){
      c.save();c.scale(dir,1);
      line(c,'M0 112 A195 195 0 0 1 195 307 L195 517 L0 517',foil,2.5);
      line(c,'M0 105 A202 202 0 0 1 202 307 L202 525 L0 525',foil,1);
      sprig(c,267,516,.86,foil);
      star(c,250,239,15,foil);star(c,224,186,8,foil);star(c,157,108,9,foil);
      dot(c,284,289,3.2,foil); dot(c,213,287,2.5,foil); dot(c,266,168,2.3,foil);
      line(c,'M39 862 Q112 856 168 864',foil,1.9);
      star(c,185,864,7,foil);
      c.restore();
    }
    heart(c,0,865,20,foil); star(c,0,78,16,foil);
    c.restore(); grain(c,linen,.16);
  }
  function type(c,s,x,y,font,color=ink,max=700,align='center',spacing=0) {
    c.save(); c.font=font; c.fillStyle=color; c.textAlign=align;
    if('letterSpacing' in c)c.letterSpacing=spacing+'px';
    c.fillText(s,x,y,max); c.restore();
  }
  function label(c,s,x,y,max=690,col='#88552c',size=23) {
    type(c,s.toUpperCase(),x,y,'700 '+size+'px '+sans,col,max,'center',3.5);
  }
  function wrap(c,text,max) {
    const lines=[]; let row='';
    for (const word of text.trim().split(/\s+/)) {
      if(c.measureText(word).width>max) {
        if(row)lines.push(row);
        row='';
        for(const letter of word) {
          if(row && c.measureText(row+letter).width>max) {lines.push(row); row='';}
          row+=letter;
        }
        continue;
      }
      const more = row ? row+' '+word : word;
      if(row && c.measureText(more).width>max){lines.push(row); row=word;}
      else row=more;
    }
    if(row) lines.push(row);
    return lines;
  }
  function background(c,side) {
    c.fillStyle=gradient(c,50,40,740,1060,['#fff9e8','#fdf6e6','#f5ebd6']);c.fillRect(0,0,800,1040);
    grain(c,paper,.9);
    c.save();
    if(side==='left'){c.translate(800,0);c.scale(-1,1);}
    const g=c.createLinearGradient(0,0,115,0);
    for(const [p,v] of [[0,.33],[.04,.22],[.2,.11],[.52,.035],[1,0]])g.addColorStop(p,'rgba(77,42,10,'+v+')');
    c.fillStyle=g;c.fillRect(0,0,116,1040);c.restore();
  }
  function bookplate(c) {
    c.fillStyle='#235041';c.fillRect(0,0,800,1040);
    for(let y=10;y<1075;y+=66) for(let x=5;x<853;x+=66) {
      const xx=x+((y-10)%132===0?0:33);
      if(x>690||x<100||y<175||y>850) flower(c,xx,y,14,'#ddb76865','#e6b86880',y);
    }
    grain(c,linen,.42);
    c.save();c.translate(400,514);c.rotate(-.028);
    c.shadowColor='#0b1a158a';c.shadowOffsetY=10;c.shadowBlur=17;
    c.fillStyle='#fff6df';c.fillRect(-322,-354,644,708);
    c.shadowColor='transparent';c.strokeStyle=gold;c.lineWidth=2.4;
    c.strokeRect(-304,-336,608,672);
    c.lineWidth=1;c.strokeRect(-297,-329,594,658);
    flower(c,0,-262,33,'#bd7542','#e9b34f');
    label(c,'For',0,-181,420);
    c.font='italic 128px '+serif;
    const nameSize=Math.max(46,Math.min(128,Math.floor(128*530/c.measureText(a.recipient).width)));
    type(c,a.recipient,0,-110+nameSize*.35,'italic '+nameSize+'px '+serif,ink,530);
    const message=a.dedication.split(/\n+/);
    let lines=[],size=49;
    do {
      c.font='500 '+size+'px '+pen;
      lines=message.flatMap(p=>wrap(c,p,517));
      // Reflow a dedication pasted as many short lines before reducing its size.
      if(lines.length>7)lines=wrap(c,a.dedication,517);
      if(lines.length*size*1.04<244||size<=23)break;
      size--;
    }while(true);
    const height = size*1.06;
    lines.forEach((s,i)=>type(c,s,0,98+(i-(lines.length-1)/2)*height,c.font,'#412f23',520));
    if(a.sender.length>15) {
      label(c,'With love from',0,257,515,berry,19);
      type(c,a.sender,0,295,'500 40px '+pen,ink,515);
    } else label(c,'With love from '+a.sender,0,281,515,berry,22);
    c.restore();
  }
  function photo(c,img,x,y,w,h,focus=.5) {
    if(!(img && img.naturalWidth)) {
      c.fillStyle='#234f41'; c.fillRect(x,y,w,h);
      flower(c,x+w/2,y+h/2,w*.155,'#fff0bd','#ecae4d');
      return;
    }
    const s=Math.max(w/img.naturalWidth,h/img.naturalHeight);
    const cw=w/s,ch=h/s;
    c.drawImage(img,(img.naturalWidth-cw)/2,(img.naturalHeight-ch)*focus,cw,ch,x,y,w,h);
  }
  function frame(c,print,flat=false) {
    const {x,y,w,h,turn,image,focus}=print;
    at(c,x+w/2,y+h/2,turn*pi/180,1,()=>{
      c.translate(-w/2,-h/2);
      if(flat) {
        c.shadowBlur=12;c.shadowColor='#48241055';c.shadowOffsetX=3;c.shadowOffsetY=7;
        c.fillStyle='#fffdf6';c.fillRect(0,0,w,h);
        c.shadowColor='transparent';
        photo(c,image,13,13,w-26,h-26,focus);
      } else {
        c.fillStyle='#92623012';c.fillRect(0,0,w,h);
        c.lineWidth=2;c.strokeStyle='#ac824c73';c.setLineDash([8,9]);c.strokeRect(0,0,w,h);
        c.fillStyle='#996e3630';c.fillRect(0,h-9,w,9);
      }
    });
  }
  function printed(c,page,side) {
    const {items,chapter,first,i}=page, duo=items.length===2;
    const offset = side==='left'?-11:11;
    if(first) {
      label(c,'Chapter '+String(chapter.n+1).padStart(2,'0'),400+offset,78,560,berry);
      type(c,chapter.name,400+offset,151,'italic 500 79px '+serif,ink,685);
    } else {
      label(c,chapter.date,400+offset,78,620,'#885936',24);
    }
    const prints=items.map((item,j)=>{
      const wide = item.image.naturalWidth/Math.max(item.image.naturalHeight,1)>1.18;
      const w=duo?408:first?544:wide?645:588;
      const h=duo?326:first?510:wide?500:578;
      const x=400+offset-w/2+(duo?(j?66:-62):0);
      const y=duo?137+j*430:first?266:wide?235:190;
      const turn=duo?(j===0?-3:2.7):(i%2?-2.3:2.1);
      const obj={...item,x,y,w,h,turn,focus:duo && j===1 && chapter.n===0 ? .07 : .5};
      frame(c,obj);
      const max=duo?565:642;
      c.font=(duo?'500 46px ':'500 53px ')+pen;
      const lines=wrap(c,item.caption,max);
      if(lines.length===2&&lines[1].length<8){
        const words=lines[0].split(' ');
        while(words.length>1&&lines[1].length<11)lines[1]=words.pop()+' '+lines[1];
        lines[0]=words.join(' ');
      }
      const caption=lines.length>2?[lines[0],lines.slice(1).join(' ')]:lines;
      if(duo&&caption.length>1)c.font='500 39px '+pen;
      const base=y+h+(duo?63:91)-(caption.length>1?20:0);
      at(c,x+w/2,base,turn*.008,1,()=>{
        caption.forEach((str,k)=>type(c,str,0,k*(duo?36:51),c.font,'#382b22',max));
      });
      if(duo){
        const cx=j?103:698,cy=y+155;
        if(j)heart(c,cx,cy,25,berry);
        else {star(c,cx,cy,30,gold);star(c,cx-32,cy-42,14,gold);star(c,cx+24,cy+40,9,gold);}
      }
      return obj;
    });
    if(first)label(c,chapter.date,400+offset,958,600,'#8c5d30',21);
    else if(!duo) {
      if(i%3===0)flower(c,400+offset,936,27,'#b88847','#744739');
      else {
        line(c,'M327 932 Q394 924 469 936',berry,2.8);
        heart(c,501,930,14,berry);
      }
    }
    type(c,String(i),400+offset,1002,'italic 500 31px '+serif,'#855d40');
    return prints;
  }
  function end(c,pocketLabel,opened=false) {
    const withPocket=Boolean(pocketLabel);
    c.strokeStyle='#ac8c58';c.lineWidth=2;c.strokeRect(46,48,708,942);
    flower(c,400,opened?108:withPocket?137:245,48,'#bd8241',gold);
    let size=withPocket?67:90,lines;
    const textHeight=opened?125:withPocket?193:385;
    do {
      c.font='italic 500 '+size+'px '+serif;
      lines=wrap(c,a.ending,590);
      if(lines.length*size<=textHeight||size<=32)break;
      size--;
    }while(true);
    const dy=withPocket?size*.97:size*1.01, mid=opened?222:withPocket?284:514;
    lines.forEach((txt,j)=>type(c,txt,400,mid+(j-(lines.length-1)/2)*dy,c.font,ink,605));
    if(withPocket)label(c,pocketLabel,400,902,613,berry,25);
    else {
      type(c,a.sender,400,776,'500 82px '+pen,berry,530);heart(c,400,845,21,berry);
    }
  }
  function roseSpread(c,image,side,single) {
    // Both faces share an origin at the fold. The left half follows the curl
    // of the turning sheet while the right half rests on the next page.
    const width=single?400:800;
    const left=side==='left';
    c.save();
    c.translate(single||left?width:0,0);
    const sides=single?[-1,1]:[left?-1:1];
    for(const dir of sides) {
      c.save();
      c.scale(dir,1);
      background(c,'right');
      const margin=single?30:50;
      for(const corner of [1,-1]) {
        c.save();
        c.translate(width-margin,corner===1?margin:1040-margin);
        c.scale(-1,corner);
        line(c,'M0 '+(520-margin)+' V0 H'+(width-margin),gold,1.6);
        line(c,'M0 105 Q0 55 24 55 Q55 55 55 24 Q55 0 105 0',gold,2);
        flower(c,28,28,17,gold,gold);
        c.restore();
      }
      c.restore();
    }
    const offset=single?201:471;
    const space=single?293:505;
    function inscription(prefix,name,x,y) {
      const text=prefix+' '+name;
      at(c,x,y,-.08,1,()=>{
        c.font='500 70px '+pen;
        if(c.measureText(text).width<=space*1.2) {
          type(c,text,0,0,c.font,ink,space);
        } else {
          type(c,prefix,0,-47,'500 43px '+pen,ink,space);
          c.font='500 58px '+pen;
          const size=Math.max(36,Math.min(58,Math.floor(58*space/c.measureText(name).width)));
          type(c,name,0,5,'500 '+size+'px '+pen,ink,space);
        }
      });
    }
    inscription('For',a.recipient,-offset,single?164:326);
    inscription(a.signoff,a.sender,offset,single?843:732);
    heart(c,offset,single?905:794,23,berry);
    c.translate(0,514);
    c.rotate(single?.41:.54);
    const height=single?818:946;
    c.shadowColor='#48200c66';
    c.shadowBlur=17;c.shadowOffsetX=9;c.shadowOffsetY=15;
    if(image.naturalWidth) {
      const w=height*image.naturalWidth/image.naturalHeight;
      c.drawImage(image,-w/2,-height/2,w,height);
    } else {
      line(c,'M0 400 Q-32 40 0 -230','#4c632e',11);
      flower(c,0,-230,166,'#ac1622',gold);
    }
    c.restore();
  }
  function pageArt(page,side,single,opened) {
    const el=sheet(),c=ctx(el);let prints=[];
    if(page.kind==='rose') {
      roseSpread(c,page.image,side,single);
      if(side==='right') {
        el.setAttribute('role','img');
        el.setAttribute('aria-label','A red rose tucked between the pages. For '+a.recipient+'. '+a.signoff+' '+a.sender);
      }
    } else background(c,side);
    if(page.kind==='dedication')bookplate(c);
    if(page.kind==='photo')prints=printed(c,single?{...page,items:page.compact}:page,side);
    if(page.kind==='end')end(c);
    if(page.kind==='pocket'){
      const pocketLabel=opened?'Turn the page':'Open your invitation';
      if(single||page.combined)end(c,pocketLabel,opened);
      else {
        bookplatePattern(c);label(c,'For '+a.recipient,400,opened?102:252,649,'#ffe6ac',33);
        label(c,pocketLabel,400,861,640,'#ffe6ac',25);
      }
    }
    return {el,prints,page,side,single,opened};
  }
  function bookplatePattern(c) {
    c.fillStyle='#1a493b';c.fillRect(0,0,800,1040);grain(c,linen,.95);
    c.strokeStyle='#c9a664';c.lineWidth=2;c.strokeRect(44,44,712,952);
    for(const x of [85,715]) for(const y of [85,955])flower(c,x,y,29,'#ddb96e','#e1a34c');
  }
  function flat(art,invitationPhoto) {
    const el=sheet(800,1040),c=ctx(el); c.drawImage(art.el,0,0,800,1040);
    art.prints.forEach(p=>frame(c,p,true));
    if(art.page.kind==='pocket') {
      const withMessage=art.single||art.page.combined;
      const top=withMessage?(art.opened?447:424):340;
      c.save();c.translate(111,top);c.rotate(-.04);
      c.shadowColor='#24150b7a';c.shadowBlur=30;c.shadowOffsetY=16;
      c.fillStyle='#ebc699';c.fillRect(0,0,578,372);c.shadowBlur=3;
      if(art.opened){
        const slipTop=withMessage?-164:-200,flapTop=withMessage?-169:-222;
        line(c,'M0 0H578L289 '+flapTop+'Z','#fae5bd',1,true);
        c.fillStyle='#fff6d8';c.fillRect(34,slipTop,510,302);
        c.save();c.shadowColor='transparent';
        photo(c,invitationPhoto,157,slipTop+26,264,220);c.restore();
        line(c,'M0 372L289 129L578 372Z','#f1d3a3',1,true);
      }else{
        line(c,'M0 0H578L289 222Z','#fae5bd',1,true);
        flower(c,289,213,57,'#fffdf2','#eeae33');
      }
      c.restore();
    }
    return el;
  }
  function ticket(el,img) {
    const c=ctx(el),inv=a.invite;
    c.fillStyle='#fff4d8';c.fillRect(0,0,800,1000);grain(c,paper);
    c.strokeStyle='#c59450';c.lineWidth=3;c.strokeRect(26,26,748,948);
    c.lineWidth=1;c.strokeRect(33,33,734,934);
    if(a.recipient.length+a.sender.length>24) {
      type(c,'For '+a.recipient,400,83,'600 28px '+sans,berry,650);
      type(c,'From '+a.sender,400,120,'600 28px '+sans,berry,650);
    } else label(c,'For '+a.recipient+'  ·  from '+a.sender,400,104,655,berry,24);
    c.save();
    c.beginPath(); c.arc(400,342,194,pi,pi*2);c.lineTo(594,489);c.lineTo(206,489);c.closePath();c.clip();
    photo(c,img,206,148,388,341);c.restore();
    for (const s of [-1,1]){
      c.save();c.translate(400,0);c.scale(s,1);sprig(c,275,485,.85,gold);star(c,240,226,21,gold);c.restore();
    }
    const gap = (2 - [inv.when, inv.where].filter(Boolean).length) * 32 + (inv.note ? 0 : 42);
    c.font='italic 500 103px '+serif;
    const titleSize=Math.max(60,Math.min(103,Math.floor(103*677/c.measureText(inv.title).width)));
    type(c,inv.title,400,580 + titleSize*.32 + gap,'italic 500 '+titleSize+'px '+serif,ink,677);
    if(inv.when)label(c,inv.when,400,694 + gap,650,berry,31);
    if(inv.where)type(c,inv.where,400,(inv.when ? 758 : 694) + gap,'500 39px '+sans,ink,670);
    const divider = 814 - gap + (inv.note ? 0 : 84);
    at(c,400,divider,0,1,()=>{
      line(c,'M-311 0H-72 M72 0H311',gold,1.6);
      heart(c,0,0,24,berry);
    });
    if(inv.note)type(c,inv.note,400,921 - gap,'500 52px '+pen,ink,660);
  }
  return {gild,pageArt,flat,ticket};
})();
