function zoom(){
 const centers=[[.627,.288],[.25,.751],[.22,.233]]
 const cuts=['The sea','The song','The nap','The wish']
 const portions=[['Our spot','by the sea'],['Singing','every word'],['My two','sleepyheads'],['One wish','ago']]
 const curve=line('M92 5Q78 47 8 26M21 21 6 25 16 38','0 0 98 48')
 scene.innerHTML=`<section class="scene zoom">
  <div class="filmGlow"></div>
  <div class="universe">
  <div class="world"></div><div class="into"></div>
  <button class="travel"></button>
  <div class="whisper">Go closer ${curve}</div>
  </div>
  <div class="cine">
   <div class="sceneNumber"><span></span><i></i> 04</div>
   <button class="cinTitle"><span></span>${expand}</button>
   <div class="stops">${map((i,m)=>`<button data-item="${i}" aria-label="Travel to ${m.caption}">${cuts[i]}</button>`)}</div>
   ${write()}
  </div>
 </section>`
 const root=$('.zoom'),world=$('.world'),into=$('.into'),portal=$('.travel'),label=$('.whisper'),hero=$('.cinTitle')
 let frame,progress=current,base=-1,holding=null,busy=false,tapTimer,skip=false
 const ratio=.223
 function layout(p){
 progress=p
 const from=Math.floor(p),part=p-from
 if(base!==from){
 base=from
 world.innerHTML=pic(from)
 into.innerHTML=from<N-1?pic(from+1):''
 const [x,y]=centers[from]||[.4,.4]
 root.style.setProperty('--cx',x*100+'%');root.style.setProperty('--cy',y*100+'%')
 root.classList.toggle('backwards',x>.5)
 into.hidden=from===N-1
 }
 root.classList.toggle('travelling',part>.002)
 const [cx,cy]=centers[from]||[.5,.5]
 const s=Math.pow(ratio,-part)
 const offset=(s-1)/(1-ratio)
 const apply=(el,x,y,scale)=>el.style.transform='translate('+(x*100)+'%,'+(y*100)+'%) scale('+scale+')'
 apply(world,(.5-cx)*offset,(.5-cy)*offset,s)
 apply(into,(cx-.5)*(s-offset),(cy-.5)*(s-offset),s*ratio)
 into.style.borderRadius=(50*clamp((1-part)*2))+'%'
 into.style.boxShadow='0 0 0 '+(6*(1-part))+'px #ffe8b7,0 0 0 '+(25*(1-part))+'px #ffc37a36,0 0 0 '+(28*(1-part))+'px #ffe7c396,0 0 '+(112*(1-part))+'px #ffbe72'
 }
 function settle(target,time=850){
 cancelAnimationFrame(frame)
 const start=progress,delta=target-start,t=performance.now()
 if(reduced()||Math.abs(delta)<.002){layout(target);busy=false;return}
 busy=true
 function step(now){
 const k=clamp((now-t)/time)
 layout(start+delta*(k*k*(3-2*k)))
 if(k<1)frame=requestAnimationFrame(step)
 else {layout(target);busy=false}
 }
 frame=requestAnimationFrame(step)
 }
 function change(i,prev){
 holding=null;clearTimeout(tapTimer)
 marks(root)
 $('.sceneNumber span').textContent=pad(i+1)
 $('.cinTitle>span').innerHTML=portions[i][0]+' <em>'+portions[i][1]+'</em>'
 hero.setAttribute('aria-label','Enlarge '+memory[i].caption)
 portal.hidden=label.hidden=i===N-1
 portal.setAttribute('aria-label',i===N-1?'End of the journey':'Go closer. '+memory[i+1].caption)
 if(prev===undefined){layout(i);return}
 settle(i,clamp(Math.abs(progress-i)*770,320,1430))
 animate(hero,[{opacity:.15,translate:'0 10px'},{opacity:1,translate:'0 0'}],530)
 }
 function next(){
 if(!busy&&current<N-1)select(current+1)
 }
 function hold(e){
 if(!e.isPrimary||e.button!==0||reduced()||busy||current===N-1)return
 const start=performance.now();skip=false
 holding={id:e.pointerId,time:start}
 portal.setPointerCapture(e.pointerId)
 tapTimer=setTimeout(()=>{
 if(!holding)return
 holding.held=true;rustle(.94,880,.13)
 const tick=t=>{
 if(!holding)return
 const f=clamp((t-start-170)/1000)
 layout(current+f*.999)
 if(f<1)frame=requestAnimationFrame(tick)
 else{holding=null;skip=true;select(current+1)}
 }
 frame=requestAnimationFrame(tick)
 },170)
 }
 function release(e){
 if(!holding||e.pointerId!==holding.id)return
 const wasHold=holding.held;holding=null;clearTimeout(tapTimer)
 if(!wasHold)return
 skip=true;cancelAnimationFrame(frame)
 if(e.type==='pointerup'&&progress-current>.36)select(current+1)
 else settle(current,360)
 }
 listen(portal,'pointerdown',hold)
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])listen(portal,ev,release)
 portal.onclick=next
 hero.onclick=()=>openPhoto()
 $$('.stops button').forEach((b,i)=>b.onclick=()=>i===current?openPhoto():select(i))
 const land=$('.universe')
 // A long hold moves the target before the finger lifts. Ignore its synthetic
 // click even if the browser retargets it to the new photograph.
 listen(land,'pointerdown',e=>{if(e.isPrimary)skip=false},{capture:true})
 listen(land,'click',e=>{
   if(skip&&e.detail){skip=false;e.preventDefault();e.stopImmediatePropagation()}
 },{capture:true})
 listen(land,'click',e=>{if(e.target===land&&!busy)openPhoto()})
 change(current)
 return {change,dispose(){cancelAnimationFrame(frame);clearTimeout(tapTimer)}}
}
