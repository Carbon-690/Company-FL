'use strict';
const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const chapters = [
  ['Opening',492,'#fff7e5','#fff4d9'],
  ['Waking up',492,'#fff4d9','#ffe2b6'],
  ['Two cups',544,'#ffefd1','#ffecd0'],
  ['The walk',817,'#fdf3d5','#fae7be'],
  ['Your seat',1122,'#ffdfba','#eca795'],
  ['Fireflies',1195,'#373058','#303051'],
  ['Our record',1367,'#323459','#22233f'],
  ['Together',1400,'#2f3053','#20213a'],
  ['Midnight',1441,'#282948','#181b34'],
  ['A letter',1454,'#242743','#18182f'],
  ['Goodnight',1464,'#1e2140','#171b34']
];
const thoughts=[
  'I could almost hear you asking, “Which cup is mine?”',
  'When the sky turned pink, I wanted to show you.',
  'That little cat made me laugh. I wish you’d seen it.',
  'I miss you most when it gets quiet at night.'
];
const parts = all('section');
const scrub = $('#day'), menu=$('dialog'), song = sound.song;
const lastChapter = chapters.length - 1;
scrub.max = lastChapter;
let offsets = [], chapter = -1, pendingFrame = false, scrubbing = false;
const format = n => (Math.floor(n/60)%12||12)+':'+String(n%60).padStart(2,'0')+(n%1440>=720?' pm':' am');
const elapsed = n => Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
const clamp = (n,min=0,max=1) => Math.min(max,Math.max(min,n));
const blend = (a,b,t) => 'rgb('+[1,3,5].map(i=>{
  const channel = h=>parseInt(h.slice(i,i+2),16);
  return Math.round(channel(a)*(1-t)+channel(b)*t);
}).join(',')+')';

for(const element of all('[data-who]')) element.textContent=diary.recipient;
document.title+=' · '+diary.recipient;
document.body.classList.toggle('long-name', Math.max(diary.recipient.length,diary.sender.length)>14);
$('#signature').textContent=diary.sender;
if (diary.music !== 'assets/sofa.mp3') $('.track strong').textContent = 'Our song';
$('#from').textContent='From '+diary.sender;
const sampleNote = 'I miss our little talks. Even when you say, “Nothing much happened today,” I still want to hear all about it.';
const note = diary.letter?.trim() ? diary.letter : sampleNote;
$('#letterBody').textContent=note;
$('.letter').classList.toggle('short',note.length<165);
const cues=all('.thought').map(el=>{
  el.insertAdjacentHTML('afterbegin','<svg aria-hidden="true"><use href="#touch"/></svg>');
  return [el,el.innerHTML];
});
// Reuse one small paper grain tile. No per-frame canvas drawing.
function paper(){
  const tile=document.createElement('canvas');
  tile.width=tile.height=144;
  const ctx=tile.getContext('2d');
  const dots=ctx.createImageData(tile.width,tile.height);
  for(let i=0;i<dots.data.length;i+=4){
    const c=Math.floor(Math.random()*256);
    dots.data.set([c,c,c,255],i);
  }
  ctx.putImageData(dots,0,0);
  document.body.style.setProperty('--paper','url('+tile.toDataURL()+')');
}
paper();
for(const [i,[name,time]] of chapters.entries()){
  if(!i) continue;

  const choice=document.createElement('button'), label=document.createElement('span');
  label.textContent=format(time);
  choice.append(name,label);
  choice.onclick=()=>{menu.close();go(i)};
  $('nav').append(choice);
  if(i<lastChapter){
    const forward=$('#next').content.firstElementChild.cloneNode(true);
    forward.setAttribute('aria-label','Next moment, '+chapters[i+1][0]);
    forward.onclick=()=>go(i+1);
    parts[i].append(forward);
  }
}
function measure(){
  offsets=parts.map((el,i)=>i?Math.min(document.documentElement.scrollHeight-innerHeight,
    el.offsetTop):0);
  follow();
}
function go(i,instant=false){
  scrollTo({top:offsets[clamp(i,0,lastChapter)],behavior:instant||reduced.matches?'instant':'smooth'});
}
function locate(){
  let lower=0;
  while(lower<lastChapter-1&&scrollY>=offsets[lower+1])lower++;
  const t=clamp((scrollY-offsets[lower])/(offsets[lower+1]-offsets[lower]||1));
  return [lower,t];
}
function follow(){
  pendingFrame=false;
  const [i,t]=locate();
  const a=chapters[i],b=chapters[i+1],fraction=i+t;
  const next=Math.round(fraction),minutes=Math.round(a[1]+(b[1]-a[1])*clamp((t-.08)/.84));
  if(chapter!==next){
    const previous = parts[chapter], current = parts[next];
    if(previous?.id==='notes')clearTimeout(heartChime);
    previous?.classList.remove('active');
    chapter=next;
    current.classList.add('active');
    document.body.classList.toggle('begun',chapter>0);
    document.body.classList.toggle('dark',current.classList.contains('night'));
    $('meta[name="theme-color"]').content=chapters[chapter][2];
    all('nav button').forEach((el,k)=>el.setAttribute('aria-current',String(k+1===chapter)));
    if(current.id==='street')petals();
    song.volume = current.id === 'music' ? .54 : .35;
  }
  document.body.style.setProperty('--page',blend(a[2],b[2],t));
  document.body.style.setProperty('--shade',blend(a[3],b[3],t));
  if(!scrubbing)scrub.value=Math.max(1,fraction);
  scrub.setAttribute('aria-valuetext',chapters[chapter][0]+' · '+format(minutes));
  scrub.style.setProperty('--at',(Number(scrub.value)-1)/(lastChapter-1)*100+'%');
  $('#clock').textContent=format(minutes);
}
addEventListener('scroll',()=>{
  if(!pendingFrame){requestAnimationFrame(follow);pendingFrame=true}
},{passive:true});
$('#times').onclick=()=>menu.showModal();
menu.onclick=event=>{if(event.target===menu)menu.close()};
$('#start').onclick=()=>{sound.start();sound.effect('find',0);go(1)};

