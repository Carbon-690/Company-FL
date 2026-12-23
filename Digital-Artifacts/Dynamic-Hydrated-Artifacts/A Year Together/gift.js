
'use strict';
const S=window.frameElement?.storyData || window.storySample;
const giftTitle=document.title;
const $ = (selector,where=document) => where.querySelector(selector);
const $$ = (selector,where=document) => [...where.querySelectorAll(selector)];
const el = name => document.createElement(name);
const safe = s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const to=safe(S.to),from=safe(S.from),year=+S.year;
const asset=(k,ext='webp')=>window.ASSETS?.[k]||'assets/'+k+'.'+ext;
const im=(n,c='',alt='')=>`<img draggable="false" alt="${safe(alt)}" class="${c}" src="${asset(n)}">`;
const photo=i=>S.photos[i];
const photoLabel=i=>S.memories[i] ? 'Photo '+(i+1)+', '+S.memories[i][0]+' '+year : S.postscript||'One last photo';
const print=(i,c='')=>`<img draggable="false" alt="${safe(photoLabel(i))}" class="${c}" src="${safe(photo(i))}">`;
const paths={
 gift:'<rect x="3" y="8" width="18" height="4" rx="1.3"/><path d="M5 12v8a1 1 0 001 1h12a1 1 0 001-1v-8M12 8v13M12 8C1 9 5 0 9 3c2 1 3 5 3 5Zm0 0c11 1 7-8 3-5-2 1-3 5-3 5Z"/>',
 audio:'<path d="M10 4.5 5.4 9H3a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h2.4L10 19.5a.88.88 0 0 0 1.5-.6V5a.85.85 0 0 0-1.5-.5ZM15.4 8.1a5.5 5.5 0 0 1 0 7.8M18.4 5a9.9 9.9 0 0 1 0 14"/>',
 muted:'<path d="M10 4.5 5.4 9H3a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h2.4L10 19.5a.88.88 0 0 0 1.5-.6V5a.85.85 0 0 0-1.5-.5ZM16 9l6 6m0-6-6 6"/>',
 headphones:'<path d="M3 15v-3a9 9 0 0118 0v3"/><rect x="3" y="12" width="5" height="9" rx="2.4"/><rect x="16" y="12" width="5" height="9" rx="2.4"/>',
 palette:'<path d="M12.1 21.6a9.6 9.6 0 119.7-10.5c.6 7.3-8.7 1.2-7.4 6.7.7 2.4-.3 3.8-2.3 3.8Z"/><g fill="currentColor" stroke="none"><circle cx="7.1" cy="13.4" r="1.4"/><circle cx="8.5" cy="8.4" r="1.4"/><circle cx="13.1" cy="6.65" r="1.4"/><circle cx="17.35" cy="9.25" r="1.4"/></g>',
 heart:'<path d="M20.6 5.08C18.28 2.65 14.14 3.4 12 6.1 9.86 3.4 5.72 2.65 3.4 5.08.2 8.47 1.2 14.18 12 21c10.8-6.82 11.8-12.53 8.6-15.92Z"/>',
 star:'<path d="M12 1Q13 11 23 12Q13 13 12 23Q11 13 1 12Q11 11 12 1Z" fill="currentColor" stroke="none"/>',
 glimmer:'<path fill="currentColor" stroke="none" d="M9.5 4Q11 13 19 14Q11 15 9.5 24Q8 15 0 14Q8 13 9.5 4M18 0Q19 5 24 6Q19 7 18 12Q17 7 12 6Q17 5 18 0"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 play:'<path d="M6.4 4.6c0-1 .9-1.5 1.7-1.1l12.2 7.4q1.4 1.1 0 2.2L8.1 20.5c-.8.4-1.7-.1-1.7-1.1Z" fill="currentColor"/>',
 pause:'<path d="M8 5v14m8-14v14" stroke-width="4.2"/>',
 repeat:'<path d="M3.4 10a8.7 8.7 0 1 1 1.2 7M3 4v6h6"/>',
 save:'<path d="M12 2.8v12.4m-5-4.7 5 5 5-5M4 15v4a2 2 0 002 2h12a2 2 0 002-2v-4"/>',
 check:'<path d="M4 12.5l5 5 11-11"/>',
 mail:'<rect x="2" y="5" width="20" height="15" rx="3"/><path d="m3 7 9 7 9-7"/>',
 flip:'<path d="M3.6 14.3C-.1 8.1 18.5 5 21.8 12c2.4 5-10 6.6-15 4.3m1-3-2.8 2.4L7 19"/><path d="M8 11V3h8v8m0 3v7H8v-3"/>',
 tap:'<path d="M8.4 11.7V5a1.7 1.7 0 0 1 3.4 0v6-1a1.65 1.65 0 0 1 3.3 0v1a1.6 1.6 0 0 1 3.2.2v1c1.1-1.2 3-.3 3 1.3 0 6-2.4 8-5.8 8h-2.4c-2.3 0-3.4-.8-5.2-3L4.5 14c-1.3-2.1.5-3.6 2.4-2l1.5 1.5Z"/><path d="M4 8A6 6 0 0 1 15 3"/>',
};
const icon=(name,cls='')=>`<svg aria-hidden="true" viewBox="0 0 24 24" class="icon ${cls}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.95">${paths[name]}</svg>`;
const doodle=`<svg aria-hidden="true" class="doodle" viewBox="0 0 58 53" fill="none" stroke="currentColor" stroke-linecap="round"><path d="M16 46C10 33-3 13 7 9c6-3 12 4 13 15C36-6 61 1 48 18 41 28 24 34 16 46Z" stroke-width="3.9"/><path d="M16 46C19 41 24 37 31 33" stroke-width="2.3"/></svg>`;
const underline=`<svg class="underline" viewBox="0 0 185 17" preserveAspectRatio="none" aria-hidden="true"><path d="M3 12Q85 -5 181 8Q80 4 3 15Z M50 15Q117 5 171 14Q116 10 50 17Z" fill="currentColor"/></svg>`;
const kicker=text=>`<div class="kicker"><i></i>${icon('star')}<span>${text}</span>${icon('star')}<i></i></div>`;
const heading=(lower,title)=>`${kicker(lower)}<h1>${title}</h1>`;
const main=$('#story'),foot=$('#foot'),sheet=$('#sheet'),notice=$('#notice'),music=sound.music;
const chapter=['Open gift','A note for you','Days together','Our year in numbers','Five memories','My favourite','Our song','Pinky promises','My letter','Our card'];
const lastChapter=chapter.length-1,letterChapter=lastChapter-1;
const themes=['Rose','Lavender','Peach','Mint','Starlight'];
let page=0,version=0,theme=S.theme||0,frame=0,noticeTimer,locked=false,swipeStart;
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
let film=0,pick=-1,vows=new Set(),opened=false,reverse=false,post=false;
const usedChapterActions=new Set();
const later=(f,ms)=>{let v=version;return setTimeout(()=>{if(version===v)f()},reduced()?Math.min(60,ms):ms)};
const cue=(...a)=>sound.cue(...a);
function notify(s){clearTimeout(noticeTimer);notice.textContent=s;notice.className='visible';noticeTimer=setTimeout(()=>notice.className='',2800)}
function updateSound(){
  const b=$('#audio'); b.innerHTML=icon(sound.enabled?'audio':'muted');
  b.title=sound.enabled?'Mute sound':'Turn sound on'; b.setAttribute('aria-label',b.title);
  if($('#hint'))$('#hint').innerHTML=icon(sound.enabled?'headphones':'muted')+(sound.enabled?'Best with sound on':'Tap for sound');
}
function applyTheme(t){theme=t;document.documentElement.dataset.theme=t;document.querySelector('meta[name=theme-color]').content=getComputedStyle(document.documentElement).getPropertyValue('--sky').trim()}
function confetti(target=main, count=28,colors=false){
  if(reduced())return;
  const r=target.getBoundingClientRect(),field=$('#celebrate');
  const range=Math.min(380,innerWidth*.45);
  for(let j=0;j<count;j++){
    const p=el('b'),a=Math.random()*Math.PI*2,x=range*(.4+Math.random()*.71)*Math.sin(a),y=-Math.abs(Math.cos(a))*(range*.38+range*Math.random())+40;
    p.innerHTML=icon(j%3?'star':'heart');p.style.cssText=`left:${r.left+r.width/2}px;top:${r.top+r.height/2}px;color:${(colors||['#ff6389','#ffbe53','#fff','#b697ff','#fd9e8d'])[j%5]};width:${8+Math.random()*14}px`;
    field.append(p);
    p.animate([{transform:'scale(.1)'},{transform:`translate(${x*.8}px,${y}px) rotate(${x}deg)`,opacity:1,offset:.45},{transform:`translate(${x}px,${y+range*.89}px) rotate(${x*2}deg)`,opacity:0}],{duration:1000+Math.random()*690,easing:'cubic-bezier(.19,.53,.23,1)',delay:j*3}).onfinish=()=>p.remove();
  }
}
function skyArt(){
 let stars='';
 for(let i=0;i<80;i++){
   const x=(i*97.45+11)%100,y=(i*61.783+2)%98;
   stars+=`<i class="spark s${i%5}" style="left:${x}%;top:${y}%;width:${i%6===0?16:i%3===0?9:5}px;animation-delay:-${(i*.357)%4}s">${i%3?icon('star'):''}</i>`;
 }
 $('#sky').innerHTML=`<div class="mist"></div><div class="rim"></div><div class="drift">${stars}</div>
 <div class="floaters">${im('silk','silk silk1')}${im('silk','silk silk2')}
 ${im('gem','orbit o1')}${im('lilac','orbit o2')}${im('glint','orbit o3')}${im('gem','orbit o4')}</div>
 <div class="noise"></div>`;
}
function openSheet(title,body,cl=''){
 sheet.className=cl;
 sheet.innerHTML=`<button class="round" id="dismiss" aria-label="Close">${icon('close')}</button><h2 id="dlg-title">${title}</h2>${body}`;
 if(!sheet.open)sheet.showModal();sheet.scrollTop=0;
 $('#dismiss').onclick=()=>{cue('tap');sheet.close()};
}
sheet.onclick=e=>{if(e.target===sheet){const b=sheet.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)sheet.close()}};
function chooseTheme(){
 cue('tap');
 openSheet('Pick a colour',`<div class="swatches">${themes.map((c,i)=>`<button data-color="${i}" aria-pressed="${i===theme}"><span>${i===theme?icon('check'):''}</span>${c}</button>`).join('')}</div>`);
 $$('[data-color]',sheet).forEach(b=>b.onclick=()=>{applyTheme(+b.dataset.color);cue('pop',theme);sheet.close()});
}
function unlockNext(){
 usedChapterActions.add(page);
 $('#next').disabled=false;
}
function nav(){
 const labels=['','Days together','Our numbers','Our memories','My favourite','Our song','Our promises','My letter','Our card'];
 foot.hidden=!page;
 if(!page){foot.innerHTML='';return}
 foot.innerHTML=`<button id="prev">Back</button>
 <div id="meter" role="progressbar" aria-label="Chapter progress" aria-valuemax="${lastChapter}" aria-valuenow="${page}" aria-valuetext="Chapter ${page} of ${lastChapter}"><span class="bars" aria-hidden="true">${Array.from({length:lastChapter},(_,i)=>`<i class="${i===page-1?'here':i<page?'past':''}"></i>`).join('')}</span></div>
 <button class="pill small" id="next">${page===lastChapter?icon('repeat')+'Play again':labels[page]+icon('glimmer')}</button>`;
 $('#prev').onclick=()=>go(page-1);
 const next=$('#next');
 // The opening note and automatic calendar have no visible action to complete.
 next.disabled=page>=3&&!usedChapterActions.has(page);
 next.onclick=()=>page===lastChapter?replay():go(page+1);
}
function replay(){
 usedChapterActions.clear();
 film=0;pick=-1;vows.clear();opened=reverse=post=false;
 sound.resetRecord();go(0);
}
function go(p,first=false){
 if(p<0||p>lastChapter||locked||sheet.open)return;
 const prev=page;notice.className='';version++;page=p;cancelAnimationFrame(frame);
 if(prev===6)sound.finishHandoff();
 if(!first)cue('move',p);
 document.body.dataset.page=p;document.body.classList.toggle('cover',!p);
 document.body.classList.toggle('reading',p===letterChapter&&opened);
 nav();main.innerHTML=`<section class="scene p${p} ${prev>p?'returning':''}"></section>`;
 const pane=$('.scene',main);
 [cover,intro,days,numbers,memories,favourite,song,promises,letter,finale][page](pane);
 document.title=`${giftTitle} · ${S.to} · ${chapter[page]}`;
 main.setAttribute('aria-label',page?`Chapter ${page} of ${lastChapter}. ${chapter[page]}`:`A gift for ${S.to}`);
 if(!first)main.focus({preventScroll:true});
 window.scrollTo(0,0);
}
function cover(p){
 p.innerHTML=`<div class="hero">
 <div class="auraHalo"></div>
 <div class="rings"><i></i><i></i></div>
 <svg class="thread" viewBox="0 0 660 360" aria-hidden="true"><path d="M32 198Q17 78 88 126C177 182 33 218 58 135C110 21 194 174 278 163S589 31 600 130C611 227 487 162 553 130S643 181 633 227"/></svg>
 <div class="trinkets">
 ${['star','gem','lilac','gem','glint','glint','flower','glint'].map((n,i)=>im(n,'t'+i)).join('')}
 ${[1,2,3,4,5,6,7,8].map(i=>icon('star','s'+i)).join('')}</div>
 <div class="shadow"></div>
 <button aria-label="Open gift" id="parcel">
 <span class="package">${im('base','boxBase')}${im('star','prize')}${im('lid','boxLid')}${im('bow','bow')}${im('mock','boxFull','Pink gift with a satin bow and a golden heart charm')}<span id="loose"></span><span class="shine">${icon('star')}</span></span></button>
 </div>
 <div class="greeting">${kicker('Our '+year)}
 <h1 class="${S.to.length>10?'long':''}">For you, <em>${to}${underline}${doodle}</em></h1>
 <p class="script">With love from ${from}</p></div>
 <div class="opener"><button class="pill" id="unwrap">${icon('gift')}Tap to open</button>
 <button id="hint" class="hint"></button></div>`;
 updateSound();
 $('#hint').onclick=()=>{sound.toggle();updateSound()};
 $('#unwrap').onclick=unwrap;
 const box=$('#parcel');
 box.onclick=e=>{if(e.detail===0||travel<=.1||dy>.18)unwrap()};let start,dy=0,travel=0;
 box.onpointerdown=e=>{if(locked)return;start=e.clientY;dy=travel=0;box.setPointerCapture(e.pointerId);box.classList.add('held');sound.start()};
 box.onpointermove=e=>{
  if(start==null||locked)return;
  dy=Math.min(1,Math.max(0,(start-e.clientY)/90));
  travel=Math.max(travel,dy); box.style.setProperty('--pull',dy);
  if(dy>.04)bowFrame(1+Math.floor(dy*4));
  else{box.classList.remove('tug');$('#loose').innerHTML=''}
 };
 box.onpointercancel=()=>{start=null;box.classList.remove('held');box.style.removeProperty('--pull');$('#loose').innerHTML='';box.classList.remove('tug')};
 box.onpointerup=e=>{start=null;box.classList.remove('held');if(dy>.18)unwrap();else if(travel)box.onpointercancel()};
 const preload=['base','lid','bow','heart','cloud',...[...String(year)].map(n=>'year'+n),...Array.from({length:9},(_,i)=>'untie'+(i+1))];
 preload.forEach(n=>{let img=new Image();img.src=asset(n)});
}
function bowFrame(k){
 const frame=$('#loose');
 if(frame.dataset.n==k&&frame.children.length)return;
 frame.dataset.n=k;$('#parcel').classList.add('tug');frame.innerHTML=im('untie'+k);
}
function unwrap(){
 if(locked||page!==0||sheet.open)return;
 locked=true;$('#theme').disabled=true;
 const box=$('#parcel'),h=$('.hero');
 cue('pull');h.classList.add('opening');
 let pos=Number(box.style.getPropertyValue('--pull'))||0;
 const start=Math.max(1,Math.round(pos*5)),time=reduced()?0:600-pos*205;
 for(let i=start;i<=9;i++)later(()=>bowFrame(i),80+(i-start)*(time-115)/(10-start));
 later(()=>{h.classList.add('pop');cue('open');confetti(box,49)},time+38);
 later(()=>{locked=false;$('#theme').disabled=false;go(1,true)},reduced()?61:time+1140);
}
function intro(p){
 p.innerHTML=`<button class="yearArt" aria-label="Make a shower of stars">
 ${im('cloud','floatCloud')}${im('star','buddy b1')}${im('heart','buddy b2')}
 <span class="yearDigits">${[...String(year)].map(n=>im('year'+n)).join('')}</span>
 ${im('glint','flash f1')}${im('glint','flash f2')}${im('gem','flash f3')}</button>
 <div class="introNote">
 ${heading('Just between us',`Hey, <em>${to}.</em>`)}
 <p class="verse">${safe(S.intro)}</p></div>`;
 $('.yearArt').onclick=e=>{cue('kiss');confetti(e.currentTarget);jump($('.b1'));jump($('.b2'))};
}
function jump(b){if(!reduced())b.animate([{translate:'0'},{translate:'0 -16px',offset:.4},{translate:'0'}],{duration:570,easing:'ease-out'})}


