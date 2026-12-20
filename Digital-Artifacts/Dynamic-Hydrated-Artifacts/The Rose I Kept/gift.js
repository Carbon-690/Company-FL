'use strict';
const STORY = window.frameElement?.storyData || window.storySample;
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const symbols = { rose:'assets/rose.webp',sprig:'assets/sprig.webp',corner:'assets/corner.webp',seal:'assets/seal.webp' };
const icon = (id,cls='ico') => '<svg class="'+cls+'" aria-hidden="true"><use href="#'+id+'"/></svg>';
$$('[data-art]').forEach(img => { img.src=symbols[img.dataset.art] });
$$('[data-field]').forEach(el => { el.textContent=STORY[el.dataset.field] });
$('#bookmark').classList.toggle('long',STORY.date.length>14 || STORY.to.length+STORY.from.length>24 || STORY.inscription.length>35);
if(!STORY.date) $$('.gilded,.letterdate,.markDate').forEach(el=>el.hidden=true);
const seed = start => () => (start = Math.imul(start,1664525) + 1013904223 >>> 0) / 4294967296;
const grain = document.createElement('canvas');
function paperTexture() {
  const rng=seed(196), n=244;
  grain.width=grain.height=n;
  const c=grain.getContext('2d'), data=c.createImageData(n,n);
  for(let i=0;i<n*n;i++){
    const j=4*i, k=rng();
    data.data[j]=127; data.data[j+1]=71; data.data[j+2]=46;
    data.data[j+3]=k*k*35;
  }
  c.putImageData(data,0,0);
  c.strokeStyle='rgba(97,53,17,.09)';
  for(let j=0;j<290;j++){
    const x=rng()*n, y=rng()*n;
    c.beginPath();c.moveTo(x,y);c.lineTo(x+rng()*6-3,y+rng()*6-3);c.stroke();
  }
  document.documentElement.style.setProperty('--grain','url('+grain.toDataURL()+')');
}
paperTexture();

