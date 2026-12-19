'use strict'
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)]
const scene=$('#experience'), viewer=$('#viewer'), note=$('#note'), reduce=matchMedia('(prefers-reduced-motion: reduce)')
const names=['Paper Tide','Love Lines','Good China','Our Street','Closer Still']
const ids=['tide','lines','china','street','closer']
const memory=gift.memories, N=memory.length
const alts=['A couple on the beach, watching the sun set over the sea','Aarav and Riya singing together in the crowd','Aarav napping with an orange kitten against his chest','Aarav laughing over a pink birthday cake with lit candles']
const img=memory.map(m=>{let im=new Image();im.src=m.photo;return im})
const pic=(i,cls='')=>'<img class="'+cls+'" alt="" src="'+memory[i].photo+'">'
const map=fn=>memory.map((m,i)=>fn(i,m)).join('')
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
const pad=n=>String(n).padStart(2,'0')
const line=(d,box='0 0 24 24',attrs='')=>'<svg viewBox="'+box+'" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" '+attrs+'><path d="'+d+'"/></svg>'
const left=line('M20 12H4m7-7-7 7 7 7'), right=line('M3 12h18m-7-7 7 7-7 7'), cross=line('M5 5l14 14m0-14L5 19')
const expand='<span class="expand">'+line('M4 10V4h6m4 0h6v6m0 4v6h-6M4 14v6h6')+'</span>'
const write=()=>'<button class="write">Open my letter '+right+'</button>'
const star='<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M10 0Q11 9 20 10Q11 11 10 20Q9 11 0 10Q9 9 10 0"/></svg>'
const symbols=[
'M3 15Q-1 8 5 7Q6 4 9 5Q12 1 15 5Q18 4 19 7Q25 8 21 15L14 20H10ZM6 8l5 10M18 8l-5 10M12 6v12M9 21h6',
'M9 17V6l11-3v11M9 9l11-3M9 17a3 2.4 -17 1 1 -6 2 3 2.4 -17 1 1 6-2M20 14a3 2.4 -17 1 1 -6 2 3 2.4 -17 1 1 6-2',
'M3 12 4 3l5 4q3-1 6 0l5-4 1 9c2 12-20 12-18 0m4 0q1 2 3 0m4 0q2 2 3 0M11 15h2l-1 1zM2 14l4 1m-4 3 4-1m12-2 4-1m-4 3 4 1',
'M3 20h18M4 20v-8q0-2 2-2h12q2 0 2 2v8M4 14q2 4 4 0 2 4 4 0 2 4 4 0 2 4 4 0M12 10V7m0-1q-3-1 0-5 3 4 0 5Z'
]
const reduced=()=>reduce.matches
const ease='cubic-bezier(.21,.75,.2,1)'
const animate=(el,frames,duration=520,options={})=>{if(!el||reduced())return;return el.animate(frames,{duration,easing:ease,...options})}
let design=0, current=0, active={}, controller, muted=true, ac
const last=names.map(()=>0)
const piano=new Audio(gift.music);piano.loop=true;piano.volume=.28
function tone(freq,duration,level=.07,delay=0,end=freq){
 if(muted||!ac)return
 const t=ac.currentTime+delay,g=ac.createGain(),o=ac.createOscillator()
 o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(end,t+duration)
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(level,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+duration)
 o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+duration+.02)
}
function rustle(length=.12,filter=1600,amp=.08){
 if(muted||!ac)return
 const b=ac.createBuffer(1,Math.floor(length*ac.sampleRate),ac.sampleRate),data=b.getChannelData(0)
 for(let i=0;i<data.length;i++){let t=i/data.length;data[i]=(Math.random()*2-1)*amp*Math.sin(t*Math.PI)*(1-t)}
 const s=ac.createBufferSource(),f=ac.createBiquadFilter()
 s.buffer=b;f.type='bandpass';f.frequency.setValueAtTime(filter,ac.currentTime);f.frequency.exponentialRampToValueAtTime(filter*.4,ac.currentTime+length)
 s.connect(f);f.connect(ac.destination);s.start()
}
function sound(n=design){
 if(muted)return
 const f=[587,740,880,1108][current]
 if(n===0){rustle(.74,1300,.16);tone(f/2,.17,.053,0,f);tone(f*.7,.14,.03,.085,f*1.2)}
 if(n===1){rustle(.24,3400,.16);tone(188,.05,.045)}
 if(n===2){tone(f*1.7,.85,.065);tone(f*3.45,.35,.019,.008);tone(375,.08,.065)}
 if(n===3){tone(152,.09,.07);tone(238,.08,.05,.09);rustle(.16,750,.12)}
 if(n===4){rustle(.64,820,.15);tone(f/2,1,.04,.08);tone(f*.75,1,.033,.2)}
}
function say(s){$('#announce').textContent=s}
function listen(el,name,fn,o={}){el.addEventListener(name,fn,{...o,signal:controller.signal})}
function select(i,opts={}){
 const next=clamp(i,0,N-1)
 const prev=current;current=last[design]=next
 if(next!==prev&&!opts.silent)sound()
 if(next!==prev||opts.force)active.change?.(next,prev,opts)
 updateViewer()
 say(memory[current].caption+' · '+(current+1)+' of '+N)
}
function marks(parent,att='data-item'){
 $$('['+att+']',parent).forEach(b=>b.setAttribute('aria-pressed',Number(b.getAttribute(att))===current))
}
function openPhoto(i=current){
 if(i!==current)select(i)
 updateViewer();viewer.showModal();rustle()
}
function updateViewer(){
 if(viewer.open||!$('#full').src||$('#full').alt!==alts[current]){
 $('#full').src=memory[current].photo;$('#full').alt=alts[current]
 $('#fullcap').textContent=memory[current].caption;$('.vnav span').textContent=(current+1)+' / '+N
 }
 $('#vleft').disabled=current===0;$('#vright').disabled=current===N-1
}
function drag(el,onMove,onEnd,axis='x',onStart){
 let state,skip=false
 listen(el,'pointerdown',e=>{
 if(!e.isPrimary||e.button!==0)return
 skip=false;state={x:e.clientX,y:e.clientY,id:e.pointerId,active:false,base:current}
 onStart?.(state,e)
 })
 listen(el,'pointermove',e=>{
 if(!state||e.pointerId!==state.id)return
 const dx=e.clientX-state.x,dy=e.clientY-state.y
 if(!state.active){
 if(Math.hypot(dx,dy)<6)return
 if(axis==='x'&&Math.abs(dy)>Math.abs(dx)){state=null;return}
 state.active=true;el.setPointerCapture(e.pointerId)
 }
 onMove(dx,dy,state,e)
 })
 function end(e){
 if(!state||e.pointerId!==state.id)return
 const saved=state;state=null
 if(saved.active){skip=true;onEnd(e.clientX-saved.x,e.clientY-saved.y,saved,e.type!=='pointerup',e)}
 }
 listen(el,'pointerup',end);listen(el,'pointercancel',end)
 listen(el,'lostpointercapture',e=>{if(e.target===el)end(e)})
 listen(el,'click',e=>{if(skip&&e.detail){e.preventDefault();e.stopImmediatePropagation();skip=false}},{capture:true})
}
