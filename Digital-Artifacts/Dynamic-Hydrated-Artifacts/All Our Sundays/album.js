'use strict';
(() => {
const $ = s => document.querySelector(s);
const gift=$('#gift'), book=$('#book'), hinge=$('#hinge'), leaf=$('#leaf');
const left=$('#leftPage'),right=$('#rightPage'),leftBoard=$('.board.left');
const viewer=$('#viewer'), ticket=$('#ticket');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const a=window.ALBUM, clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
const icons={
  heart:'M12 21C8 17 2 14 2 8.5C2 2.5 9 1 12 6C15 1 22 3 22 8.5C22 14 16 18 12 21Z',
  left:'M15 5L8 12L15 19',right:'M9 5L16 12L9 19',
  arrow:'M3 12H21M14 5L21 12L14 19', x:'M5 5L19 19M5 19L19 5',
  book:'M12 6Q7 3 2 4V19Q8 18 12 21Q16 18 22 19V4Q17 3 12 6V21',
  full:'M8 4H4V8M16 4H20V8M4 16V20H8M20 16V20H16',
  exit:'M4 8H8V4M20 8H16V4M4 16H8V20M20 16H16V20',
  sound:'M3 9V15H7L12 19V5L7 9ZM16 8Q20 12 16 16M19 5Q26 12 19 19',
  quiet:'M3 9V15H7L12 19V5L7 9ZM16 9L22 15M22 9L16 15',
  download:'M12 3V15M6 10L12 16L18 10M4 16V21H20V16',
  play:'M7 4L20 12L7 20Z',pause:'M6 5H9V19H6ZM15 5H18V19H15Z',
  replay:'M4 11A8 8 0 1 1 6 18M4 4V11H11'
};
function icon(name) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[name]+'"'+
    (['pause','play'].includes(name)?' fill="currentColor"':'')+'/></svg>';
}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const photos=[], pages=[null];
const push=(kind,data={})=>pages.push({kind,i:pages.length,...data});
push('dedication');
for(const [n,chapter] of a.chapters.entries()){
  const items=chapter.photos.map(([src,caption,alt])=>{
    const item={id:photos.length,src,caption,alt,chapter:{...chapter,n},image:new Image()};
    photos.push(item);return item;
  });
  // The full closing chapter has a pair of prints opposite the pressed flower.
  // On phones, group the earlier prints so the flower still ends the chapter.
  const addPrints=(group,compact=group)=>{
    if(!group.length)return;
    push('photo',{items:group,compact,wideOnly:!compact,chapter:group[0].chapter,first:group[0]===items[0]});
  };
  addPrints(items.slice(0,1));
  addPrints(items.slice(1,3));
  if(n===a.chapters.length-1 && items.length===8) {
    const [dance,lights,flower,...portraits]=items.slice(3);
    addPrints([dance],[dance,lights]);
    addPrints([lights],portraits);
    addPrints([flower]);
    addPrints(portraits,null);
  } else {
    for(const item of items.slice(3))addPrints([item]);
  }
}
// When the last photo is on the left, combine the message and envelope on the right.
const combined=pages.length%2===0;
if(!combined)push('end',{wideOnly:true});
const invitation=pages.length;
push('pocket',{combined});
const last=pages.length;
const rose=new Image();
rose.src='assets/rose.webp';
push('rose',{image:rose});
// Keep photo IDs stable for favourites when the layout changes.
const compactOrder=pages.slice(1).flatMap(page=>page.compact||[]).map(photo=>photo.id);
const photoPosition=id=>single?compactOrder.indexOf(id):id;
const chosen=n=>photos[clamp(n-1,0,photos.length-1)]||photos[0];
const title=a.title.join(' ');
document.title=title+' · For '+a.recipient;
$('h1 span').textContent=a.title[0];
$('h1 em').textContent=a.title[1];
$('#inscription span').textContent='For '+a.recipient;
$('#inscription span:last-child').textContent='From '+a.sender;
$('.loose i').innerHTML=$('#looseB i').innerHTML=icon('heart');
Paper.gild($('#gilding'));
let returnToCover=false;
let invitationOpened=false;
let single=false, w=0, at=0, selected=null, ready=false, busy=false;
const lifted=!reduce.matches;
let playing=false, playTimer, viewIndex=0, pointer=null, turn=null, visited=false, anchor=0;
const cache=new Map();
const frames = singleMode=>pages.slice(1).filter(p=>singleMode?!p.wideOnly:p.i%2===1).map(p=>p.i);
const startOf=p=>!p?0:single?(pages[p].wideOnly?invitation:p):p-(p%2===0?1:0);
const pageNumber=i=>single?frames(true).indexOf(startOf(i))+1:i;
function adjacent(dir){
  const all=[0,...frames(single)];
  return all[clamp(all.indexOf(at)+dir,0,all.length-1)];
}
function art(i,side) {
  if(!i)return null;
  const opened=i===invitation&&invitationOpened;
  const key=i+side+single+opened;
  if(!cache.has(key)){
    if(cache.size>=6)cache.delete(cache.keys().next().value);
    cache.set(key,Paper.pageArt(pages[i],side,single,opened));
  }
  return cache.get(key);
}
function pair(i) {
  // The last turn reveals one continuous picture across the two facing leaves.
  return {l:single?null:art(i,'left'),r:art(single||i===last?i:i+1,'right')};
}
function button(label,cls) {
  const el=document.createElement('button');
  el.className=cls;el.setAttribute('aria-label',label);return el;
}
function seal() {
  const petals=Array.from({length:14},(_,j)=>'<ellipse fill="#fffcec" cx="50" cy="26" rx="5.5" ry="23" transform="rotate('+j*360/14+' 50 50)"/>').join('');
  return '<span class="seal"><svg viewBox="0 0 100 100">'+petals+'<circle fill="#db8c23" cx="50" cy="50" r="15"/><circle fill="#fbbb32" cx="49" cy="48" r="13"/></svg></span>';
}
function mount(el,data) {
  el.classList.remove('risen');
  el.hidden=!data;
  el.replaceChildren();
  el.inert=!at||busy;
  if(!data)return;
  el.append(data.el);
  for(const p of data.prints) {
    const b=button('Enlarge photo '+(photoPosition(p.id)+1)+'. '+p.alt+'. '+p.caption,'print');
    b.dataset.photo=p.id;
    b.style.cssText='left:'+p.x/8+'%;top:'+p.y/10.4+'%;width:'+p.w/8+'%;height:'+p.h/10.4+'%;--turn:'+p.turn+'deg';
    const im=new Image();im.src=p.image.src;im.alt='';im.style.objectPosition='50% '+p.focus*100+'%';
    b.append(im);b.classList.toggle('chosen',selected===p.id);
    b.onclick=()=>openPhoto(p.id);
    el.append(b);
  }
  const kind=data.page.kind;
  if(kind==='dedication') {
    const b=button('For '+a.recipient+'. '+a.dedication+(single?' Turn the page.':''),'read');
    b.onclick=()=>move(1);
    el.append(b);
  }
  if(kind==='pocket') {
    const b=button(invitationOpened?'Turn the page':a.ending+' Open your invitation',data.page.combined?'pocket combined':'pocket');
    b.innerHTML='<span class="slip"><img alt=""></span><span class="front"></span><span class="flap"></span>'+seal();
    b.querySelector('img').src=kept().image.src;
    b.classList.toggle('unsealed',invitationOpened);
    b.onclick=()=>invitationOpened?move(1):reveal(b);
    el.append(b);
  }
}
function rise(){
  [left,right].forEach(el=>el.classList.toggle('risen',!!at&&lifted&&!busy));
}
function measure(){
  const h=innerHeight,x=innerWidth,land=h<=535&&x>h;
  const was=single;
  single=x/h<1.08;
  if(was!==single&&at)at=startOf(anchor||at);
  document.body.classList.toggle('single',single);
  const openSpace=land?h-88:single?h-(x>550?256:222):h-178;
  const maxPage=single?x*.9:x*.414;
  const closedW=Math.min(x*(single?.783:.414),(h-(land?98:136))*.702,h*(single?.53:.538),640);
  const openW=Math.min(maxPage,Math.max(152,openSpace*.748),720);
  return {closedW,openW,land,h};
}
let dims;
function position(openness) {
  const {closedW,openW,land,h}=dims;
  w=closedW+(openW-closedW)*openness;
  const angle=lifted?(single?11:16):1.5;
  const tilt=(single?8:12)+(angle-(single?8:12))*openness;
  const z=(single?-4.7:-5.4)*(1-openness);
  const x=single?-50:-50+50*openness;
  const shift=(land?28:single?Math.min(h*.033,34):Math.min(h*.047,54))*(1-openness)
    +(land?28:single?16:9)*openness;
  book.style.setProperty('--w',w+'px');
  $('#stage').style.setProperty('--distance',w*5.3+'px');
  book.style.transform='translate('+x+'%,calc(-50% - '+shift+'px)) rotateX('+tilt+'deg) rotateZ('+z+'deg)';
  book.style.transformOrigin=(single?50:50-50*openness)+'% 50%';
  hinge.style.transform='translateZ(2px) rotateY('+(-180*openness)+'deg)';
}
function fitCover(){
  const names=$('#inscription');
  names.classList.remove("stacked"); names.style.fontSize="";
  const total=[...names.children].reduce((acc,el)=>acc+el.offsetWidth,0)+w*.065;
  if(total>w*.76){
    names.classList.add("stacked");
    const longest=Math.max(...[...names.children].map(el=>el.scrollWidth));
    if(longest>w*.72)names.style.fontSize=(.033*w*.72/longest)+"em";
  }
  for(const row of document.querySelectorAll('h1>*')){
    row.style.fontSize='';
    const measured=parseFloat(getComputedStyle(row).fontSize);
    if(row.scrollWidth>row.offsetWidth)row.style.fontSize=(measured*.97*row.offsetWidth/row.scrollWidth)+'px';
  }
}
function mountSpread(n) {
  const data=pair(n||1);
  mount(left,n?data.l:null);mount(right,data.r);
  leftBoard.hidden=single||!n;
  hinge.hidden=!!n;
  if(!n)$('#inside').replaceChildren(art(1,'left').el);
  position(n?1:0);
  if(!n)fitCover();
  requestAnimationFrame(()=>requestAnimationFrame(rise));
}
function hud(){
  gift.dataset.state=at?'open':'closed';
  $('.invitation').hidden=!!at;
  $('#play').hidden=!at||at>=startOf(invitation);
  $('#replay').hidden=at!==last;
  document.body.classList.toggle('opened',!!at);
  if(!at)return;
  const end=single||at===last?at:at+1;
  const page=pages[end];
  const name=page.chapter?.name||({pocket:'Your invitation',rose:'A rose for you',dedication:'Dedication'})[page.kind];
  const count=(end===at?pageNumber(at):at+'–'+end)+' / '+pageNumber(last);
  $('#cue').textContent=!visited&&at===1?
    (single?'Swipe left to turn the page':'Drag a page to turn  ·  Tap a photo to enlarge'):single&&at===2?'Tap a photo to enlarge':'';
  $('#status').textContent=name+'. Page '+count;
}
function schedule(delayFactor=1){
  clearTimeout(playTimer);
  if(!playing||busy||document.hidden)return;
  if(!at||at>=startOf(invitation))return play(false);
  const delay=Math.max(2,a.playSeconds||6)*1000;
  playTimer=setTimeout(()=>move(1,true),delay*delayFactor);
}
function play(value){
  playing=value;
  $('#play i').innerHTML=icon(value?'pause':'play');
  $('#play span').textContent=value?'Pause':'Play';
  $('#play').setAttribute('aria-pressed',playing);
  schedule(.5);
}
function complete(n,target=n){
  turn=null; busy=false;at=n;anchor=target;
  book.classList.remove('folding');
  leaf.hidden=true;
  mountSpread(n);
  hud();schedule();
  if(!n)$('#open').focus({preventScroll:true});
  if(n===last)$('#replay').focus({preventScroll:true});
  if(n===1&&returnToCover){returnToCover=false;cover(false);}
}
const ease=p=>p*p*(3-2*p);
function animate(ms,render,done) {
  if(reduce.matches){render(1);done();return;}
  const start=performance.now();
  function draw(now) {
    const p=clamp((now-start)/ms);
    render(ease(p));
    if(p<1)requestAnimationFrame(draw);else done();
  }
  requestAnimationFrame(draw);
}
function cover(open) {
  if(!ready||busy)return;
  if(!open&&at>1){returnToCover=true;go(1);return;}
  play(false);busy=true;
  sound.effect('open');
  hinge.hidden=false;
  if(open){
    $('.invitation').hidden=true;document.body.classList.add('opened');
  }else{
    invitationOpened=false;
    $('#play').hidden=true;
    document.body.classList.remove('opened');visited=false;
  }
  mount(left,null);leftBoard.hidden=true;
  $('#inside').replaceChildren(art(1,'left').el);
  mount(right,pair(1).r);
  animate(1160,p=>position(open?p:1-p),()=>{
    sound.effect('land');complete(open?1:0);
  });
}
// Integrate the tangent of the sheet along its width. Each small strip has
// the same arc length. Project the height at its own depth, and show the
// opposite face at the curl. No WebGL context is required.
const c=leaf.getContext('2d');
function curl(t) {
  const p=turn.dir>0?t:1-t;
  c.clearRect(0,0,1920,1728);
  if(p>=1&&single)return;
  const wave=Math.sin(Math.PI*p),steps=Math.round(clamp(w*.76,160,420));
  const origin=960,mid=864;
  const outer=Math.cos(p*Math.PI)*800;
  const shadowWidth=Math.abs(outer)+140;
  const shadow=c.createLinearGradient(origin,0,origin+Math.sign(outer||1)*shadowWidth,0);
  shadow.addColorStop(0,'rgba(50,25,6,'+wave*.31+')');
  shadow.addColorStop(.77,'rgba(60,33,13,'+wave*.16+')');
  shadow.addColorStop(1,'rgba(60,33,13,0)');
  c.fillStyle=shadow;c.fillRect(outer>0?960:160,344,800,1040);
  let x=0,z=0,px=origin;
  c.imageSmoothingQuality='low';
  for(let j=0;j<steps;j++){
    const u=(j+.5)/steps;
    const theta=p*Math.PI+wave*(.5-u)*1.48;
    x+=800/steps*Math.cos(theta);z+=800/steps*Math.sin(theta);
    const projection=1/(1-z/3920);
    const nx=origin+x*projection;
    const width=Math.abs(Math.round(nx)-Math.round(px));
    const sy=mid-z*.218-520*projection;
    const sx=Math.round(Math.min(px,nx)),sh=1040*projection;
    const back=nx<px;
    const tex=back?turn.back:turn.front;
    if(tex)c.drawImage(tex,800*(back?steps-j-1:j)/steps,0,800/steps,1040,sx,sy,width,sh);
    else {c.fillStyle='#f7edda';c.fillRect(sx,sy,width,sh);}
    const lambert=(back?-.29:.14)*Math.sin(theta)*wave-.23*wave*Math.pow(Math.sin(theta),8);
    c.fillStyle=lambert>0?'rgba(255,248,215,'+lambert+')':'rgba(49,29,14,'+(-lambert)+')';
    c.fillRect(sx,sy,width,sh);
    px=nx;
  }
}
function prepare(target,dir){
  const low=pair(dir>0?at:target),high=pair(dir>0?target:at);
  turn={target,dir,front:Paper.flat(low.r,kept().image),back:single?null:Paper.flat(high.l),progress:0};
  mount(left,low.l);mount(right,high.r);
  leaf.hidden=false;
  curl(0);
}
function settle(commit=true, destination=turn.target){
  const from=turn.progress, result=commit?turn.target:at;
  const end=commit?1:0;
  sound.effect(commit?'turn':'back');
  animate(Math.max(200,695*Math.abs(end-from)),t=>curl(from+(end-from)*t),()=>{
    if(commit){visited=true;sound.effect('land');}
    complete(result,commit?destination:anchor);
  });
}
function go(destination,automatic=false){
  if(busy||!ready||document.querySelector('dialog[open]'))return;
  if(!automatic)play(false);
  const n=startOf(destination);
  if(n===at)return;
  if(!n||!at)return cover(!!n);
  busy=true;book.classList.add('folding');
  rise();
  const begin=()=>{
    if(reduce.matches){sound.effect('back');complete(n,destination);return;}
    prepare(n,Math.sign(n-at));settle(true,destination);
  };
  if(lifted&&!reduce.matches&&book.querySelector('.print'))setTimeout(begin,162);
  else begin();
}
function move(dir,auto=false){if(!at&&dir<0)return;go(adjacent(dir),auto);}
// Back dismisses a raised print or invitation before
// leaving the album. Do not add a browser history entry for every page turn.
function show(d){
  d.showModal();
  // Do not consume the Store or editor's Back action in an embedded preview.
  if (window.frameElement?.dataset.source !== 'recipient') return;
  try{history.pushState({albumOverlay:d.id},'');}catch{}
}
window.addEventListener('popstate',()=>{
  const d=document.querySelector('dialog[open]');
  if(d)d.close();
  if(history.state?.albumOverlay)history.replaceState(null,'');
});
function kept(){return selected===null?chosen(a.invite.photo):photos[selected];}
function showPhoto(i) {
  viewIndex=clamp(i,0,photos.length-1);
  const p=photos[viewIndex];
  const position=photoPosition(viewIndex);
  const img=$('#largePhoto');
  img.src=p.image.src;img.alt=p.alt;
  $('#caption').textContent=p.caption;
  $('#date').textContent=p.chapter.date||p.chapter.name;
  $('#before').disabled=position===0;
  $('#after').disabled=position===photos.length-1;
  $('#photoCount').textContent=(position+1)+' / '+photos.length;
  const fav=selected===viewIndex;
  $('#pick').setAttribute('aria-pressed',fav);
  $('#pick').title=fav?'Remove favourite':'Use this photo on the invitation';
  $('#pickStatus').textContent=fav?'Saved for your invitation.':'';
}
function openPhoto(i){
  if(busy)return;
  play(false);sound.effect('lift');showPhoto(i);show(viewer);
}
function stepPhoto(dir){
  const position=photoPosition(viewIndex)+dir;
  if(position<0||position>=photos.length)return;
  sound.effect('lift');showPhoto(single?compactOrder[position]:position);
  if(!reduce.matches)$('figure').animate([{transform:'translateX('+dir*32+'px) rotate(1deg)'},{}],{duration:270,easing:'ease-out'});
}
$('#pick').onclick=()=>{
  selected=selected===viewIndex?null:viewIndex;
  sound.effect(selected===null?'tap':'keep');showPhoto(viewIndex);
  document.querySelectorAll('.print').forEach(b=>b.classList.toggle('chosen',Number(b.dataset.photo)===selected));
  const preview=$('.pocket .slip img');
  if(preview)preview.src=kept().image.src;
};
function reveal(b) {
  if(busy)return;
  play(false);busy=true;
  sound.effect('lift');
  b.classList.add('unsealed');
  const inv=a.invite,card=$('#card'), save=$('#save');
  card.setAttribute('aria-label',[a.ending,inv.title,inv.when,inv.where,inv.note,'For '+a.recipient+' from '+a.sender].filter(Boolean).join('. '));
  Paper.ticket(card,kept().image);
  $('#saveStatus').textContent='';
  try {save.href=card.toDataURL('image/png');save.hidden=false;}
  catch{save.hidden=true;$('#saveStatus').textContent='Your invitation could not be saved. Please reopen the album and try again.';}
  setTimeout(()=>{
    invitationOpened=true;
    b.setAttribute('aria-label','Turn the page');
    right.firstElementChild.replaceWith(art(invitation,'right').el);
    ticket.returnValue='';
    busy=false;sound.effect('seal');show(ticket);
  },reduce.matches?0:760);
}
function finishInvitation(){
  ticket.close('continue');
  move(1);
}
$('#save').onclick=()=>sound.effect('keep');
$('#continue').onclick=finishInvitation;
$('#before').onclick=()=>stepPhoto(-1);
$('#after').onclick=()=>stepPhoto(1);
for(const d of document.querySelectorAll('dialog')){
  d.querySelector('.close').onclick=()=>d.close();
  d.addEventListener('click',e=>{
    if(e.target!==d)return;
    if(d===ticket)finishInvitation();
    else d.close();
  });
  d.addEventListener('close',()=>{
    if(d.returnValue!=='continue')sound.effect('back');
    if(history.state?.albumOverlay===d.id)history.back();
  });
}
$('#open').onclick=()=>cover(true);
hinge.onclick=()=>cover(true);
$('#replay').onclick=()=>cover(false);
$('#play').onclick=()=>{
  if(busy)return;
  sound.effect('tap');play(!playing);
};
function soundState(){
  $('#sound').setAttribute('aria-pressed',sound.enabled);
  $('#sound').title=sound.enabled?'Mute sound':'Turn on sound';
  $('#sound i').innerHTML=icon(sound.enabled?'sound':'quiet');
}
soundState();
$('#sound').onclick=()=>{sound.toggle();soundState();};
$('#full').hidden=!document.fullscreenEnabled;
$('#full').onclick=async()=>{
  try {
    if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();
  }catch{$('#full').hidden=true;}
};
document.addEventListener('fullscreenchange',()=>{
  $('#full i').innerHTML=icon(document.fullscreenElement?'exit':'full');
  $('#full').setAttribute('aria-label',document.fullscreenElement?'Exit full screen':'Full screen');
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)play(false);});
window.addEventListener('keydown',e=>{
  const d=document.querySelector('dialog[open]');
  if(e.altKey||e.ctrlKey||e.metaKey||!ready||busy)return;
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    const dir=e.key==='ArrowRight'?1:-1;
    if(d===viewer)stepPhoto(dir);
    else if(d===ticket&&dir===1)finishInvitation();
    else if(!d)move(dir);
    else return;
    e.preventDefault();
  }else if(!d&&e.key==='Escape'&&at)cover(false);
  else if(!d&&e.key==='Enter'&&document.activeElement===document.body&&!at)cover(true);
});
let suppress=false;
book.addEventListener('click',e=>{
  if(suppress||busy){e.preventDefault();e.stopImmediatePropagation();return;}
  if(!at||e.target.closest('button'))return;
  const el=e.target.closest('.page');
  const action=el?.querySelector('.pocket,.read');
  if(action)action.click();
  else if(el)move(el===left?-1:1);
},true);
function dragStart(e){
  if(!ready||busy||!e.isPrimary||e.button!==0||!at)return;
  pointer={x:e.clientX,y:e.clientY,t:e.timeStamp,id:e.pointerId,dx:0,dir:0};
  suppress=false;
}
function dragMove(e){
  if(!pointer||pointer.id!==e.pointerId)return;
  const dx=e.clientX-pointer.x, dy=e.clientY-pointer.y;
  if(!pointer.dir) {
    if(Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)){pointer=null;return;}
    if(Math.abs(dx)<9)return;
    pointer.dir=dx<0?1:-1;
    pointer.dest=adjacent(pointer.dir);
    suppress=true;book.setPointerCapture(e.pointerId);play(false);
    if(pointer.dest&&pointer.dest!==at&&!reduce.matches){
      busy=true;sound.effect('drag');prepare(pointer.dest,pointer.dir);
    }
  }
  pointer.dx=dx;
  if(turn){
    turn.progress=clamp(-dx*pointer.dir/(w*(single?1.08:1.54)),0,.995);
    curl(turn.progress);
  }
}
// A touch starts with implicit capture on the print or sheet. A handoff
// to the binding also fires lostpointercapture on the original element.
// Only a loss from the binding itself should cancel the turn.
function dragEnd(e,cancel=false){
  if(!pointer||pointer.id!==e.pointerId)return;
  const p=pointer;pointer=null;
  if(!p.dir)return;
  const travelled=-p.dir*p.dx;
  const commit=!cancel&&(travelled>w*.26||(travelled>42&&e.timeStamp-p.t<340));
  if(turn)settle(commit);
  else if(commit)go(p.dest);
  setTimeout(()=>suppress=false,0);
}
book.addEventListener('pointerdown',dragStart);
book.addEventListener('pointermove',dragMove);
book.addEventListener('pointerup',e=>dragEnd(e));
book.addEventListener('pointercancel',e=>dragEnd(e,true));
book.addEventListener('lostpointercapture',e=>{if(e.target===book)dragEnd(e,true);});
let startX;
$('figure').onpointerdown=e=>{startX=e.clientX;e.currentTarget.setPointerCapture(e.pointerId);};
$('figure').onpointerup=e=>{if(Math.abs(e.clientX-startX)>39)stepPhoto(e.clientX<startX?1:-1);};
let resizing;
window.addEventListener('resize',()=>{
  clearTimeout(resizing);
  function update(){
    if(!ready)return;
    if(busy){resizing=setTimeout(update,150);return;}
    dims=measure();mountSpread(at);hud();
    if(viewer.open)showPhoto(viewIndex);
  }
  resizing=setTimeout(update,80);
});
function loadPhoto(p) {
  return new Promise(resolve=>{
    const img=p.image;
    // Authorised media comes from the API origin. A CORS-clean image keeps
    // the recipient's favourite printable on the downloadable invitation.
    img.crossOrigin='anonymous';
    img.onload=()=>resolve();
    img.onerror=()=>{
      img.onerror=null;
      const tile=document.createElement('canvas');tile.width=tile.height=480;
      const g=tile.getContext('2d');g.fillStyle='#1c453a';g.fillRect(0,0,480,480);
      g.translate(240,240);g.fillStyle='#fff3cd';
      for(let j=0;j<14;j++){g.rotate(Math.PI/7);g.beginPath();g.ellipse(0,-70,12,50,0,0,Math.PI*2);g.fill();}
      g.fillStyle='#e9a535';g.beginPath();g.arc(0,0,29,0,Math.PI*2);g.fill();
      p.alt='Daisy bookmark in place of an unavailable photograph';img.src=tile.toDataURL();
    };
    img.src=p.src;
  });
}
async function init(){
  $('#open').disabled=true;$('#open').setAttribute('aria-busy','true');
  const media=photos.map(loadPhoto);
  media.push(rose.decode().catch(()=>{}));
  const fonts=['500 48px SerifBook','italic 500 48px SerifBook','500 48px Pen','650 23px DM'];
  const initial=[chosen(a.coverPhoto),...a.loosePrints.map(chosen)];
  await Promise.allSettled([...initial.map(p=>media[p.id]),...fonts.map(f=>document.fonts.load(f))]);
  $('#portrait img').src=initial[0].image.src;
  $('#looseA img').src=initial[1].image.src;$('#looseB img').src=initial[2].image.src;
  $('#looseA').hidden=photos.length<2;$('#looseB').hidden=photos.length<3;
  dims=measure();position(0);fitCover();book.classList.add('ready');
  await Promise.all(media);
  ready=true;mountSpread(0);hud();
  $('#open').disabled=false;$('#open').removeAttribute('aria-busy');
}
init();
})();