let part=0;
function petalSvg(index, light=false) {
  const id='p'+part++, base=light?'#f4a097': ['#a81038','#ca2445','#a21835','#cb2d4d','#bf182f'][index%5],
    edge=light?'#ffd6bf':'#ff9090', tip=light?'#e97579':'#81132b';
  const silhouette=[
    'M51 119C46 106 6 83 3 42C2 26 9 10 21 7Q33 2 45 10Q50 13 58 8C88 -11 108 27 94 59Q86 82 51 119Z',
    'M48 118C32 97 -4 65 5 28Q16 -2 41 7Q48 12 57 8C88 -6 105 29 93 57C83 81 57 95 48 118Z',
    'M50 118C39 103 2 74 3 42Q3 3 26 4C39 4 41 8 50 9C67 3 78 -1 91 16Q107 42 82 73Q64 96 50 118Z'
  ][index%3];
  let veins='';
  const rand=seed(37+index);
  for(let i=0;i<13;i++) {
    const x=12+rand()*76;
    veins+='<path d="M50 117 Q'+(x*.68+16)+' '+(34+rand()*40)+' '+x+' '+(13+rand()*23)+'" stroke="#ffdbbb" fill="none" opacity=".15" stroke-width=".7"/>';
  }
  return '<svg aria-hidden="true" viewBox="0 0 100 120"><defs><radialGradient id="'+id+'" cx=".48" cy="1" r="1"><stop stop-color="#f9b058"/><stop offset=".19" stop-color="'+tip+'"/><stop offset=".72" stop-color="'+base+'"/><stop offset="1" stop-color="'+edge+'"/></radialGradient></defs><path d="'+silhouette+'" fill="url(#'+id+')" stroke="'+base+'" stroke-width=".9"/>'+veins+
  '<path d="M9 54Q-1 7 33 8Q4 21 9 54M56 103Q94 53 93 25Q105 57 56 103" fill="#ffdbcb" opacity=".35"/></svg>';
}
function scatter() {
  const host=$('#scatter'), rng=seed(56), phone=innerWidth<720, frag=document.createDocumentFragment();
  const where=phone?[[7,32,4.4,51],[92,27,5,133],[10,70,6,-50],[90,67,3,26],[27,91,3.3,143],[66,13,2.8,30]]:
  [[8,54,2.1,41],[23,34,1.4,126],[30,71,2.1,57],[14,83,3.1,-49],[34,90,1.1,-114],[84,27,2.6,-45],[90,43,1.45,100],[73,66,1.55,155],[68,88,1.5,128],[63,9,1.1,73],[19,62,1.1,-132]];
  where.forEach(([x,y,w,rot],i)=>{
    if(innerHeight<565&&innerWidth>innerHeight&&x>50&&y>29&&y<78)return;
    const node=document.createElement('span');
    node.className='loose';node.innerHTML=petalSvg(i,i%3===0||i%4===1);
    node.style.cssText='width:min('+w+'vw,40px);left:'+x+'%;top:'+y+'%;transform:translate(-50%,-50%) rotate('+rot+'deg) scaleY(.65) skewX(12deg);opacity:'+(i%2?.72:.81);
    frag.append(node);
  });
  for(let i=0;i<(phone?75:175);i++){
    let x=rng()*100, y=rng()*100;
    if(y<90&&x>(phone?13:34)&&x<(phone?87:66))continue;
    if(y>18&&y<36&&x>20&&x<82)continue;
    const star=i%9===0, size=star?7+rng()*12:rng()*3.3+.7;
    const el=document.createElement('i');el.className=star?'spark':'fleck';
    el.style.cssText='width:'+size+'px;height:'+size*(star?1.32:1)+'px;left:'+x+'%;top:'+y+'%;opacity:'+(rng()*.7+.25)+';animation-delay:-'+rng()*4+'s';
    frag.append(el);
  }
  host.replaceChildren(frag);
}
scatter();
matchMedia('(max-width:719px)').addEventListener('change',scatter);
matchMedia('(orientation:landscape)').addEventListener('change',scatter);
function confetti(origin,count=28) {
  if(motion.matches)return;
  const rect=origin.getBoundingClientRect(),x=rect.x+rect.width/2,y=rect.y+rect.height/2;
  for(let i=0;i<count;i++){
    const el=document.createElement('i'),small=i%3!==0;
    el.className=small?'spark':'loose';
    if(!small)el.innerHTML=petalSvg(i,i%2);
    const dx=(Math.random()-.5)*Math.min(1150,innerWidth*1.7),dy=-(80+Math.random()*innerHeight*.59),size=(small?5:12)+Math.random()*(small?9:21);
    el.style.cssText='left:'+x+'px;top:'+y+'px;width:'+size+'px;height:'+size+'px;animation:none';
    $('#effects').append(el);
    const anim=el.animate([{transform:'scale(.1)',opacity:0},{transform:'translate('+dx*.35+'px,'+dy*.7+'px) rotate(68deg)',opacity:.95,offset:.22},
      {transform:'translate('+dx*.6+'px,'+dy+'px) rotate(150deg) rotateX(20deg)',offset:.42,opacity:1},
      {transform:'translate('+dx+'px,'+(innerHeight-y+80)+'px) rotate(560deg) rotateX(320deg)',opacity:0}],
      {duration:1550+Math.random()*2200,delay:Math.random()*280,easing:'cubic-bezier(.12,.5,.42,.97)',fill:'both'});
    anim.onfinish=()=>el.remove();
  }
}
async function makeBookmark() {
  const canvas=document.createElement('canvas');
  canvas.width=900;canvas.height=1980;
  const c=canvas.getContext('2d'),rose=$('#roseSlot img');
  await Promise.all([rose.decode(),document.fonts.load('500 84px Oldstyle'),document.fonts.load('500 italic 84px Oldstyle'),document.fonts.load('500 80px Hand'),document.fonts.ready]);
  c.fillStyle='#fff9e9';c.fillRect(0,0,900,1980);
  c.globalAlpha=.48;c.fillStyle=c.createPattern(grain,'repeat');c.fillRect(0,0,900,1980);c.globalAlpha=1;
  c.strokeStyle='#bc9055';c.lineWidth=4;c.strokeRect(40,40,820,1900);c.lineWidth=2;c.strokeRect(55,55,790,1870);
  c.beginPath();c.arc(450,145,39,0,Math.PI*2);c.fillStyle='#a73341';c.fill();
  c.lineWidth=9;c.strokeStyle='#d6a25b';c.stroke();
  c.textAlign='center';c.textBaseline='middle';
  function fit(str,y,size,family,ink,width=730){
    c.fillStyle=ink;
    do {c.font='500 '+size+'px '+family;size-=2} while(c.measureText(str).width>width&&size>=14);
    c.fillText(str,450,y,width);
  }
  const date=STORY.date.toUpperCase();
  fit(date,302,48,'DM','#946229');
  c.save();c.translate(450,832);c.rotate(-.374);c.shadowColor='#62321c39';c.shadowOffsetY=4;c.shadowBlur=8;c.drawImage(rose,-409,-409,818,818);c.restore();
  fit(STORY.from+' & '+STORY.to,1428,112,'Oldstyle','#771932');
  const rng=seed(48);
  for(let i=0;i<90;i++){
    const x=84+rng()*732,y=375+rng()*870;
    if(Math.abs(x-450)<180)continue;
    c.fillStyle='#d2a05e';c.beginPath();c.arc(x,y,rng()*4+.5,0,Math.PI*2);c.fill();
  }
  c.fillStyle='#a63747';c.save();c.translate(431,1535);
  c.fill(new Path2D('M20 34C14 28 1 21 1 10C1 .5 13 -3 20 7C27 -3 39 .5 39 10C39 21 26 28 20 34Z'));c.restore();
  let lines=[''];
  c.font='500 73px Hand';
  for(const w of STORY.inscription.split(/\s+/)){
    const joined=(lines.at(-1)+' '+w).trim();
    if(c.measureText(joined).width>690&&lines.at(-1))lines.push(w);else lines[lines.length-1]=joined;
  }
  lines.forEach((s,i)=>fit(s,1710+(i-(lines.length-1)/2)*79,73,'Hand','#84243b',700));
  const a=document.createElement('a');a.href=canvas.toDataURL('image/png');a.download='Our-bookmark.png';document.body.append(a);a.click();a.remove();
}