scrub.onpointerdown=()=>{
  scrubbing=true;
  document.documentElement.style.scrollSnapType='none';
};
scrub.oninput=()=>{
  const v=Number(scrub.value),i=Math.floor(v);
  scrollTo(0,offsets[i]+((offsets[i+1]||offsets[i])-offsets[i])*(v-i));
};
function settle(){
  if(!scrubbing)return;
  scrubbing=false;
  document.documentElement.style.removeProperty('scroll-snap-type');
  go(Math.round(Number(scrub.value)));
}
scrub.onchange=settle;
scrub.onpointerup=settle;
scrub.onpointercancel=settle;
addEventListener('keydown',e=>{
  if(menu.open||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.target===scrub&&e.key.startsWith('Arrow')){
    e.preventDefault();go(chapter+(['ArrowLeft','ArrowDown'].includes(e.key)?-1:1));return;
  }
  if(e.target.tagName==='INPUT')return;
  if(['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();go(chapter+(e.key==='ArrowRight'?1:-1));
  }
});


function restart(element,name){
  element.classList.remove(name);
  void element.offsetWidth;
  element.classList.add(name);
}
function line(key,message){
  const el=$(key+' .thought');
  el.textContent=message;
  restart(el,'revealed');
}
const wake=$('#wake figure'), tea=$('#breakfast figure'), lane=$('#street figure'), bench=$('#evening figure');
$('#phone').onclick=()=>{
  restart(wake,'checking');
  $('#phone').classList.add('used');
  sound.effect('wake');
  line('#wake','I was hoping for a message from you.');
};
$('#pillow').onclick=()=>{
  restart(wake,'tuck');
  $('#pillow').classList.add('used');
  sound.effect('pillow');
  line('#wake','Five more minutes. Maybe I’ll dream of you.');
};
$('#cup').onclick=()=>{
  $('#cup').classList.add('used');
  restart(tea,'filled');
  sound.effect('tea');
  line('#breakfast','This one’s yours.');
};
const touches=['.shopHeart','.kitty','.flowers','.cloudFace','.newLeaf'];
const spots=[
  [139,79,'Heart','I saw a little heart and thought of you.'],
  [69,254,'Cat','I stopped to say hello for both of us.'],
  [196,208,'Flowers','I picked out the prettiest one for you.'],
  [374,55,'Cloud','That cloud looks like a bear. Do you see it?'],
  [416,250,'Plant','Look, a tiny new leaf!']
];
spots.forEach(([x,y,name,message],i)=>{
  const pin=document.createElement('button'),dot=document.createElement('i');
  pin.className='spot';
  pin.setAttribute('aria-label',name);
  pin.setAttribute('aria-pressed','false');
  pin.style.setProperty('--x',x/480*100+'%');
  pin.style.setProperty('--y',y/340*100+'%');
  pin.onclick=()=>{
    restart(lane.querySelector(touches[i]),'discovered');
    pin.classList.add('used');
    dot.classList.add('found');
    all('#street .spot').forEach(btn=>btn.setAttribute('aria-pressed',String(btn===pin)));
    sound.effect('find',i);
    line('#street',message);
    if(i===0||i===2)petals(pin);
  };
  lane.append(pin);
  $('#dots').append(dot);
});
function petals(pin){
  if(reduced.matches)return;
  const scene=lane;
  for(let i=0;i<(pin?6:13);i++){
    const flake=document.createElement('i');
    flake.className='petal';
    flake.style.left=(pin?pin.offsetLeft:Math.random()*scene.clientWidth*.45)+'px';
    flake.style.top=(pin?pin.offsetTop:0)+'px';
    scene.append(flake);
    const x=pin?(Math.random()-.5)*94:70+Math.random()*95, y=pin?73:scene.clientHeight;
    const animation=flake.animate([
      {transform:'translate(0,0) rotate(0)',opacity:0},
      {transform:'translate('+x*.6+'px,'+(pin?-30:y*.32)+'px) rotate(145deg)',opacity:1,offset:.33},
      {transform:'translate('+x+'px,'+y+'px) rotate(405deg)',opacity:0}
    ],{duration:pin?930:3400+Math.random()*1200,delay:Math.random()*(pin?80:2100)});
    animation.finished.then(()=>flake.remove());
  }
}

function closeEcho(){
  $('#echo').hidden=true;
  $('#admit figure').classList.remove('checking');
  $('#lock').classList.remove('used');
  $('#admit .thought').style.visibility='';
  $('#lock').setAttribute('aria-expanded','false');
}
$('#lock').onclick=()=>{
  if(!$('#echo').hidden){closeEcho();return}
  sound.effect('wake');
  $('#lock').classList.add('used');
  $('#lock').setAttribute('aria-expanded','true');
  $('#echo').textContent='I wanted to tell you before I fell asleep.';
  $('#admit figure').classList.add('checking');
  $('#admit .thought').style.visibility='hidden';
  $('#echo').hidden=false;
};
$('#seat').onclick=()=>{
  restart(bench,'wished');
  $('#seat').classList.add('used');
  sound.effect('wish');
  line('#evening','I wish you were sitting next to me.');
};
// One large target keeps the fireflies easy to catch. Release the nearest one,
// but always tell the memories in order, even with a keyboard or quick taps.
const jar=$('#jar'), release=$('#release'), scene=$('#notes figure');
const jarTitle=$('#jarTitle'), memory=$('#memory p');
const firstTitle=jarTitle.innerHTML, firstMemory=memory.textContent;
const bugs=all('.firefly'), keepsakes=all('.keepsake');
const flights=[
  'C238 125 99 178 160 69',
  'C365 134 427 142 350 69',
  'C312 139 222 142 255 158',
  'C439 133 363 -30 255 49'
];
let released=0,heartChime;
function fly(bug,index){
  const trail=document.createElementNS('http://www.w3.org/2000/svg','path');
  const {x,y}=bug.dataset;
  trail.setAttribute('d',`M${x} ${y} Q${x} 222 309 193 ${flights[index]}`);
  trail.setAttribute('pathLength','1');
  $('#flightTrails').append(trail);
  const length=trail.getTotalLength();
  const position=t=>{
    const p=trail.getPointAtLength(length*t);
    return `translate(${p.x}px,${p.y}px) scale(${1-.42*t})`;
  };
  bug.classList.add('free');
  bug.style.transform=position(1);
  if(reduced.matches){trail.remove();return}
  const frames=Array.from({length:61},(_,i)=>({transform:position(i/60)}));
  const timing={duration:1250,easing:'cubic-bezier(.36,.08,.28,1)'};
  bug.animate(frames,timing);
  const streak=trail.animate([
    {strokeDashoffset:1,opacity:.1},{opacity:1,offset:.35},{strokeDashoffset:0,opacity:0}
  ],timing);
  streak.onfinish=()=>trail.remove();
  restart($('.jarBow'),'tug');
}
function refillJar(){
  clearTimeout(heartChime);
  for(const bug of bugs){
    bug.getAnimations().forEach(a=>a.cancel());
    bug.classList.remove('free');
    bug.style.removeProperty('transform');
  }
  $('#flightTrails').replaceChildren();
  keepsakes.forEach(item=>item.classList.remove('shown'));
  released=0;
  scene.classList.remove('complete','opened');
  scene.setAttribute('aria-label','A little bear holds a jar of four glowing fireflies under the stars.');
  jarTitle.innerHTML=firstTitle;
  memory.textContent=firstMemory;
  memory.classList.remove('revealed');
  jar.removeAttribute('aria-disabled');
  jar.setAttribute('aria-label','Release a firefly');
  release.querySelector('use').setAttribute('href','#touch');
  release.querySelector('span').textContent='Tap a firefly';
}
function freeLight(event){
  if(released===bugs.length){
    if(event.currentTarget===release){refillJar();sound.effect('refill')}
    return;
  }
  const box=scene.getBoundingClientRect();
  const x=(event.clientX-box.left)*480/box.width, y=(event.clientY-box.top)*440/box.height;
  const remaining=bugs.filter(b=>!b.classList.contains('free'));
  if(event.currentTarget===jar&&event.detail){
    const distance=b=>Math.hypot(x-b.dataset.x,y-b.dataset.y);
    remaining.sort((a,b)=>distance(a)-distance(b));
  }
  const i=released++;
  sound.effect('firefly',i);
  fly(remaining[0],i);
  scene.classList.add('opened');
  keepsakes.forEach((item,k)=>item.classList.toggle('shown',k===i));
  memory.textContent=thoughts[i];
  restart(memory,'revealed');
  const left=bugs.length-released;
  if(left){
    const count=left===1?'One firefly left':left+' fireflies left';
    jar.setAttribute('aria-label','Release a firefly. '+count);
    scene.setAttribute('aria-label',count+' in the little bear’s jar.');
    release.querySelector('span').textContent=left===1?'Tap the last one in the jar':'Tap another firefly';
  }else{
    scene.classList.add('complete');
    if(!sound.muted){
      heartChime=setTimeout(()=>sound.effect('heart'),reduced.matches?100:1160);
    }
    scene.setAttribute('aria-label','The four fireflies form a glowing heart around the two bears.');
    jar.setAttribute('aria-disabled','true');
    jar.setAttribute('aria-label','The jar is empty');
    jarTitle.innerHTML='Even on ordinary days,<br><em>you’re everywhere.</em>';
    release.querySelector('use').setAttribute('href','#reset');
    release.querySelector('span').textContent='Release them again';
  }
}
jar.onclick=release.onclick=freeLight;
// The song and speaker share a mute switch, but pausing the song keeps the effects.
function updateSong(){
  $('#sound').classList.toggle('muted',sound.muted);
  $('#sound').setAttribute('aria-label',sound.muted?'Enable sound':'Mute all sound');
  const active=!song.paused&&!song.muted;
  $('#music figure').classList.toggle('playing',active);
  $('#listen use').setAttribute('href',active?'#pause':'#play');
  for(const el of [$('#listen'),$('#spin')])el.setAttribute('aria-label',active?'Pause song':'Play song');
}
function progress(){
  const time=song.currentTime, duration=song.duration||1;
  $('#seek').max=duration;
  $('#seek').value=time;
  $('#seek').style.setProperty('--at',time/duration*100+'%');
  $('.track time').textContent=elapsed(time);
}

$('#sound').onclick=()=>{
  sound.mute(!sound.muted);
  updateSong();
};
$('#listen').onclick=$('#spin').onclick=()=>{
  if(song.muted||song.paused){
    sound.mute(false);sound.effect('vinyl');sound.play();
  }else song.pause();
  updateSong();
};
$('#seek').oninput=()=>{song.currentTime=Number($('#seek').value);progress()};
song.onloadedmetadata=song.ontimeupdate=progress;
song.onplay=song.onpause=updateSong;
song.onerror=()=>{$('.track strong').textContent='Song unavailable'};
document.addEventListener('pointerdown',event=>{
  if(event.target.closest('#sound,#listen,#spin,#replay'))return;
  sound.start();
},{passive:true});

// Bring the second bear onto the sofa as the reader moves their finger.
const room=$('#imagine figure'),draw=$('#draw'),join=$('#join');
let dragStart,joined=false,fraction=0,frame=0,dragged=false;
function wipe(v){
  fraction=clamp(v);
  room.style.setProperty('--together',Math.min(1,1.6*fraction));
  room.style.setProperty('--move',(1-fraction)*62+'px');
  room.style.setProperty('--rise',-Math.sin(fraction*Math.PI)*23+'px');
}
function setTogether(yes){
  if(yes&&!joined)sound.effect('room');
  joined=yes;
  join.hidden=!yes;
  draw.setAttribute('aria-label',yes?'Imagine again':'Bring us together');
  if(yes)line('#imagine',tea.classList.contains('filled')?'And look, your cup is still warm.':'Just being here would be enough.');
  else resetCue($('#imagine .thought'));
  cancelAnimationFrame(frame);
  const start=performance.now(),from=fraction;
  function tween(now){
    const t=reduced.matches?1:clamp((now-start)/750);
    wipe(from+((yes?1:0)-from)*(.5-.5*Math.cos(t*Math.PI)));
    room.classList.toggle('drawing',t<1);
    room.classList.toggle('joined',fraction>.65);
    if(t<1)frame=requestAnimationFrame(tween);
  }
  tween(start);
}
draw.onpointerdown=e=>{
  dragStart=e.clientX;dragged=false;
  draw.setPointerCapture(e.pointerId);
};
draw.onpointermove=e=>{
  if(dragStart==null||Math.abs(e.clientX-dragStart)<6&&!dragged)return;
  dragged=true;cancelAnimationFrame(frame);
  room.classList.add('drawing');
  const change=Math.abs(e.clientX-dragStart)/(room.clientWidth*.4);
  wipe(joined?1-change:change);
};
draw.onpointerup=e=>{
  if(dragged)setTogether(joined?fraction>.75:fraction>.25);
  dragStart=null;
};
draw.onpointercancel=()=>{
  if(dragged)setTogether(joined);
  dragStart=null;
};
draw.onclick=e=>{if(!dragged||!e.detail)setTogether(!joined)};
join.onclick=()=>setTogether(!joined);

const gift=$('#gift'),letter=$('.letter');
function displayGift(open){
  gift.classList.toggle('open',open);
  letter.hidden=!open;
  $('#open').setAttribute('aria-expanded',String(open));
  $('#open').disabled=open;
  $('#lift').textContent=open?'Fold it back':'Open the letter';
  if(open){
    sound.effect('open');
    letter.scrollTop=0;
    letter.focus({preventScroll:true});
  }
}
$('#lift').onclick=$('#open').onclick=()=>displayGift(!gift.classList.contains('open'));
function resetCue(element){
  element.innerHTML=cues.find(([el])=>el===element)[1];
  element.classList.remove('revealed');
}
$('#replay').onclick=()=>{
  sound.reset();
  refillJar();
  for(const p of all('.used,.found'))p.classList.remove('used','found');
  wake.classList.remove('checking','tuck');
  closeEcho();
  tea.classList.remove('filled');bench.classList.remove('wished');
  for(const item of all('.discovered'))item.classList.remove('discovered');
  all('#street .spot').forEach(btn=>btn.setAttribute('aria-pressed','false'));
  cancelAnimationFrame(frame);
  joined=false;wipe(0);room.classList.remove('joined','drawing');
  draw.setAttribute('aria-label','Bring us together');
  join.hidden=true;
  displayGift(false);
  for(const [el] of cues)resetCue(el);
  go(0,true);$('#start').focus({preventScroll:true});
};
history.scrollRestoration='manual';
scrollTo(0,0);
updateSong();progress();
measure();
new ResizeObserver(measure).observe($('main'));
addEventListener('resize',measure);
document.fonts.ready.then(measure);
