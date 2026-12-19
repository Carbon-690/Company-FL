const concepts=[tide,poem,porcelain,street,zoom]
$('#concepts').innerHTML=names.map((n,i)=>'<button data-mode="'+i+'"><b>'+pad(i+1)+'</b>'+n+'</button>').join('')
$('#choose').innerHTML=names.map((n,i)=>'<option value="'+i+'">'+pad(i+1)+' · '+n+'</option>').join('')
$('#brandmark').innerHTML=line('M12 11C-1-3 26-3 13 11C27-2 27 25 13 13C26 26-1 26 11 13C-2 26-2-2 12 11Z')
$('#backDesign').innerHTML=$('#vleft').innerHTML=left
$('#nextDesign').innerHTML=$('#vright').innerHTML=right
$('#hide').innerHTML=line('M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5')
$('#restore').innerHTML=line('M3 8h5V3m8 0v5h5m0 8h-5v5m-8 0v-5H3')
function bar(hidden){
 document.documentElement.classList.toggle('clean',hidden)
 $('#restore').hidden=!hidden
 $(hidden?'#restore':'#hide').focus({preventScroll:true})
}
$('#hide').onclick=()=>bar(true);$('#restore').onclick=()=>bar(false)
function muteIcon(){
 const b=$('#mute');b.innerHTML=line('M3 9h4l6-5v16l-6-5H3z'+(muted?'M17 10l5 5m0-5-5 5':'M17 8q4 4 0 8m3-11q6 7 0 14'))
 b.title=muted?'Enable music and sounds':'Mute music and sounds';b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',!muted)
}
$('#mute').onclick=()=>{
 muted=!muted;muteIcon()
 if(muted){piano.pause();ac?.suspend()}
 else{
 try{ac??=new (window.AudioContext||window.webkitAudioContext)();ac.resume();tone(587,.44)}catch{}
 piano.play().catch(()=>{})
 }
}
muteIcon()
document.addEventListener('visibilitychange',()=>{if(document.hidden){piano.pause();ac?.suspend()}else if(!muted){ac?.resume();piano.play().catch(()=>{})}})
$('#note p').textContent=gift.letter
$$('.x').forEach(x=>x.innerHTML=cross)
$$('[data-close]').forEach(x=>x.onclick=()=>x.closest('dialog').close())
for(const modal of [viewer,note]){
 modal.onclick=e=>{if(e.target===modal)modal.close()}
 modal.onclose=()=>{document.body.classList.remove('dialogOpen');active.resume?.()}
}
const modalState=new MutationObserver(()=>document.body.classList.toggle('dialogOpen',!!$('dialog[open]')))
for(const d of [viewer,note])modalState.observe(d,{attributes:true,attributeFilter:['open']})
$('#vleft').onclick=()=>select(current-1);$('#vright').onclick=()=>select(current+1)
let touch
viewer.addEventListener('touchstart',e=>touch=e.touches[0],{passive:true})
viewer.addEventListener('touchend',e=>{
 if(!touch)return
 let dx=e.changedTouches[0].clientX-touch.clientX
 if(Math.abs(dx)>Math.max(40,Math.abs(e.changedTouches[0].clientY-touch.clientY)))select(current-Math.sign(dx))
 touch=null
},{passive:true})
function show(i){
 if(!concepts[i])return
 active.dispose?.();controller?.abort();controller=new AbortController()
 design=i;current=last[i];active={}
 document.title=names[i]+' · Birthday Afterglow'
 $('#choose').value=i
 $$('[data-mode]').forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
 scene.replaceChildren()
 active=concepts[i]()
 $('.write',scene).onclick=()=>{rustle(.4,2200,.2);note.showModal();note.scrollTop=0}
 window.scrollTo(0,0);say(names[i]+'. '+memory[current].caption)
}
function switchTo(i){
 location.hash=ids[(i+names.length)%names.length]
}
$('#choose').onchange=e=>switchTo(+e.target.value)
$$('[data-mode]').forEach((b,i)=>b.onclick=()=>switchTo(i))
$('#backDesign').onclick=()=>switchTo(design-1);$('#nextDesign').onclick=()=>switchTo(design+1)
function route(){
 if(viewer.open)viewer.close()
 if(note.open)note.close()
 show(Math.max(0,ids.indexOf(location.hash.slice(1))))
}
window.addEventListener('hashchange',route)
document.addEventListener('keydown',e=>{
 if(note.open||e.altKey||e.ctrlKey||e.metaKey||e.target.tagName==='SELECT')return
 if(e.key==='Escape'&&!viewer.open){if(active.escape?.())return;if(!$('#restore').hidden)bar(false)}
 if(!viewer.open&&/^[1-5]$/.test(e.key))return switchTo(Number(e.key)-1)
 if(!['ArrowLeft','ArrowRight'].includes(e.key))return
 e.preventDefault();const d=e.key==='ArrowRight'?1:-1
 if(!viewer.open&&e.target.matches('[data-mode]')){
 const i=(design+d+5)%5;switchTo(i);$$('[data-mode]')[i].focus();return
 }
 if(!viewer.open&&active.step)active.step(d)
 else select(current+d)
})
if(new URLSearchParams(location.search).has('clean'))bar(true)
route()