'use strict';
// A slow 6/8 figure, with quiet felt-piano harmonics and a short room echo.
// Separate buses let the letter go quiet while paper sounds stay clear.
const music=(()=>{
 const ctxType=window.AudioContext||window.webkitAudioContext;
 const songs=[
  [48,55,64,67,72,76],[47,55,62,67,71,74],[45,52,60,67,69,72],[43,52,59,64,67,71],
  [41,48,57,60,65,69],[40,48,55,60,64,67],[38,45,53,60,65,69],[43,50,59,62,67,71],
  [48,55,64,67,72,76],[47,55,62,67,71,74],[45,52,60,64,69,72],[43,52,59,64,67,71],
  [41,48,57,60,65,69],[38,45,53,60,65,69],[43,50,59,62,67,71],[43,50,60,62,67,72]
 ];
 const melody=[[76,79],[74],[72,71],[67],[69,72],[67,64],[65,69],[67],
  [76,79],[83,79],[81,76],[74,71],[72],[69,65],[67,71],[72]];
 let ac,master,bed,echo,white,next=0,tick=0,enabled=true,quiet=false,started=false;
 const recordings={turn:new Audio('assets/turn.mp3'),slip:new Audio('assets/slip.mp3')};
 const samples=new Map();
 function note(n,time,v,target){
   if(!samples.has(n)){
     const hz=440*2**((n-69)/12),length=3,rate=22050;
     const buffer=ac.createBuffer(1,rate*length,rate),wave=buffer.getChannelData(0);
     for(let i=0;i<wave.length;i++){
       const t=i/rate,p=2*Math.PI*t*hz;
       wave[i]=(1-Math.exp(-t*155))*Math.exp(-(1.5+hz*.0016)*t)*
         (.68*Math.sin(p)+.27*Math.sin(1.0016*p)+Math.exp(-t*2)*(.24*Math.sin(2.001*p)+.083*Math.sin(3.002*p)+.05*Math.sin(4.003*p)));
     }
     samples.set(n,buffer);
   }
   const voice=ac.createBufferSource(), level=ac.createGain();voice.buffer=samples.get(n);level.gain.value=v;
   voice.connect(level).connect(target);voice.start(time);
 }
 function play(){
   if(!ac||ac.state!=='running'||!enabled||document.hidden)return;
   if(next<ac.currentTime-.08)next=ac.currentTime;
   while(next<ac.currentTime+.2){
     const bar=Math.floor(tick/6)%songs.length,b=tick%6, chord=songs[bar];
     if(b!==5||bar%2===0)note(chord[[0,1,2,4,3,2][b]],next,b===0?.087:.038,bed);
     if(b===0||b===4&&melody[bar][1])note(melody[bar][b?1:0],next+.025,b?.055:.073,bed);
     tick++;next+=b%3===2?.43:.39;
   }
 }
 function start(){
   if(!enabled||!ctxType||document.hidden)return;
   if(!ac){
     try{
       ac=new ctxType();master=ac.createGain();master.gain.value=.9;master.connect(ac.destination);
       bed=ac.createGain();bed.gain.value=quiet?.2:.62;bed.connect(master);
       const room=ac.createDelay();room.delayTime.value=.288;echo=ac.createGain();echo.gain.value=.21;
       bed.connect(room).connect(echo);echo.connect(room);echo.connect(master);
       white=ac.createBuffer(1,ac.sampleRate/2,ac.sampleRate);
       const wave=white.getChannelData(0);
       for(let i=0;i<wave.length;i++)wave[i]=Math.random()*2-1;
       setInterval(play,120);next=ac.currentTime+.36;
     }catch{ac=null;return}
   }
   started=true;
   if(ac.state!=='running')ac.resume().then(play).catch(()=>{});else play();
 }
 function hush(){
   if(ac){master.gain.setValueAtTime(0,ac.currentTime);ac.suspend().catch(()=>{})}
   Object.values(recordings).forEach(audio=>audio.pause());
 }
 function rustle(length,volume,hz,t){
   const n=ac.createBufferSource(),f=ac.createBiquadFilter(),level=ac.createGain();
   n.buffer=white;f.type='bandpass';f.frequency.setValueAtTime(hz,t);f.frequency.exponentialRampToValueAtTime(hz*.42,t+length);
   level.gain.setValueAtTime(.0001,t);level.gain.linearRampToValueAtTime(volume,t+length*.15);level.gain.exponentialRampToValueAtTime(.0001,t+length);
   n.connect(f).connect(level).connect(master);n.start(t);n.stop(t+length);
 }
 function sound(id,i=0){
   if(document.hidden||!enabled)return;
   start();
   if(recordings[id]){
     const player=recordings[id];
     player.currentTime=0;player.volume=id==='turn'?.79:.93;player.playbackRate=id==='turn'?1.14:1;
     player.play().catch(()=>{});
   }
   if(!ac)return;
   const t=ac.currentTime;
   if(id==='break'||id==='press'){
     const o=ac.createOscillator(),g=ac.createGain();o.type='triangle';
     o.frequency.setValueAtTime(id==='break'?450:173,t);o.frequency.exponentialRampToValueAtTime(68,t+.065);
     g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.22,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+.14);
     o.connect(g).connect(master);o.start(t);o.stop(t+.15);
     rustle(.092,.14,3400,t);rustle(.12,.08,1800,t+.024);
   }
   if(id==='petal'){rustle(.24,.048,2600,t);note([72,76,79,81,84][i%5],t+.045,.118,master)}
   if(id==='bloom') [60,67,72,76,79,84].forEach((k,j)=>note(k,t+.108*j,.10,master));
   if(id==='tap')note(72,t,.061,master);
 }
 function resume(){
   if(!enabled||!started)return;
   if(ac)master.gain.setValueAtTime(.9,ac.currentTime);
   start();
 }
 function toggle(){
   enabled=!enabled;
   const label=enabled?'Mute sound':'Turn on sound',button=$('#audio');
   button.setAttribute('aria-pressed',String(enabled));button.setAttribute('aria-label',label);button.title=label;
   button.innerHTML=icon(enabled?'music':'muted');
   if(enabled){resume();sound('tap')}else hush();
 }
 document.addEventListener('visibilitychange',()=>document.hidden?hush():resume());
 window.addEventListener('pagehide',hush);window.addEventListener('pageshow',resume);
 $('#audio').onclick=toggle;
 return {sound,start,toggle,soft(value){quiet=value;if(ac)bed.gain.setTargetAtTime(quiet?.2:.62,ac.currentTime,.33)}};
})();