function days(p){
 const total=new Date(year,1,29).getMonth()===1?366:365;
 const amt=Math.min(+S.days,total);
 const note=S.dayNote.replaceAll('{rest}',total-amt).replace('other 1 days','other day');
 p.innerHTML=`${heading('The two of us',`Days <em>together</em>`)}
 <button class="calendar" aria-label="Flip through the calendar again">${im("calendar")}
 <span class="date"><b>${reduced()?amt:0}</b><span>out of ${total}</span></span></button>
 <div class="yearHearts" aria-hidden="true">${Array.from({length:total},(_,i)=>`<i data-i="${i}" style="--d:${(i*4)}ms"></i>`).join('')}</div>
 <strong class="percent">We spent ${Math.round(amt/total*100)}% of ${year} together.</strong>
 <p class="verse">${safe(note)}</p>`;
 const cal=$('.calendar'),dots=$$('.yearHearts i'),label=$('.date b'),nodes=dots.filter((d,i)=>Math.floor((i+1)*amt/total)>Math.floor(i*amt/total));
 let running=false;
 function flip(){
  if(running)return; running=true;
  if(reduced()){nodes.forEach(n=>n.className='lit');cue('pop');running=false;return}
  nodes.forEach(n=>n.className='');
  let t0=performance.now(),shown=0,flips=-1;
  function tick(t){
   const f=Math.max(0,Math.min((t-t0)/1690,1)),u=1-Math.pow(1-f,2);
   let n=Math.round(u*amt);
   while(shown<n)nodes[shown++].className='lit';
   label.textContent=n;
   if(Math.floor(u*9)>flips&&n<amt){
    flips++;cue('flip');
    const paper=el('span');paper.className='leaf';paper.textContent=n;cal.append(paper);later(()=>paper.remove(),470);
   }
   if(f<1)frame=requestAnimationFrame(tick);
   else{running=false;cue('pop',3);jump($('.date'))}
  }
  frame=requestAnimationFrame(tick);
 }
 cal.onclick=flip;later(flip,340);
}
function charm(key){
 if(key==='hug'){
  return `<i class="charm hugIcon" aria-hidden="true">${im('star')}${im('heart')}${im('gem')}</i>`;
 }
 if(key!=='date')return im(key,'charm');
 return `<i aria-hidden="true" class="charm dateIcon" style="background-image:url(${asset('gem')}),url(${asset('calendar')})"></i>`;
}
function numbers(p){
 p.innerHTML=`${heading('Our '+year,`Our year in <em>numbers</em>`)}
 <div class="stats">${S.stats.map(([n,l,s,art],i)=>`<button class="tile" data-stat="${i}">${charm(art)}<b>${safe(n)}</b><span>${safe(l)}</span></button>`).join('')}</div><p class="hint">${icon('tap')}Tap a number to read the story.</p>`;
 $$('[data-stat]').forEach((b,i)=>b.onclick=()=>{
   unlockNext();
   const [n,l,s,art]=S.stats[i];cue('pop',i);
   openSheet(`${charm(art)}${safe(n)} <em>${safe(l)}</em>`,`<p class="verse">${safe(s)}</p><p class="script">— ${from}</p>`,'statSheet tile'+i);
 });
}
function memories(p){
 p.innerHTML=`${heading('Five photos',`Our favourite <em>days</em>`)}
 <div class="instant">
  <button id="camera" aria-label="Next photo">${im('camera')}${icon('star','bulb')}</button>
  <div class="slot"><div class="prints"></div></div>
 </div>
 <div class="printControls"><div class="pins"></div>
 <button class="soft" id="print-next"></button></div>`;
 const holder=$('.prints'),slot=$('.slot'),camera=$('.instant');
 // Reserve room beneath the camera for the full print and its date.
 const sizePrint=new ResizeObserver(([{target}])=>{
   const extra=slot.offsetTop+target.offsetTop+target.offsetHeight+10-camera.offsetHeight;
   camera.style.marginBottom=Math.max(0,extra)+'px';
 });
 function showPic(n,first=false){
  const nextPhoto=(n+5)%5;
  if(nextPhoto!==film)unlockNext();
  film=nextPhoto;
  const old=$('.polaroid:not(.out)',holder);
  if(old){old.classList.add('out');old.inert=true;later(()=>old.remove(),520)}
  const card=el('button');card.className='polaroid';
  card.innerHTML=`${print(film)}${icon('mail','readIcon')}<span>${safe(S.memories[film][0])} ${year}</span>`;
  card.setAttribute('aria-label','Read note for '+photoLabel(film));card.onclick=()=>readMemory(film);
  holder.appendChild(card);
  sizePrint.disconnect();
  sizePrint.observe(card);
  if(first)later(()=>cue('shutter'),182);else cue('shutter');
  const light=$('.bulb');if(!reduced())light.animate([{opacity:0},{opacity:1,offset:.1},{opacity:0}],{duration:490,delay:first?234:42});
  $('.pins').innerHTML=S.memories.map((_,i)=>`<button data-pin="${i}" aria-label="Show ${safe(photoLabel(i))}" aria-pressed="${film===i}"><i></i></button>`).join('');
  $$('[data-pin]').forEach((b,i)=>b.onclick=()=>showPic(i));
  $('#print-next').innerHTML=icon(film===4?'repeat':'gift')+(film===4?'First photo':'Next photo');
 }
 p.printPhoto=showPic;
 $('#print-next').onclick=$('#camera').onclick=()=>showPic(film+1);
 showPic(film,true);
}
function readMemory(i){
 cue('page');const [month,msg]=S.memories[i];
 openSheet(`${safe(month)} ${year}`,`${print(i,'snap')}<p class="verse">${safe(msg)}</p><button class="soft fav">${icon('heart',pick===i?'filled':'')}${pick===i?'Use original photo':'Add to our card'}</button>`,'note');
 $('.fav',sheet).onclick=()=>{pick=pick===i?-1:i;cue('seal');sheet.close();notify(pick===i?'Photo added to our card.':'The original photo is back on our card.')};
}
function favourite(p){
 const [month,msg]=S.memories[0];
 p.innerHTML=`<h1>My favourite <em>memory</em></h1>
 <button class="postcard ${reverse?'flipped':''}" aria-label="Turn the photo over">
 <span class="inner"><span class="front side">${print(0)}${im('gem','sticker')}<span class="script">${safe(month)} ${year}</span></span>
 <span class="rear side">${im('flower')}<span class="script">${safe(msg)}</span><span>— ${from}</span></span></span></button>
 <button id="turn" class="soft"></button>`;
 const update=()=>{$('#turn').innerHTML=icon('flip')+(reverse?'See the photo':'Read my note')};
 $('.postcard').onclick=$('#turn').onclick=()=>{
  unlockNext();
  cue('page');
  reverse=!reverse;
  $('.postcard').classList.toggle('flipped',reverse);
  update();
 };
 update();
}
function song(p){
 if(!music.getAttribute('src')){
  if(S.audio)music.crossOrigin='anonymous';
  music.src=S.audio||asset('song','mp3');
 }
 p.innerHTML=`${kicker('Our song for '+year)}
 <button class="recordPlayer" aria-label="Play our song">
 ${im('deck','deck')}<span class="platter">${im('record')}<i></i></span>
 ${im('arm','arm')}<span class="lamp"></span>
 </button>
 <h1>${safe(S.track)}</h1><p class="script">${safe(S.artist)}</p>
 <div class="transport">
 <input aria-label="Song position" type="range" min="0" max="1000" value="0" id="seek">
 <div class="times"><span id="current">0:00</span><span id="total">0:00</span></div>
 <button class="play" aria-label="Play our song" id="play"></button></div>
 <p class="hint">${icon('repeat')} We listened to this together ${safe(S.plays)} ${+S.plays===1?"time":"times"}.</p>`;
 function paint(){
  if(page!==6)return;
  const b=$('#play'),on=!music.paused;
  const label=on?'Pause our song':'Play our song';
  b.innerHTML=icon(on?'pause':'play');b.setAttribute('aria-label',label);
  $('.recordPlayer').setAttribute('aria-label',label); $('.recordPlayer').classList.toggle('on',on);
 }
 function fmt(t){return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')}
 function update(){
  if(page!==6)return;
  const t=music.currentTime||0, d=Number.isFinite(music.duration)?music.duration:0,k=d?t/d:0;
  $('#current').textContent=fmt(t);$('#total').textContent=fmt(d);
  $('#seek').value=k*1000;$('#seek').style.setProperty('--pos',k*100+'%');
  $('.arm').style.setProperty('--a',(8+22*k)+'deg');
 }
 $('#seek').oninput=e=>{if(music.duration){music.currentTime=e.target.value/1000*music.duration;update()}};
 music.onplay=music.onpause=music.onended=paint;music.ontimeupdate=music.onloadedmetadata=update;
 $('#play').onclick=$('.recordPlayer').onclick=()=>{
  unlockNext();
  if(!music.paused){sound.stopRecord();cue('song');return}
  if(!sound.enabled){sound.toggle();updateSound()}
  cue('song');
  sound.playRecord().catch(error=>{
   if(error.name==='AbortError')return;
   sound.stopRecord();
   if(page===6)notify("The song didn’t play. Tap to try again.");
  });
 };
 paint();update();
}
function promises(p){
 p.innerHTML=`${heading('For '+(year+1),'Pinky <em>promises</em>')}
 <button id="pinky" aria-label="Add a heart to a promise">${im('left')}${im('right')}${im('gem','sealGem')}</button>
 <div class="vows">${S.promises.map((m,i)=>`<button data-v="${i}" aria-pressed="${vows.has(i)}"><span>${icon('heart')}</span>${safe(m)}</button>`).join('')}</div><p class="hint"></p>`;
 const hands=$('#pinky',p),hint=$('.hint',p);
 function info(){
  hands.classList.toggle('joined',vows.size>0);
  hint.innerHTML=vows.size===4?icon('heart','filled')+'Pinky promises made!':icon('tap')+'Tap each promise to add a heart.';
 }
 function stamp(i){
  unlockNext();
  if(vows.has(i)){cue('beat');jump($('.sealGem'));return}
  vows.add(i);const b=$('[data-v="'+i+'"]');
  b.setAttribute('aria-pressed','true');cue('seal');info();jump($('.sealGem'));confetti(b,11);
  if(vows.size===4)later(()=>{cue('win');confetti(hands,33)},320);
 }
 hands.onclick=()=>stamp(S.promises.findIndex((s,i)=>!vows.has(i))<0?0:S.promises.findIndex((s,i)=>!vows.has(i)));
 $$('[data-v]').forEach((b,i)=>b.onclick=()=>stamp(i));info();
}
function letter(p){
 document.body.classList.toggle('reading',opened);
 if(opened){
  p.innerHTML=`<article class="paper">${im('flower','petal')}<h1>Dear ${to},</h1>
  <p>${safe(S.letter)}</p><div class="signature">${safe(S.closing)}<br><b>${from} ${doodle}</b></div>
  ${S.photos[5]?`<button id="last" class="${post?'shown':''}" aria-label="${post?'Enlarge':'Reveal'} the last photograph" ><span>${print(5)}<em>${safe(S.postscript)}</em></span><b>${icon('heart')}One last photo</b></button>`:''}</article>`;
  if($('#last'))$('#last').onclick=e=>{
   if(post){cue('page');openSheet(safe(S.postscript || 'One last photo'),print(5,'snap'),'zoom');return}
   post=true;cue('page');e.currentTarget.classList.add('shown');confetti(e.currentTarget,18);
   e.currentTarget.setAttribute('aria-label','Enlarge the last photograph');
  };
  return;
 }
 p.innerHTML=`${heading('One last thing',`A letter for <em>${to}</em>`)}
 <button id="envelope" aria-label="Open the heart seal">
 ${im('back')}${im('flap','flap')}<span class="paperSlip">Dear ${to},</span>${im('front','pocket')}${im('seal','wax')}</button>
 <p class="script">With love from ${from} ${doodle}</p>
 <button id="unseal" class="pill small">${icon('mail')}Open my letter</button>`;
 const env=$('#envelope');let busy=false;
 $('#unseal').onclick=env.onclick=()=>{
  if(busy)return;busy=true;cue('seal');env.classList.add('unfold');
  later(()=>cue('page'),290);later(()=>cue('page'),766);
  later(()=>{opened=true;letter(p);unlockNext();window.scrollTo(0,0)},1510);
 };
}


async function keepsake(canvas){
 const c=canvas.getContext('2d');
 const ids=[photo(pick>=0?pick:0),photo(pick>0?0:S.photos[5]?5:1),asset('star'),asset('gem'),asset('glint'),asset('flower')];
 const imgs=await Promise.all(ids.map(src=>new Promise((resolve)=>{const pic=new Image();pic.crossOrigin='anonymous';pic.onload=()=>resolve(pic);pic.onerror=()=>resolve(null);pic.src=src})));
 await Promise.all(['600 65px Fraunces','italic 600 65px Fraunces','800 30px Nunito'].map(s=>document.fonts.load(s).catch(()=>{})));
 canvas.width=1080;canvas.height=1620;c.textAlign='center';c.textBaseline='middle';
 const [hue,accent]=[['#ffdce6','#cc3a67'],['#e8dffe','#8d52b6'],['#ffe4cc','#bd4a2a'],['#d6f7ec','#267b71'],['#dfddfe','#6255ae']][theme];
 const ink='#532b40',bg=c.createLinearGradient(0,0,850,1620);
 bg.addColorStop(0,'#fff3df');bg.addColorStop(.45,hue);bg.addColorStop(1,'#fff5ef');
 c.fillStyle=bg;c.fillRect(0,0,1080,1620);
 function rect(x,y,w,h,r,color,stroke=false){c.beginPath();c.roundRect(x,y,w,h,r);if(stroke){c.strokeStyle=color;c.lineWidth=4;c.stroke()}else{c.fillStyle=color;c.fill()}}
 function txt(s,x,y,size,font='600 %px Fraunces',color=ink,max=912){
  c.fillStyle=color;
  do{c.font=font.replace('%',size--)}while(c.measureText(s).width>max&&size>21);
  c.fillText(s,x,y,max);
 }
 function img(i,x,y,w,rotation=0){
  if(!imgs[i])return;
  c.save();c.translate(x,y);c.rotate(rotation);c.drawImage(imgs[i],-w/2,-w/2,w,w);c.restore()
 }
 function snap(i,x,y,rot){
  c.save();c.translate(x,y);c.rotate(rot);
  c.shadowBlur=45;c.shadowOffsetY=17;c.shadowColor='#6c2a4b38';
  rect(-219,-228,438,478,12,'#fffdfa');c.shadowColor='transparent';img(i,0,-9,404);
  c.globalAlpha=.82;rect(-108,-250,216,57,3,i===0?'#fcb3c6':'#dec6f5');c.restore();
 }
 rect(28,28,1024,1564,61,'#fffcfa',true);
 for(let i=0;i<75;i++){c.fillStyle=i%2?'#fffbeb':'#f3ac9b9d';c.beginPath();c.arc(36+(i*215.8)%990,42+(i*13.5)%1550,i%5+1,0,Math.PI*2);c.fill()}
 const tiny='800 %px Nunito',ital='italic 600 %px Fraunces';
 img(4,236,115,56);img(4,844,115,56);
 txt('O U R   '+year,540,123,34,tiny,accent);
 const names=S.from+' & '+S.to;
 c.font=ital.replace('%',52);
 if(c.measureText(names).width>935){
   txt(S.from,540,205,66,ital,ink,935);
   txt('& '+S.to,540,281,66,ital,ink,935);
 }else txt(names,540,235,96,ital,ink,935);
 snap(0,343,607,-.112);snap(1,732,623,.105);
 img(2,880,871,181,.25);img(3,148,397,126,-.31);img(5,221,875,126);img(4,938,377,84,-.17);
 rect(94,986,892,359,55,'#ffffffaa');rect(94,986,892,359,55,'#fff',true);
 txt(S.days,307,1054,81,ital,accent);
 txt(+S.days===1?'day together':'days together',307,1136,39,tiny,ink,365);
 txt(S.plays,774,1054,81,ital,accent,380);
 txt(+S.plays===1?'time we played':'times we played',774,1118,36,tiny,ink,365);
 txt('our song',774,1156,36,tiny,ink,365);
 rect(537,1037,3,110,1,'#e8ccd7');rect(172,1193,736,3,1,'#e8ccd7');
 txt('OUR SONG',540,1236,29,tiny,accent);
 txt(S.track,540,1294,48,undefined,ink,750);
 img(3,540,1468,64,.02);
}
function finale(p){
 p.innerHTML=`<canvas class="summary" role="img" aria-label="Our ${year}. ${from} and ${to}. ${safe(S.days)} ${+S.days===1?'day':'days'} together. We played ${safe(S.track)} ${safe(S.plays)} ${+S.plays===1?'time':'times'}."></canvas>
 <div class="endActions"><button class="pill small" id="save">${icon('save')}Save card</button>
 <button class="soft" id="reply">${icon('mail')}Write a reply</button></div>`;
 const card=$('.summary');let ready;
 const paint=()=>{ready=keepsake(card).catch(()=>notify('Open this chapter again to load your card.'))};
 paint();p.repaint=paint;
 later(()=>{cue('win');confetti(card,46)},400);
 $('#save').onclick=async()=>{
  unlockNext();
  await ready;cue('pop');
  const url=card.toDataURL('image/png');
  const download=()=>{const a=el('a');a.download='A-Year-Together-'+year+'.png';a.href=url;document.body.append(a);a.click();a.remove()};
  if(/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)){
   openSheet('Save our card',`<img class="saveImg" alt="Your card" src="${url}"><p>Press and hold the picture to save it.</p><button class="soft" id="dl">Download picture</button>`);
   $('#dl').onclick=download;
  }else{download();notify('Your card is ready. Check your downloads.')}
 };
 $('#reply').onclick=()=>{
  unlockNext();
  cue('tap');
  openSheet('Write a reply',`<label for="replyText">Your reply to ${from}</label>
  <textarea id="replyText" placeholder="Write your reply…" rows="4" maxlength="900">${safe(S.reply)}</textarea>
  <button class="pill small" id="share">${icon('mail')}${navigator.share?'Share reply':'Copy reply'}</button>
  <p class="aside" id="feedback">${navigator.share?'Choose an app to send your reply.':`Copy your reply, then paste it into your chat with ${from}.`}</p>`,'reply');
  $('#share').onclick=async()=>{
   const field=$('#replyText'),text=field.value.trim(),feedback=$('#feedback');
   if(!text){field.focus();return}
   if(navigator.share){try{await navigator.share({text});sheet.close();return}catch(e){if(e.name==='AbortError')return}}
   try{await navigator.clipboard.writeText(text);feedback.textContent='Copied. Paste it into your chat with '+S.from+'.';cue('seal')}
   catch{field.focus();field.select();feedback.textContent=document.execCommand('copy')?'Copied. Paste it into your chat with '+S.from+'.':'Select your reply and copy it.'}
  };
 };
}
function stepChapter(step){
 if(step<0){go(page-1);return}
 if(page===lastChapter)return;
 if(page===letterChapter&&!opened){$('#unseal').click();return}
 if(page===4&&!usedChapterActions.has(page)){$('#print-next').click();return}
 $('#next').click();
}
function init(){
 applyTheme(theme);skyArt();
 window.addEventListener('pointermove',e=>{
  if(page||reduced()||e.pointerType!=='mouse')return;
  const hero=$('.hero');
  if(hero){
   hero.style.setProperty('--dx',(e.clientX/innerWidth-.5)*15+'px');
   hero.style.setProperty('--dy',(e.clientY/innerHeight-.5)*12+'px');
  }
 },{passive:true});
 $('#wordmark').insertAdjacentHTML('afterbegin',`<span>${im('gem')}${icon('star')}</span>`);
 $('#theme').innerHTML=icon('palette'); $('#theme').onclick=chooseTheme;
 $('#audio').onclick=()=>{sound.toggle();updateSound()};
 sheet.onclose=()=>{if(page===lastChapter)$('.scene')?.repaint?.()};
 updateSound();go(0,true);
 main.addEventListener('touchstart',e=>{swipeStart=page&&!e.target.closest('input,textarea,button:not(.polaroid)')&&e.touches.length===1?e.touches[0]:null},{passive:true});
 main.addEventListener('touchend',e=>{
  if(!swipeStart||!e.changedTouches[0])return;
  const dx=e.changedTouches[0].clientX-swipeStart.clientX,dy=e.changedTouches[0].clientY-swipeStart.clientY;swipeStart=null;
  if(Math.abs(dx)<65||Math.abs(dy)>Math.abs(dx)*.63)return;
  const step=dx<0?1:-1;
  if(page===4&&film+step>=0&&film+step<5){$('.p4').printPhoto(film+step);return}
  stepChapter(step);
 },{passive:true});
 document.addEventListener('keydown',e=>{
  if(sheet.open||e.target.closest('textarea,input')||e.altKey||e.ctrlKey||e.metaKey||e.repeat||locked)return;
  if(!page&&e.key==='ArrowRight'){unwrap();return}
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();stepChapter(e.key==='ArrowRight'?1:-1)}
 });
}
init();