'use strict';
const {sound}=music;
const screens=$$('main > section');
$('#unfoldPaper').classList.toggle('longName',STORY.to.length>15);
$('.bottom .miniInk').textContent=STORY.letter.trim().split(/\n+/).at(-1);
const titles=['Invitation','Pressed rose','Memories','Petals','Letter','Bookmark'];
let page=0,furthest=0,busy=false,photo=0,unfolded=false,kept=false;
const picked=new Set();
const anim=(el,frames,duration,other={})=>el.animate(frames,{duration:motion.matches?1:duration,easing:'cubic-bezier(.22,.66,.23,1)',...other});
const finish=async an=>{try{await an.finished}catch{}};
const focus=el=>el?.focus({preventScroll:true});
const textAt=(q,value)=>$(q).textContent=value;
const iconFill=(q,value)=>$(q).innerHTML=icon(value);
const control=(name,classes,fn)=>{
 const b=document.createElement('button');b.type='button';b.className=classes;b.setAttribute('aria-label',name);b.title=name;b.onclick=fn;return b;
};
const route=titles.map((name,i)=>{
 const b=control(name,'',()=>go(i));b.innerHTML=icon('heart','');
 $('#route').append(b);return b;
});
function updateRoute(){
 $('#route').hidden=$('#back').hidden=page===0;
 route.forEach((el,i)=>{
   el.disabled=i>furthest;
   if(i===page)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');
 });
}
function go(i,force=false) {
 if((busy&&!force)||i<0||i>=screens.length||i===page)return;
 if(i===0&&page!==0)resetEnvelope();
 if(!force)sound('slip');
 page=i;furthest=Math.max(i,furthest);
 screens.forEach((s,n)=>{s.hidden=n!==i});
 document.body.dataset.page=i;updateRoute();music.soft(i===4&&unfolded);
 if(i===2)renderPhotos();
 if(i===5)fitLabel();
 window.scrollTo(0,0);
 const target=i===4&&!unfolded?$('#unfoldPaper'):screens[i].querySelector('h1,h2');
 focus(target);
 if(i===1)anim($('.firstCard'),[{opacity:.1,transform:'translateY(18px) rotate(-2deg) scale(.82)'},{opacity:1,transform:'none'}],530);
 if(i===2)$$('.print').forEach((p,n)=>anim(p,[{transform:'translateY(80%) rotate(-9deg) scale(.56)',opacity:0},{transform:'rotate('+p.style.getPropertyValue('--turn')+')',opacity:1}],460,{delay:motion.matches?0:50*n,fill:'backwards'}));
 if(i===3)$$('.petal:not([hidden])').forEach((p,n)=>anim(p,[{scale:.12,opacity:.2},{scale:1,opacity:1}],520,{delay:motion.matches?0:n*64,fill:'backwards'}));
 if(i===4&&!unfolded)anim($('#unfoldPaper'),[{transform:'rotate(-7deg) translateY(24px)'},{transform:'none'}],520);
 if(i===5)anim($('#bookmark'),[{transform:'translateY(-55%) rotate(-21deg)',opacity:0},{transform:'rotate(-4deg)',opacity:1}],730);
}
function back(){
 if(busy||!page)return;
 if(page===4&&unfolded){window.scrollTo(0,0);setFolded(true);music.soft(false);sound('turn');focus($('#unfoldPaper'));return}
 go(page-1);
}
$('#back').onclick=back;
$('#peek').src=STORY.memories[0].picture;
$('#prints').onclick=()=>go(2);
$('#read').onclick=()=>go(4);
$('#last').onclick=()=>go(5);
$('#again').onclick=()=>{
 if(busy)return;
 photo=0;furthest=0;kept=false;setFolded(true);resetPetals();
 $('#save').hidden=true;$('#press').hidden=false;$('#place').disabled=false;$('#place').classList.remove('fixed');
 textAt('#kept','');$('#effects').replaceChildren();go(0);
};
updateRoute();

// Pointer capture lets a slow drag leave the object. A lost finger, vertical
// scroll, second finger or focus change releases it without turning the page.
function draggable(el,{move,drop,cancel,tap,allowed=()=>true}){
 let active=null,ignore=false;
 function release(){
   if(!active)return;
   const id=active.id;active=null;
   if(el.hasPointerCapture(id))el.releasePointerCapture(id);
 }
 function abort(){
   if(!active)return;
   ignore=true;release();cancel();
 }
 el.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||e.button!==0||busy||!allowed())return;
   ignore=false;
   active={x:e.clientX,y:e.clientY,id:e.pointerId,drag:false};el.setPointerCapture(e.pointerId);music.start();
 });
 el.addEventListener('pointermove',e=>{
   if(!active||e.pointerId!==active.id)return;
   const x=e.clientX-active.x,y=e.clientY-active.y;
   if(!active.drag&&Math.hypot(x,y)<7)return;
   if(!active.drag){active.drag=true;sound('slip')}
   move(x,y);
 });
 el.addEventListener('pointerup',e=>{
   if(!active||e.pointerId!==active.id)return;
   const {x,y,drag}=active;release();
   if(drag){ignore=true;if(!drop(e.clientX-x,e.clientY-y))cancel()}
 });
 for(const ev of ['lostpointercapture','pointercancel'])el.addEventListener(ev,abort);
 // Disconnected prints register on their container only, so replay doesn't accumulate listeners.
 window.addEventListener('blur',abort);
 document.addEventListener('pointerdown',e=>{if(active&&!e.isPrimary)abort()});
 el.onclick=e=>{
   if(ignore&&e.detail!==0){ignore=false;return}
   if(!busy&&allowed())tap();
 };
}

const env=$('#envelope'), lid=$('.lid'), stamp=$('.stamp');
function resetEnvelope(){
 env.classList.remove('busy');
 for(const node of [lid,stamp,$('.env'),$('#pullout'),env,$('#heading'),$('.action')]){
   node.getAnimations().forEach(a=>a.cancel());node.removeAttribute('style');
 }
 $('.wings').style.zIndex='';$('.fold').style.zIndex='';
 $('.outside').hidden=false;$('.inside').style.display='none';
}
function lift(amount){
 $('.env').style.setProperty('--lift',Math.max(0,Math.min(.43,amount)));
}
function restoreSeal(){
 const from=[stamp,lid].map(el=>getComputedStyle(el).transform);lift(0);
 [stamp,lid].forEach((el,i)=>anim(el,[{transform:from[i]},{transform:'none'}],310));
}
async function openStory(){
 if(busy||page!==0)return;
 fitLabel(['#pullout .script']);
 busy=true;env.classList.add('busy');sound('break');
 const hold={fill:'forwards'},foldStart=getComputedStyle(lid).transform;
 anim(stamp,[{transform:getComputedStyle(stamp).transform},{transform:'translate(4%,-24%) rotate(-12deg) scale(1.12)',offset:.26},{transform:'translate(-176%,120%) rotate(-42deg) scale(.85)',opacity:0}],490,hold);
 for(const node of [$('#heading'),$('.action')])anim(node,[{opacity:1},{opacity:0}],370,hold);
 await finish(anim(lid,[{transform:foldStart},{transform:'rotateX(90deg)'}],350,{fill:'forwards',easing:'ease-in'}));
 lid.style.zIndex='0';$('.outside').hidden=true;$('.inside').style.display='block';sound('turn');
 // Layer behind the card only after the flap has gone edge-on.
 $('#pullout').style.zIndex='1';$('.wings').style.zIndex='2';$('.fold').style.zIndex='2';
 await finish(anim(lid,[{transform:'rotateX(90deg)'},{transform:'rotateX(176deg)'}],330,hold));
 sound('slip');
 await finish(anim($('#pullout'),[{transform:'none'},{transform:'translateY(-115%) rotate(3deg)'}],575,hold));
 $('#pullout').style.zIndex='5';
 const fall=anim(env,[{transform:'none'},{transform:'translateY(175%)'}],570,hold);
 anim($('#pullout'),[{opacity:1,offset:0},{opacity:1,offset:.84},{opacity:.16}],570,hold);
 anim($('#pullout'),[{transform:'translateY(-115%) rotate(3deg)'},{transform:'translateY(-246%) rotate(0deg) scale(1.43)'}],540,hold);
 await finish(fall);
 busy=false;go(1,true);resetEnvelope();
}
$('#open').onclick=openStory;
draggable(env,{
 move:(x,y)=>lift(-y/(env.offsetHeight*1.18)),
 drop:(x,y)=>{if(-y<env.offsetHeight*.19)return false;openStory();return true},
 tap:openStory,cancel:restoreSeal
});

const stack=$('#stack'),memories=STORY.memories;
function renderPhotos(){
 const frag=document.createDocumentFragment(),n=memories.length;
 for(let k=Math.min(n,3)-1;k>=0;k--){
   const j=(photo+k)%n,m=memories[j];
   const p=document.createElement(k?'div':'button');
   p.className='print paper'+(k?'':' front')+(m.title.length>22?' long':'');
   p.style.setProperty('--turn',[-2,4,-6][k]+'deg');
   const img=new Image();img.alt=m.alt;img.src=m.picture;
   const title=document.createElement('strong');title.textContent=m.title;
   p.append(img,title);
   if(k)p.ariaHidden='true';
   else{
     p.setAttribute('aria-label','Enlarge photo · '+m.title);
     const magnify=document.createElement('span');magnify.className='zoomHint';
     magnify.innerHTML='<svg class="ico" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7.5"/><path d="M16 16l5 5 M7 10h6 M10 7v6"/></svg>';
     p.append(magnify);
   }
   frag.append(p);
 }
 stack.replaceChildren(frag);
 textAt('#memoryText',memories[photo].note);
 textAt('#count',(photo+1)+' / '+n);
 textAt('#nextPhoto',photo+1===n?'Why I love you':'Next photo');
 textAt('#previous',photo===0?'First note':'Previous');
}
function zoomPhoto(){
 const m=memories[photo];$('#full').src=m.picture;$('#full').alt=m.alt;textAt('#zoomTitle',m.title);sound('tap');$('#zoom').showModal();
}
$('#closeZoom').onclick=()=>$('#zoom').close();
$('#zoom').onclick=e=>{if(e.target!==$('#zoomTitle'))$('#zoom').close()};
async function turnPrint(direction){
 if(busy||page!==2)return;
 busy=true;
 const p=$('.front');sound('turn');
 await finish(anim(p,[{transform:getComputedStyle(p).transform},{transform:'translateX('+(-130*direction)+'%) translateY(-8%) rotate('+(-18*direction)+'deg)',opacity:.25}],310));
 busy=false;
 if(photo+direction<0)return go(1,true);
 if(photo+direction===memories.length)return go(3,true);
 photo+=direction;renderPhotos();
 anim($('.front'),[{transform:'rotate(4deg)'},{transform:'rotate(-2deg)'}],310);
 anim($('#memoryText'),[{opacity:.1},{opacity:1}],360);
}
$('#nextPhoto').onclick=()=>turnPrint(1);$('#previous').onclick=()=>turnPrint(-1);
draggable(stack,{
 move:(dx,dy)=>{$('.front').style.transform='translate('+dx+'px,'+dy*.16+'px) rotate('+(dx*.065-2)+'deg)'},
 drop:(dx,dy)=>{if(Math.abs(dx)<stack.clientWidth*.19||Math.abs(dx)<Math.abs(dy))return false;turnPrint(dx<0?1:-1);return true},
 cancel:()=>{const p=$('.front'),from=p.style.transform;p.style.transform='';anim(p,[{transform:from},{transform:'rotate(-2deg)'}],290)},
 tap:zoomPhoto,allowed:()=>page===2
});

const petals=[],row=[],core=$('#core');
$('#underside').innerHTML=icon('branch','')+icon('branch','');
function showReason(i){
 textAt('#reason',STORY.reasons[i]);
 row.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
 anim($('#reason'),[{transform:'translateY(10px) rotate(-3deg)',opacity:.3},{transform:'rotate(-1deg)',opacity:1}],280);
}
function resetPetals(){
 picked.clear();
 petals.forEach((el,i)=>{
   el.hidden=false;el.style.translate='';el.style.zIndex='';
   row[i].disabled=true;row[i].innerHTML='';row[i].setAttribute('aria-pressed','false');
 });
 core.classList.remove('ready');core.setAttribute('aria-label','Pick another petal');iconFill('#core','heart');
 textAt('#pluckHint','Pick a petal for a little note.');textAt('#reason','');$('#read').className='textButton';
}
async function pick(i){
 if(busy||page!==3)return;
 sound('petal',i);
 if(picked.has(i)){showReason(i);return}
 busy=true;
 const p=petals[i],from=p.getBoundingClientRect();
 const relocate=document.activeElement===p;
 picked.add(i);p.hidden=true;p.style.translate='';p.style.zIndex='';
 row[i].disabled=false;row[i].innerHTML=petalSvg(i);
 showReason(i);
 if(picked.size===petals.length){
   textAt('#pluckHint','Five little things. A thousand more to go.');
   $('#read').className='primary';core.classList.add('ready');core.setAttribute('aria-label','Read my letter');iconFill('#core','mail');
 }else{textAt('#pluckHint','Pick another, or revisit a petal below.')}
 const dst=row[i].firstChild, to=dst.getBoundingClientRect();
 const detached=document.createElement('div');detached.innerHTML=petalSvg(i);
 const diameter=p.parentElement.offsetWidth*.4;
 detached.style.cssText='position:absolute;width:'+diameter+'px;left:'+(from.x+from.width/2-diameter/2)+'px;top:'+(from.y+from.height/2-diameter*.6)+'px';
 $('#effects').append(detached);dst.style.visibility='hidden';
 const dx=to.x+to.width/2-from.x-from.width/2,dy=to.y+to.height/2-from.y-from.height/2;
 await finish(anim(detached,[{transform:'rotate('+i*72+'deg)'},{transform:'translate('+dx*.4+'px,'+(dy*.25-35)+'px) rotate('+(i*72+50)+'deg) scale(.84)',offset:.32},{transform:'translate('+dx+'px,'+dy+'px) rotate(390deg) scale('+(24/diameter)+')'}],610));
 detached.remove();dst.style.visibility='';
 if(picked.size===petals.length){confetti(core,16);sound('bloom')}
 busy=false;
 if(relocate)focus(petals.find(p=>!p.hidden)||$('#read'));
}
STORY.reasons.forEach((reason,i)=>{
 const p=control('Pick petal '+(i+1),'petal');
 p.innerHTML=petalSvg(i);p.style.setProperty('--angle',i*72+'deg');$('#bloom').insertBefore(p,core);petals.push(p);
 const b=control('Read note '+(i+1),'',()=>pick(i));row.push(b);$('#petalRow').append(b);
 draggable(p,{
   allowed:()=>page===3&&!picked.has(i),move:(x,y)=>{p.style.zIndex=2;p.style.translate=x+'px '+y+'px'},
   drop:(x,y)=>{if(Math.hypot(x,y)<30)return false;pick(i);return true},
   cancel:()=>{anim(p,[{translate:p.style.translate},{translate:'0px 0px'}],220);p.style.translate='';p.style.zIndex=''},
   tap:()=>pick(i)
 });
});
core.onclick=()=>{const idx=petals.findIndex(el=>!el.hidden);if(idx===-1)go(4);else pick(idx)};
resetPetals();
function setFolded(value){
 unfolded=!value;$('#folded').hidden=unfolded;
 $('#letterpaper').hidden=$('#last').hidden=value;
 for(const el of $$('.crease,.wax,.reverse,.greeting,#unfold'))el.getAnimations().forEach(a=>a.cancel());
}
async function unfold(){
 if(busy||unfolded||page!==4)return;
 busy=true;sound('break');
 anim($('.wax'),[{transform:'none'},{transform:'translate(-120%,-25%) rotate(-32deg)',opacity:0}],335,{fill:'forwards'});
 sound('turn');
 anim($('#unfold'),[{opacity:1},{opacity:0}],320,{fill:'forwards'});
 const fold=(cls,angle)=>{
   const side=$('.crease.'+cls),options={fill:'forwards',easing:'ease-in-out'};
   const ink=[{opacity:0},{opacity:0,offset:.49},{opacity:1,offset:.51},{opacity:1}];
   anim(side.querySelector('.reverse'),ink,670,options);
   if(cls==='top')anim($('.greeting'),ink,670,{...options,direction:'reverse'});
   return anim(side,[{transform:'none'},{transform:'rotateX('+angle+'deg)'}],670,options);
 };
 await finish(fold('top',179));sound('slip');await finish(fold('bottom',-179));
 setFolded(false);music.soft(true);window.scrollTo(0,0);
 anim($('#letterpaper'),[{transform:'scaleY(.82)'},{transform:'none'}],370);
 focus($('#letterpaper h2'));busy=false;
}
$('#unfold').onclick=$('#unfoldPaper').onclick=unfold;
function fitLabel(selectors = ['.markDate','.pair','.quote']){
 for(const selector of selectors){
   const node=$(selector);
   if(node.hidden)continue;
   node.style.fontSize='';
   let size=parseFloat(getComputedStyle(node).fontSize);
   while((node.scrollHeight>node.clientHeight+1||node.scrollWidth>node.clientWidth+1)&&size>8){size-=.5;node.style.fontSize=size+'px'}
 }
}
window.addEventListener('resize',()=>{if(page===5)fitLabel()});
const roseButton=$('#place');
async function pressRose(){
 if(busy||kept||page!==5)return;
 busy=true;
 const from=getComputedStyle(roseButton).transform;
 roseButton.classList.add('fixed');
 roseButton.style.transform='';
 sound('slip');
 await finish(anim(roseButton,[{transform:from},{transform:'rotate(-22deg) scale(1.05)',offset:.76},{transform:'rotate(-22deg)'}],690));
 kept=true;roseButton.disabled=true;sound('press');
 anim($('#bookmark'),[{scale:1},{scale:.955,offset:.3},{scale:1}],420);
 confetti(roseButton,44);sound('bloom');
 $('#press').hidden=true;$('#save').hidden=false;
 focus($('#save'));busy=false;
}
$('#press').onclick=pressRose;
draggable(roseButton,{
 allowed:()=>page===5&&!kept,
 move:(dx,dy)=>{roseButton.style.transform='translate(calc(37% + '+dx+'px),calc(-8% + '+dy+'px)) rotate(-12deg)'},
 drop:(dx,dy)=>{if(dx>-roseButton.offsetWidth*.15||Math.abs(dy)>roseButton.offsetWidth*.68)return false;pressRose();return true},
 cancel:()=>{const from=getComputedStyle(roseButton).transform;roseButton.style.transform='';anim(roseButton,[{transform:from},{transform:'translate(37%,-8%) rotate(-3deg)'}],330)},
 tap:pressRose
});
$('#save').onclick=async()=>{
 try{await makeBookmark();sound('tap');textAt('#kept','Your bookmark is ready to keep.')}
 catch{ textAt('#kept','Couldn’t save the image. Try opening the gift in your browser.') }
};
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||$('dialog[open]')||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
 if(e.key.toLowerCase()==='m')music.toggle();
 if(busy)return;
 if(e.key==='Escape')back();
 if(page===2&&['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();turnPrint(e.key==='ArrowRight'?1:-1)}
});

