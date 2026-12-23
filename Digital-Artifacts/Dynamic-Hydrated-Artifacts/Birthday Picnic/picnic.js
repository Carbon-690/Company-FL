(() => {
'use strict'
const gift=window.frameElement?.storyData || window.storySample
const ageDigits=String(gift.age??'').trim().match(/^[0-9]{1,3}$/)?.[0]||''
const assets={cake:'assets/cake.webp',camera:'assets/camera.webp',flowers:'assets/poppies.webp'}
const $=(s,root=document)=>root.querySelector(s)
const $$=(s,root=document)=>[...root.querySelectorAll(s)]
const body=document.body, stage=$('#stage'), cover=$('#cover'), viewer=$('#viewer'), audio=$('#audio')
const memories=gift.memories, reduced=matchMedia('(prefers-reduced-motion:reduce)')
const icon=(name)=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>'
const clamp=(p,lo=0,hi=1)=>Math.max(lo,Math.min(hi,p))
const ease=x=>1-(1-x)**3
let scene='cover', epoch=0, photo=0, cake=0, chosen=0, busy=false, timers=[], ticking=0
const later=(fn,ms,keepDuration=false)=>{
  const id=setTimeout(fn,reduced.matches&&!keepDuration?Math.min(ms,65):ms)
  timers.push(id)
}
function tween(duration,update,done=()=>{}) {
  const key=epoch, start=performance.now()
  function frame(now){
    if(epoch!==key)return
    const t=reduced.matches?1:clamp((now-start)/duration)
    update(t)
    if(t<1) requestAnimationFrame(frame)
    else done()
  }
  requestAnimationFrame(frame)
}
function animate(el,frames,duration,opts={}) {
  if (!el.animate||reduced.matches) return
  return el.animate(frames,{duration,easing:'cubic-bezier(.22,.78,.3,1)',...opts})
}
function say(t){$('#live').textContent=t}
function focus(el){if(el)el.focus({preventScroll:true})}
function mode(next,light='day'){
  for(const timer of timers)clearTimeout(timer)
  timers=[];epoch++;busy=false
  if(viewer.open)viewer.close()
  sound.stopVoice();sound.quiet(next==='letter')
  scene=next;body.dataset.scene=next;body.dataset.light=light
  cover.hidden=next!=='cover';stage.hidden=!cover.hidden
  $('#back').hidden=!cover.hidden
  particles=[];stage.replaceChildren()
  if(!cover.hidden) $('#float').hidden=false
  if(!cover.hidden){fitCover();focus($('#greeting'))}
}
function title(el) {
  const h=el||$('h2',stage)
  if(h){h.tabIndex=-1;focus(h)}
}
function audioLabel(){
  const label=sound.enabled?'Mute sound':'Turn on sound'
  audio.innerHTML=icon(sound.enabled?'sound':'muted')
  audio.setAttribute('aria-label',label);audio.title=label
}
audio.onclick=()=>{sound.toggle();audioLabel();sound.play('tick')}
document.title='Happy birthday, '+gift.to+'!'
$('#who').textContent=gift.to+'!'
$('#sender').textContent='With love, '+gift.from
$('.salute').classList.toggle('extended',gift.to.length>7||gift.from.length>10)
function fitCover(){
  if(cover.hidden)return
  const name=$('.red-ink'), by=$('#sender')
  name.style.fontSize='';by.style.fontSize=''
  const w=$('#invitation').clientWidth
  for(const [el,max] of [[name,w*.83],[by,w*.62]]){
    const ratio=max/el.scrollWidth
    if(ratio<1) el.style.fontSize=parseFloat(getComputedStyle(el).fontSize)*ratio+'px'
  }
}
document.fonts.ready.then(fitCover)
window.addEventListener('resize',fitCover)
fitCover()

// Each particle has its own velocity and drag. Fireworks launch from the ground.
const canvas=$('#effects'), ctx=canvas.getContext('2d')
let W,H,particles=[],last=0
function resize(){
  const d=Math.min(window.devicePixelRatio||1,1.7)
  W=body.clientWidth;H=body.clientHeight
  canvas.width=W*d;canvas.height=H*d;ctx.setTransform(d,0,0,d,0,0)
}
resize();window.addEventListener('resize',resize)
const colors=['#f75a42','#ffeccc','#ffbf31','#ff9b87','#7bb5ff']
function scatter(x,y,kind='paper',count=38){
  if(reduced.matches)return
  wake()
  for(let i=0;i<count;i++){
    const a=Math.random()*Math.PI*2, r=(.5+Math.random()*.7)*Math.min(420,W*.59), fire=kind==='fire'
    particles.push({x,y,kind,v:Math.sin(a)*r-(fire?0:106),u:Math.cos(a)*r,
       age:0,life:.67+Math.random()*.83,s:fire?1.2+Math.random()*1.7:4+Math.random()*5,
       color:colors[i%5],angle:a})
  }
}
function fireHeart(x,y){
  const r=Math.min(W*.14,H*.086,94)/5.6
  for(let i=0;i<54;i++){
    const a=2*Math.PI*i/54
    const u=16*Math.sin(a)**3
    const v=-13*Math.cos(a)+5*Math.cos(2*a)+2*Math.cos(3*a)+Math.cos(4*a)
    particles.push({x,y,kind:'fire',v:r*v-17,u:r*u,age:0,life:1.12+Math.random()*.31,s:1.42,
      color:['#ff897a','#ffb2a1','#ffd974'][i%3],angle:a})
  }
}
function launch(x,y,heart=false){
  if (reduced.matches||particles.length>180||particles.filter(p=>p.kind==='rocket').length>2)return
  wake()
  const start=H*.89
  particles.push({kind:'rocket',heart,x,y:start,u:0,v:0,age:0,life:.56,s:2.4,color:'#ffe9a1',start,target:y,angle:0})
}
function draw(t){
  const dt=Math.min(.05,(t-last)/1000);last=t
  ctx.clearRect(0,0,W,H)
  const old=particles;particles=[]
  for(const p of old){
    p.age+=dt
    if(p.age>=p.life){
      if(p.kind==='rocket'&&scene==='end'){p.heart?fireHeart(p.x,p.target):scatter(p.x,p.target,'fire',45);sound.play('burst')}
      continue
    }
    const k=p.age/p.life,fire=p.kind==='fire',rocket=p.kind==='rocket'
    if(rocket) p.y=p.target+(p.start-p.target)*(1-k)**1.7
    else{
      const drag=Math.exp(-dt*(fire?2.6:1.5))
      p.u*=drag;p.v=p.v*drag+dt*(fire?123:555)
      p.x+=dt*p.u;p.y+=dt*p.v
    }
    ctx.save();ctx.translate(p.x,p.y)
    ctx.globalAlpha=rocket?1:clamp((1-k)*2.1)
    ctx.fillStyle=p.color
    if(fire||rocket){
      ctx.rotate(rocket?Math.PI/2:Math.atan2(p.v,p.u))
      ctx.fillStyle=p.color;ctx.shadowBlur=7;ctx.shadowColor=p.color
      ctx.beginPath();ctx.ellipse(0,0,rocket?7:p.s*(1+(1-k)**4*5),p.s,0,0,7);ctx.fill()
      ctx.globalAlpha*=.42
      ctx.fillRect(rocket?4:-17,-.5,16,1)
    }else{
      ctx.rotate(p.angle+p.age*6)
      ctx.fillRect(0,0,p.s,Math.sin(p.angle+p.age*11)*p.s*1.65)
    }
    ctx.restore();particles.push(p)
  }
  ticking=particles.length?requestAnimationFrame(draw):0
}
function wake(){
  if(!ticking){last=performance.now();ticking=requestAnimationFrame(draw)}
}
window.addEventListener('pointerdown',e=>{
  if(e.target.closest('button,a,dialog')||busy)return
  if(scene==='end'&&!viewer.open)launch(e.clientX,e.clientY,true)
  else if(scene==='cover')scatter(e.clientX,e.clientY,'fire',9)
})
function gesture(el,{start=()=>{},move=()=>{},finish,tap,cancel=()=>{}}){
  let p=null
  function reset(){
    if(!p)return
    p=null;cancel()
  }
  el.addEventListener('pointerdown',e=>{
    if(busy||p||e.button!==0||!e.isPrimary)return
    sound.begin()
    p={id:e.pointerId,x:e.clientX,y:e.clientY,delta:0}
    el.setPointerCapture(e.pointerId)
    start(e)
  })
  el.addEventListener('pointermove',e=>{
    if(!p||p.id!==e.pointerId)return
    const dx=e.clientX-p.x,dy=e.clientY-p.y
    p.delta=Math.max(p.delta,Math.hypot(dx,dy))
    if(p.delta>5)move(dx,dy,e)
  })
  el.addEventListener('pointerup',e=>{
    if(!p||p.id!==e.pointerId)return
    const {x,y,delta}=p;p=null
    const dx=e.clientX-x,dy=e.clientY-y
    if(delta<6&&Math.hypot(dx,dy)<7)tap()
    else finish(dx,dy)
  })
  for(const type of ['lostpointercapture','pointercancel']) el.addEventListener(type,reset)
  el.addEventListener('click',e=>{if(!e.detail&&!busy){sound.begin();tap()}})
  el.addEventListener('contextmenu',e=>e.preventDefault())
}
// Favourite photos are local to this play-through. The same stamp appears on
// the envelope and in the high resolution print.
let favourite=-1,bites=0
function makeStamp(host) {
  if(favourite<0)return
  const stamp=document.createElement('span')
  stamp.className='postage'
  stamp.innerHTML='<img alt="">'+icon('heart')
  const img=$('img',stamp)
  // The downloadable PNG includes this private photo on its stamp.
  img.crossOrigin='anonymous'
  img.src=memories[favourite].src
  img.alt='Your favourite memory'
  host.append(stamp)
}
function hearts(anchor,amount=8){
  if(reduced.matches)return
  const b=anchor.getBoundingClientRect()
  for(let i=0;i<amount;i++){
    const a=i*2.4, reach=(.52+Math.random()*.5)*Math.min(144,W*.27)
    const h=document.createElement('i')
    h.className='popped'
    h.ariaHidden=true
    h.innerHTML=icon('heart')
    h.style.cssText='left:'+(b.left+b.width*.5)+'px;top:'+(b.top+b.height*.48)+'px;color:'+['#d93224','#ff8369','#e83931','#ffb827'][i%4]
    body.append(h)
    const x=Math.sin(a)*reach,y=Math.cos(a)*reach*.66
    const anim=animate(h,[{transform:'scale(.2)'},{transform:'translate('+x*.9+'px,'+(y-21)+'px) rotate('+25*Math.sin(a)+'deg) scale('+(1+.35*Math.sin(a))+')',opacity:1,offset:.42},{transform:'translate('+x+'px,'+(y-108)+'px) rotate(-13deg) scale(.5)',opacity:0}],840+210*Math.random(),{easing:'ease-out'})
    if(anim)anim.onfinish=()=>h.remove()
    else h.remove()
  }
}
$('#balloon').onclick=()=>{
  sound.begin()
  const balloon=$('#balloon'), knot=$('#float')
  sound.play('pop');hearts(balloon,20)
  knot.hidden=true
  say('A shower of hearts!')
  later(()=>{
    knot.hidden=false
    animate(knot,[{translate:'0 46%',opacity:0},{translate:'0 -5%',opacity:1},{translate:'0 0'}],890)
  },1450,true)
}
function heartPrint(){
  if(busy||scene!=='album')return
  favourite=favourite===photo?-1:photo
  const liked=favourite===photo
  sound.play(liked?'stamp':'paper')
  const mark=$('#favourite')
  if(liked){
    hearts(mark,6)
    animate(mark,[{scale:'1.25'},{scale:'.87'},{scale:'1'}],320)
  }
  updateMark()
  say(liked?'This memory will be stamped on your final print.':'Stamp removed.')
}
function updateMark(){
  const marked=favourite===photo
  const b=$('#favourite')
  b.setAttribute('aria-pressed',marked)
  b.setAttribute('aria-label',marked?'Remove my favourite photo stamp':'Use this photo as my favourite stamp')
  b.title=b.getAttribute('aria-label')
  $('#heartNote').textContent=marked?'Saved for our last photo':(favourite<0?'Heart your favourite':'Pick this one instead')
  $$('#tabs button').forEach((n,i)=>{n.classList.toggle('marked',i===favourite)})
}


function reset(){
  favourite=-1;bites=0;photo=0;cake=0;chosen=0;particles=[]
  sound.reset();mode('cover')
}
$('#start').onclick=$('#paintedGift').onclick=()=>{
  sound.begin()
  parcel()
}
$('#back').onclick=()=>{
  sound.play('paper')
  if(scene==='parcel'||scene==='album'){mode('cover')}
  else if(scene==='cake'){if(memories.length)album();else{mode('cover')}}
  else if(scene==='envelope')birthdayCake()
  else if(scene==='letter')envelope()
  else if(scene==='poses')letter()
  else if(scene==='end')poses()
}
function closeViewer(){viewer.close()}
$('#closeViewer').onclick=closeViewer
viewer.addEventListener('click',e=>{if(e.target===viewer)closeViewer()})
function zoom(src,alt,note){
  const img=$('img',viewer)
  img.src=src;img.alt=alt
  $('p',viewer).textContent=note
  viewer.showModal();sound.play('paper')
}

// The ends of the ribbon lengthen as the two loops empty. Releasing a short pull
// leaves the knot where the recipient put it, ready for the next tug.
function parcel(){
  const anchor=$('#paintedGift').getBoundingClientRect()
  mode('parcel')
  stage.innerHTML=`
    <section class="scene parcel-scene">
      <div class="title"><h2>A little something<br><em>for you</em></h2></div>
      <button id="box" aria-label="Untie the ribbon">
        <img class="base" alt="" src="assets/box.webp">
        <div class="inside"><div class="treasure"><img alt=""><span></span></div></div>
        <img class="front" alt="" src="assets/box.webp">
        <img id="lid" alt="" src="assets/lid.webp">
        <svg id="bow" viewBox="0 0 420 350" aria-hidden="true">
          <defs>
            <linearGradient id="satin" x1="0" x2="0" y1="0" y2="1">
             <stop stop-color="#fffadc"/><stop offset=".26" stop-color="#ffedb8"/><stop offset=".52" stop-color="#fffae9"/><stop offset=".84" stop-color="#ffedb0"/><stop offset="1" stop-color="#d7954d"/>
            </linearGradient>
            <linearGradient id="silk" x1="0" x2="1" y1="0" y2=".22">
             <stop stop-color="#cf8641"/><stop offset=".15" stop-color="#fff1c2"/><stop offset=".46" stop-color="#fffbe6"/><stop offset=".88" stop-color="#f6c875"/><stop offset="1" stop-color="#ffebbc"/>
            </linearGradient>
          </defs>
          <path id="wrap" stroke-linecap="butt" d="M210 133L210.1 338" stroke="url(#silk)" stroke-width="53"/>
          <g id="ribbon" stroke-width="31" stroke="url(#satin)" stroke-linecap="butt">
          <path id="leftTail"/><path id="rightTail"/>
          <path id="leftLoop"/><path id="rightLoop"/>
          </g>
          <g id="knot">
           <path d="M190 116Q210 112 227 118Q237 136 225 156Q201 161 188 153Q197 133 190 116" fill="url(#silk)"/>
           <path d="M197 121Q202 133 195 151" stroke="#db9945" stroke-width="2"/>
          </g>
        </svg>
      </button>
      <div class="bottom"><button id="pull" class="hint">Pull the ribbon</button></div>
    </section>`
  const box=$('#box'), mark=$('#knot'), ribbon=$('#ribbon'), wrap=$('#wrap')
  $('.treasure img').src=memories.length?memories[photo].src:assets.cake
  const b=box.getBoundingClientRect()
  animate(box,[{transform:'translate('+(anchor.left+anchor.width/2-b.left-b.width/2)+'px,'+(anchor.top+anchor.height/2-b.top-b.height*.58)+'px) scale(.3) rotate(-8deg)'},{transform:'translateY(-4%) rotate(2deg)'},{transform:'none'}],695)
  sound.play('paper')
  let progress=0,was=0,orientation=1,lastSound=0
  function paint(v){
    progress=clamp(v)
    const a=progress, f=1-a*.99,stretch=a*orientation
    const x=210+stretch*48,y=136+a*7
    for(const s of [-1,1]){
      const side=s<0?'left':'right', l=s*f,le=s===orientation?a:a*.32
      $('#'+side+'Loop').setAttribute('d',`M${x} ${y} c${48*l} ${-48*f} ${111*l} ${-115*f} ${117*l} ${-61*f} S${x+48*l} ${y-6*f} ${x} ${y}`)
      $('#'+side+'Tail').setAttribute('d',`M${x} ${y} c${64*s} 8 ${67*s} ${104-117*le} ${(113+188*le)*s} ${99-113*le}`)
    }
    const k=clamp(1-a**3)
    mark.setAttribute('transform',`translate(${x} ${y}) scale(${k}) rotate(${stretch*36}) translate(-210 -136)`)
    ribbon.style.opacity=clamp((1-a)*6)
    wrap.setAttribute('d',`M${x} ${y}Q${210-stretch*42} ${183+23*a} 210.2 338`)
    wrap.setAttribute('stroke-width',53-a*10)
  }
  paint(0);title()
  function release(){
    if(busy)return
    busy=true
    const base=progress
    sound.play('pull')
    tween(420*(1-base)+90,p=>paint(base+(1-base)*ease(p)),()=>{
      sound.play('knot')
      animate(wrap,[{transform:'translateY(0)'},{transform:'translateY(95px) rotate(7deg)'},{transform:'translateY(210px) rotate(18deg)',opacity:0}],430,{fill:'forwards'})
      later(()=>{
        box.classList.add('unwrapped')
        sound.play('lid');scatter(W*.5,H*.48,'paper',62)
        animate($('#lid'),[{transform:'none'},{transform:'translate(-14%,-180%) rotate(-18deg)',offset:.38},{transform:'translate(-94%,100%) rotate(-71deg)',opacity:0}],840,{fill:'forwards'})
        later(()=>{memories.length?album(true):birthdayCake()},930)
      },240)
    })
  }
  gesture(box,{
    start(){was=progress;lastSound=-1},
    move(dx,dy){
      if(Math.abs(dx)>8)orientation=Math.sign(dx)
      paint(was+Math.hypot(dx,dy)/(.48*box.clientWidth))
      if(Math.abs(lastSound-progress)>.16){sound.play('pull');lastSound=progress}
    },
    finish(){if(progress>.78)release()},
    cancel(){if(progress>.7)paint(.65)},tap:release
  })
  $('#pull').onclick=release
}

function fitNote(){
  const note=$('.pos0 span')
  if(!note)return
  const card=note.parentElement
  const image=$('img',card)
  note.style.fontSize=''
  image.style.height=''
  let size=parseFloat(getComputedStyle(note).fontSize)
  while(note.scrollHeight>note.offsetHeight+1&&size>16)note.style.fontSize=Math.max(16,size-=.5)+'px'
  const overflow=note.scrollHeight-note.offsetHeight
  if(overflow>1 && getComputedStyle(card).display==='flex'){
    image.style.height=Math.max(image.offsetWidth*.66,image.offsetHeight-overflow-4)+'px'
  }
}
window.addEventListener('resize',fitNote)
function album(rise=false){
  if(!memories.length)return birthdayCake()
  mode('album')
  stage.innerHTML=`<section class="album scene">
    <div class="title"><h2>A few reasons<br><em>I love you</em></h2></div>
    <div id="stack"><div id="prints"></div><button id="favourite" aria-pressed="false">${icon('heart')}</button></div>
    <div class="albumNav bottom"><button id="heartNote"></button><div id="tabs" aria-label="Choose a memory"></div><button class="hint" id="advance"></button></div>
  </section>`
  if(memories.length===1)$('.album h2').innerHTML='Something I <em>love</em>'
  $('#favourite').onclick=$('#heartNote').onclick=heartPrint
  memories.forEach((m,i)=>{
    const dot=document.createElement('button')
    dot.setAttribute('aria-label','Memory '+(i+1)+' of '+memories.length)
    dot.onclick=()=>{if(i!==photo&&!busy)turn(i)}
    $('#tabs').append(dot)
  })
  function drawPhotos(){
    const stack=$('#prints')
    stack.replaceChildren()
    for(let i=Math.min(memories.length-1,photo+2);i>=photo;i--){
      const m=memories[i], card=document.createElement(i===photo?'button':'div')
      card.className='print pos'+(i-photo)
      card.innerHTML='<img alt=""><span></span>'
      $('img',card).src=m.src;$('span',card).textContent=m.note
      if(!m.note)card.classList.add('silent')
      if(i!==photo) card.setAttribute('aria-hidden',true)
      else{
        $('img',card).alt=m.alt||'Photo '+(i+1)
        card.setAttribute('aria-label','Enlarge memory '+(i+1)+'. '+(m.alt||'')+' '+m.note)
      }
      stack.append(card)
    }
    const last=photo===memories.length-1, card=$('.pos0')
    fitNote();updateMark()
    $('#advance').innerHTML=last?icon('cakeIcon')+'Cake time':(photo===0?'Swipe left':'Next photo')
    $$('#tabs button').forEach((b,i)=>b.setAttribute('aria-pressed',i===photo))
    $('#tabs').hidden=memories.length<2
    const tag=$('#favourite')
    tag.style.opacity=''
    let pulled=false
    const home=()=>{tag.style.opacity='';pulled=false;card.style.transition='transform .29s var(--easing)';card.style.transform=''}
    gesture(card,{
      start(){card.style.transition='none'},
      move(dx,dy){
        if(!pulled){pulled=true;sound.play('paper')}
        tag.style.opacity=1-clamp(Math.abs(dx)/50)
        card.style.transform='translate('+dx+'px,'+clamp(dy,-35,35)+'px) rotate('+clamp(dx/13-2,-23,23)+'deg)'
      },
      finish(dx){
        if(Math.abs(dx)<card.offsetWidth*.18)return home()
        if(dx>0&&photo===0)return turn(1,1)
        turn(photo+(dx<0?1:-1))
      },cancel:home,
      tap(){const m=memories[photo];zoom(m.src,m.alt,m.note)}
    })
    if(rise){
      animate($('#stack'),[{transform:'translateY(22%) scale(.72)'},{transform:'translateY(-3%) rotate(-4deg)'},{transform:'none'}],500)
      rise=false
    }
    say('Memory '+(photo+1)+' of '+memories.length+'. '+memories[photo].note)
  }
  function turn(target,direction){
    if(busy||target<0)return
    busy=true;sound.play('paper')
    const card=$('.pos0'), s=direction||(target>photo?-1:1)
    $('#favourite').style.opacity='0'
    const end='translate('+s*115+'%,6%) rotate('+s*22+'deg)'
    const focusPhoto=card.matches(':focus-visible')
    animate(card,[{transform:getComputedStyle(card).transform},{transform:end,opacity:0}],330,{fill:'forwards'})
    if($('.pos1'))animate($('.pos1'),[{transform:'rotate(5deg)'},{transform:'rotate(-2deg)'}],355)
    later(()=>{
      if(target>=memories.length)return birthdayCake()
      photo=target;busy=false;drawPhotos()
      if(s===1)animate($('.pos0'),[{transform:'translateX(-85%) rotate(-12deg)',opacity:0},{transform:'rotate(-2deg)',opacity:1}],290)
      if(focusPhoto)focus($('.pos0'))
    },307)
  }
  gesture($('#advance'),{
    tap(){turn(photo+1)},
    finish(dx){if(Math.abs(dx)>18)turn(dx>0&&photo>0?photo-1:photo+1)}
  })
  drawPhotos();title()
}
document.addEventListener('keydown',e=>{
  if(viewer.open||scene!=='album'||busy)return
  if(e.key==='ArrowRight')$('#advance').click()
  if(e.key==='ArrowLeft'&&photo>0)$$('#tabs button')[photo-1].click()
})

// Project the painted sponge and berries onto a vertical cut face. The inner
// corner of the cake is shaded, while the slice catches the light.
function filling(ctx,art,[x,y],[u,v],inside){
  ctx.save()
  ctx.transform(u-x,v-y,0,209,x,y)
  ctx.drawImage(art,378,354,334,209,0,0,1,1)
  const shade=ctx.createLinearGradient(0,0,1,0)
  shade.addColorStop(0,inside?'#451407bd':'#8f42142b')
  shade.addColorStop(1,inside?'#88290926':'#ffe38515')
  ctx.fillStyle=shade;ctx.fillRect(0,0,1,1)
  ctx.restore()
}

// All coordinates follow the centre strawberry in cake.webp (1090 × 614).
function drawCut(canvas,art,score,open){
  const ctx=canvas.getContext('2d')
  ctx.clearRect(0,0,canvas.width,canvas.height)
  const cut=new Path2D('M450 564 V355 L545 165 L640 355 V564')
  ctx.save()
  if(!open){
    ctx.strokeStyle='#85371ec4';ctx.lineWidth=4;ctx.lineJoin='round'
    ctx.beginPath();ctx.rect(440,160,210,410*score);ctx.clip()
    ctx.stroke(cut)
  }else{
    cut.quadraticCurveTo(545,590,450,564)
    ctx.clip(cut)
    const shade=ctx.createLinearGradient(0,370,0,580)
    shade.addColorStop(0,'#642808ed');shade.addColorStop(1,'#ae501600')
    ctx.drawImage(art,460,576,170,16,440,370,210,210)
    ctx.fillStyle=shade;ctx.fillRect(445,160,200,420)
    filling(ctx,art,[545,165],[450,355],true)
    filling(ctx,art,[545,165],[640,355],true)
  }
  ctx.restore()
}

function drawPiece(canvas,art,move,turn=0){
  const ctx=canvas.getContext('2d')
  ctx.clearRect(0,0,canvas.width,canvas.height)
  if(!move)return
  const depth=209
  const front=new Path2D('M450 354 H640 V564 Q545 581 450 564 Z')
  // Turn the piece about its front edge while pulling it forward. Vertical
  // edges stay upright and the two sides meet the frosting without a seam.
  const angle=1.04*move+.81*turn, c=Math.cos(angle), s=Math.sin(angle), tilt=.55
  const x=545+298*move+27*turn, y=355+105*move
  const a=[x-190*s/tilt,y-190*c], l=[x-95*c,y+95*s*tilt], r=[x+95*c,y-95*s*tilt]
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(a[0],a[1]+depth)
  ctx.lineTo(l[0],l[1]+depth)
  ctx.lineTo(r[0],r[1]+depth)
  ctx.closePath()
  ctx.shadowColor='#692911a6';ctx.shadowBlur=16;ctx.shadowOffsetY=9
  ctx.fillStyle='#713418';ctx.fill()
  ctx.restore()

  if(a[0]<l[0])filling(ctx,art,a,l,false)
  ctx.save()
  ctx.translate(x,y)
  ctx.transform(c,-s*tilt,s/tilt,c,0,0)
  ctx.translate(-545,-355)
  ctx.clip(new Path2D('M545 165 L641 356 H449 Z'))
  ctx.drawImage(art,0,0)
  ctx.restore()
  if(c<=0)return
  ctx.save()
  ctx.translate(x,y)
  ctx.transform(c,-s*tilt,0,1,0,0)
  ctx.translate(-545,-355)
  ctx.clip(front)
  ctx.drawImage(art,0,0)
  ctx.restore()
}

function birthdayCake(){
  mode('cake',cake===0?'day':'night')
  stage.innerHTML=`
    <section class="scene cakeScene">
      <div class="title"><h2 id="cakeTitle"></h2><p id="sub"></p></div>
      <button id="cake">
        <div id="serving" hidden>
          <div id="dish"><span id="jam" hidden></span></div>
          <canvas id="wedge" width="900" height="600" aria-hidden="true"></canvas>
        </div>
        <div id="pastry">
          <div id="remaining">
            <img class="whole" src="${assets.cake}" alt="A strawberry and cream layer cake">
            <canvas id="cut" width="1090" height="614" aria-hidden="true"></canvas>
          </div>
          <canvas id="piece" width="1090" height="768" aria-hidden="true"></canvas>
          <div id="candles"></div>
        </div>
      </button>
      <div class="bottom"><button class="hint" id="cakeAction"></button></div>
    </section>`
  const board=$('#cake'), holder=$('#candles'), h=$('#cakeTitle'), action=$('#cakeAction')
  const cut=$('#cut'), piece=$('#piece'), pastry=$('#pastry'), whole=$('.whole')
  // The first bite unlocks the letter. Every bite reveals a little more
  // of the monogram on the plate, even after leaving and coming back.
  const serving=$('#serving'), wedge=$('#wedge'), sliceArt=new Image()
  sliceArt.src='assets/shortcake.webp'
  const jam=$('#jam')
  const first=name=>Array.from(name.trim())[0]||''
  jam.textContent=first(gift.from)+' ♡ '+first(gift.to)
  let served=false
  function snack(){
    const ctx=wedge.getContext('2d')
    ctx.clearRect(0,0,900,600)
    if(!sliceArt.naturalWidth||bites===3)return
    ctx.save()
    if(bites){
      // Three scalloped cuts across the sponge and cream.
      const x=bites===1?261:532
      ctx.beginPath();ctx.moveTo(x+60,0)
      ctx.bezierCurveTo(x+137,52,x+112,127,x+49,174)
      ctx.bezierCurveTo(x+113,184,x+95,266,x+48,293)
      ctx.bezierCurveTo(x+125,331,x+103,417,x+55,435)
      ctx.bezierCurveTo(x+113,459,x+103,559,x+10,600)
      ctx.lineTo(900,600);ctx.lineTo(900,0);ctx.closePath();ctx.clip()
    }
    ctx.drawImage(sliceArt,0,0,900,600)
    ctx.restore()
  }
  sliceArt.onload=snack
  function showBites(){
    if(!served)return
    snack()
    h.textContent=['Try a bite','One more?','Last bite’s yours','Worth every crumb'][bites]
    $('#sub').hidden=bites>0
    $('#sub').textContent=bites?'':'Tap the slice'
    board.setAttribute('aria-label',bites===3?'Open the letter':'Take a bite of the strawberry cake')
    serving.dataset.bites=bites
    jam.hidden=bites===0
    const message={0:'Tap the slice.',1:'You can open your letter now.',3:'Your initials are on the plate.'}[bites]
    say(message?h.textContent+'. '+message:h.textContent)
  }
  function serve(){
    served=true
    pastry.hidden=true
    serving.hidden=false
    showBites()
    sound.play('dish')
  }
  function nibble(){
    if(!served)return
    if(bites===3)return all()
    const direction=bites++
    action.disabled=false
    sound.play('nibble')
    showBites()
    animate(wedge,[{transform:'scale(1.04)'},{transform:'scale(.96)'},{transform:'none'}],260)
    for(let i=0;i<8&&!reduced.matches;i++){
      const crumb=document.createElement('i')
      crumb.className='crumb'
      crumb.style.left=(26+direction*21+Math.random()*14)+'%'
      crumb.style.background=['#c57128','#ffebb0','#d19253','#be3824'][i%4]
      serving.append(crumb)
      const dx=32-Math.random()*64
      const drop=animate(crumb,[{transform:'none'},{transform:'translate('+dx*.55+'px,-17px) rotate(40deg)',offset:.3},{transform:'translate('+dx+'px,'+(23+Math.random()*34)+'px) rotate(111deg) scale(.66)'}],457+Math.random()*130,{easing:'ease-in',fill:'forwards'})
      if(drop)drop.onfinish=()=>crumb.remove()
      else crumb.remove()
    }
    if(bites===3){hearts(jam,6);animate(jam,[{scale:'.8'},{scale:'1.11'},{scale:'1'}],510)}
  }

  // The Story font holds the 0–9 shapes. Each occurrence gets an independent wick.
  const sticks=ageDigits?[...ageDigits]:['','','','']
  const single=sticks.length===1
  holder.className=ageDigits?'numbered':''
  for(const digit of sticks){
    const candle=document.createElement('span')
    candle.className='candle'
    candle.innerHTML='<i class="wick"><b class="flame"></b><u></u></i><strong></strong>'
    $('strong',candle).textContent=digit
    holder.append(candle)
  }
  const sticksEls=$$('.candle',holder)
  let length=0,lastRustle=0,dragMode=cake
  function state(){
    const words=[
      ['Birthday cake',single?'Light the candle':'Light the candles',single?'Tap the wick':'Tap the wicks or swipe across'],
      ['Make a wish',single?'Blow it out':'Blow them out',single?'Brush the flame away':'Brush the flames away'],
      ['First slice is yours','Take a slice','Pull down through the cake'],
      ['You get the strawberry','A letter for you','']
    ][cake]
    h.textContent=words[0]
    $('#sub').textContent=words[2]
    $('#sub').hidden=!words[2]
    board.setAttribute('aria-label',words[1])
    action.innerHTML=(cake===3?icon('mail'):'')+words[1]
    action.disabled=cake===3&&bites===0
    board.dataset.step=cake
    if(cake===2)setSlice(0)
    if(cake>=2)holder.classList.add('remove')
    if(cake===1)sticksEls.forEach(c=>c.classList.add('lit'))
    say(h.textContent+'. '+words[2])
  }
  function lightOne(c){
    if(cake!==0||c.classList.contains('lit')) return
    sound.play('light')
    c.classList.add('lit')
    if(sticksEls.every(a=>a.classList.contains('lit'))){
      cake=1;state();body.dataset.light='night';sound.birthday()
    }
  }
  function blowOne(c){
    if(cake!==1||!c.classList.contains('lit'))return
    c.classList.remove('lit');c.classList.add('out');sound.play('puff')
    if(sticksEls.every(a=>a.classList.contains('out'))){
      busy=true
      scatter(W*.5,H*.32,'paper',46)
      later(()=>{cake=2;state();busy=false},920)
    }
  }
  function all(){
    if(busy)return
    const step=cake
    if(cake===3){
      if(bites===0)return
      busy=true;sound.play('dish')
      animate(board,[{transform:'none'},{transform:'translateX(-8%)'},{transform:'translate(120vw,10%) rotate(10deg)'}],575,{fill:'forwards',easing:'ease-in'})
      later(envelope,510)
      return
    }
    if(cake===2)return finishSlice()
    busy=true
    if(step===1)sound.play('wind')
    sticksEls.forEach((c,i)=>later(()=>{
      if(i===sticksEls.length-1)busy=false
      if(step===0) lightOne(c)
      else blowOne(c)
    },i*142))
  }
  let lifted=false
  function setSlice(v){
    length=clamp(v)
    const score=clamp(length/.38)
    const move=whole.naturalWidth?clamp((length-.38)/.62):0
    if(!move||!lifted)drawCut(cut,whole,score,move>0)
    if(move||lifted)drawPiece(piece,whole,move)
    lifted=move>0
    // Keep the extended piece above the action, including in landscape.
    pastry.style.transform='translateY('+(-11*move)+'%)'
  }
  whole.onload=()=>{if(cake===2)setSlice(length)}
  function finishSlice(){
    if(busy)return
    busy=true
    const from=length
    sound.play('slice')
    tween(Math.max(1,620*(1-from)),p=>setSlice(from+(1-from)*ease(p)),()=>{
      sound.play('dish')
      cake=3;state();busy=false
      if(reduced.matches)return serve()
      // Keep the wedge in view as the large platter leaves and the dessert
      // plate slides underneath.
      later(()=>{
        if(busy)return
        serving.hidden=false
        snack()
        animate($('#remaining'),[{transform:'none'},{transform:'translateX(-110vw)'}],480,{fill:'forwards',easing:'ease-in'})
        animate(serving,[{transform:'translate(115%,10%) scale(.65)'},{transform:'none'}],520,{easing:'ease-in-out'})
        // Turn the cut side towards the viewer before revealing the close-up.
        wedge.style.opacity=0
        tween(740,p=>{
          const turn=clamp((p-.3)/.63)
          const t=turn*turn*(3-2*turn)
          if(t>0&&whole.naturalWidth)drawPiece(piece,whole,1,t)
          piece.style.transform='translate('+(-16*t)+'%,'+(-33*t)+'%) scale('+(1+.82*t)+','+(1+.27*t)+')'
          // Keep one layer opaque so the plate never shows through the sponge.
          wedge.style.opacity=clamp((p-.86)/.07)
          piece.style.opacity=1-clamp((p-.93)/.07)
        },()=>{if(!busy)serve()})
      },440)
    })
  }
  function underFinger(clientX){
    if(cake!==dragMode||cake>=2)return
    const touch=sticksEls.map(c=>{const r=c.getBoundingClientRect();return {c,d:Math.abs(clientX-r.left-r.width/2),w:r.width}})
    const match=touch.sort((a,b)=>a.d-b.d)[0]
    if(match.d<Math.max(26,match.w*.83)){
      if(cake===0)lightOne(match.c)
      else blowOne(match.c)
    }
  }
  let origin=0,initialX=0,lastX=0
  gesture(board,{
    start(e){origin=length;initialX=lastX=e.clientX;dragMode=cake},
    move(dx,dy,e){
      if(dragMode!==cake||busy)return
      if(cake===2){
        setSlice(origin+dy/(board.clientWidth*.33))
        if(Math.abs(lastRustle-length)>.22){lastRustle=length;sound.play('slice')}
      }else if(cake<2){
        if(dragMode===1&&initialX===lastX)sound.play('wind')
        const steps=clamp(Math.ceil(Math.abs(e.clientX-lastX)/10),1,80)
        for(let i=0;i<=steps;i++)underFinger(lastX+(e.clientX-lastX)*i/steps)
        lastX=e.clientX
      }
    },
    finish(dx,dy){
      if(cake===2&&dragMode===2&&lifted)finishSlice()
      if(cake===3&&served&&dragMode===3&&Math.hypot(dx,dy)>22)nibble()
    },
    tap(){
      if(cake!==dragMode||busy)return
      if(cake===3){
        if(served)nibble()
        return
      }
      if(cake>=2 || !Number.isFinite(initialX))return all()
      const before=cake===0?$$('.lit').length:$$('.out').length
      underFinger(initialX)
      if(cake===dragMode&&before===(cake===0?$$('.lit').length:$$('.out').length))all()
    }
  })
  board.addEventListener('click',e=>{if(!e.detail){dragMode=cake;initialX=NaN}},true)
  action.onclick=all
  state();title()
  if(cake===3)serve()
  animate(board,[{transform:'translate(-95vw,4%) rotate(-11deg)'},{transform:'translate(3%,0)'},{transform:'none'}],700)
  later(()=>sound.play('dish'),475)
}

function envelope(){
  mode('envelope','night')
  stage.innerHTML=`<section class="scene mailScene">
    <div class="title"><h2>For <em id="address"></em></h2></div>
    <button id="envelope" aria-label="Break the seal and open the letter">
      <span class="lining"></span><span class="flap"></span>
      <span class="sheet"><b></b></span><span class="pocket"></span>
      <span class="seal">${icon('heart')}</span>
    </button>
    <div class="bottom"><button class="hint" id="read">Break the seal</button></div>
  </section>`
  $('#address').textContent=gift.to
  $('.sheet b').textContent=gift.greeting||gift.to
  const env=$('#envelope')
  makeStamp(env)
  if(favourite>=0) {
    // A little press seats the stamp on the envelope as it arrives.
    const mark=$('.postage',env)
    animate(mark,[{scale:'1.65',translate:'65% -90%',opacity:0},{scale:'1.15',translate:'5% -16%',opacity:1},{scale:'.95'},{scale:'1'}],450,{delay:475,fill:'backwards'})
    later(()=>{if(!busy&&!broken)sound.play('stamp')},802)
  }
  title()
  sound.play('paper')
  animate(env,[{transform:'translateY(85vh) rotate(19deg)'},{transform:'rotate(-5deg)'}],720)
  const flap=$('.flap'), seal=$('.seal'), sheet=$('.sheet')
  let pulled=0,atStart=0,broken=false
  function lift(v){
    pulled=clamp(v)
    const opening=clamp((pulled-.13)/.53), out=clamp((pulled-.62)/.38)
    if(pulled>=.08&&!broken){
      broken=true
      sound.play('seal')
      if(favourite>=0)animate($('.postage'),[{rotate:'-6deg'},{rotate:'10deg'},{rotate:'0deg'}],300)
    }
    if(pulled>=.22&&!env.classList.contains('opening')){
      env.classList.add('opening');sound.play('paper')
    }
    if(out>0&&!sheet.dataset.out){sheet.dataset.out='1';sound.play('paper')}
    seal.style.opacity=1-clamp((pulled-.09)*5.6)
    seal.style.transform='translate(50%,'+(-39-pulled*317)+'%) rotate('+pulled*65+'deg)'
    flap.style.transform='perspective(820px) rotateX('+opening*180+'deg)'
    flap.style.zIndex=opening<.5?2:0
    sheet.style.transform='translateY('+(-68*out)+'%)'
    $('.mailScene .title').style.opacity=1-clamp(opening*2)
    $('#read').textContent=pulled<.08?'Lift the seal':pulled<.6?'Open the envelope':'Read your letter'
  }
  function unfold(){
    if(busy)return
    const from=pulled
    busy=true
    tween((1-from)*1170+85,p=>lift(from+(1-from)*p),()=>later(()=>letter(true),105))
  }
  gesture(env,{
    start(){atStart=pulled},
    move(dx,dy){lift(Math.max(broken?.08:0,atStart+(-dy+Math.abs(dx)*.12)/(env.offsetHeight*.81)))},
    cancel(){if(!broken)lift(0)},
    finish(){if(pulled>=.59)unfold();else if(!broken)lift(0)},
    tap:unfold
  })
  $('#read').onclick=unfold
  lift(0)

}
function letter(unfold=false){
  mode('letter','night')
  stage.innerHTML=`<div class="reading">
    <article id="letter">
      <img class="flowers" src="${assets.flowers}" alt="">
      <h2 id="dear"></h2>
      <div id="bodyText"></div>
      <p id="sign"></p>
      <p id="signature"></p>
      <p id="ps"></p>
      <div id="letterActions">
        <button class="ivory" id="voice" hidden>Play voice note</button>
        <button class="action" id="lastFrame">${icon('camera')}One last photo</button>
      </div>
    </article>
  </div>`
  $('#dear').textContent=gift.greeting||gift.to+','
  $('#bodyText').textContent=gift.letter
  $('#sign').textContent=gift.sign
  $('#sign').hidden=!gift.sign
  $('#signature').textContent=gift.from
  $('#signature').insertAdjacentHTML('beforeend',icon('heart'))
  if(gift.ps) $('#ps').textContent='P.S. '+gift.ps
  else $('#ps').hidden=true
  const voice=$('#voice')
  voice.hidden=!gift.voice
  voice.onclick=async()=>{
    if(!sound.enabled){sound.toggle();audioLabel()}
    try{await sound.message(gift.voice,playing=>{voice.textContent=playing?'Pause voice note':'Play voice note'})}
    catch{voice.textContent='Audio unavailable';voice.disabled=true}
  }
  $('#lastFrame').onclick=poses
  if(unfold)animate($('#letter'),[{transform:'translateY(30%) rotate(-5deg) scale(.73)'},{transform:'none'}],520)
  title()
}

const illustrations=[
  ['Cake fight','assets/pose-0.webp','Both of us laughing with frosting on our noses.'],
  ['Slow dance','assets/pose-1.webp','Dancing under the string lights.'],
  ['Cheek kiss','assets/pose-2.webp','A little kiss on the cheek.'],
  ['Stargazing','assets/pose-3.webp','Our shoulders touching under the stars.']
]
function cameraPictures(){
  const choices=[]
  illustrations.forEach((art,i)=>{
    const choice=gift.poses?.[i]
    if(choice==='')return
    const memory=memories[Number(choice)-1]
    if(memory)choices.push(['Photo '+(choices.length+1),memory.src,memory.alt])
    else if(choice?.startsWith('art:'))choices.push(illustrations[Number(choice.slice(4))])
    else choices.push(art)
  })
  return choices.length?choices:illustrations
}
let pictures=cameraPictures()
function poses(){
  mode('poses','night')
  stage.innerHTML=`<section class="scene poseScene">
    <div class="title"><h2>One last <em>photo</em></h2><p>Pick a pose, then tap the camera</p></div>
    <button class="camera" id="take">
      <img src="${assets.camera}" alt="Instant camera">
      <span id="lens"><img alt=""><b id="count" role="status"></b></span>
      <span id="press"></span>
    </button>
    <div class="bottom" id="choices" role="group" aria-label="Pick a pose"></div>
  </section>`
  $('#choices').style.setProperty('--poses',pictures.length)
  if(pictures.length===1){
    $('.poseScene .title p').textContent='Tap the camera to take your photo'
    $('#choices').setAttribute('aria-label','Your photo')
  }
  const camera=$('#take'), lens=$('#lens img')
  function select(i,click=true){
    if(busy)return
    const old=chosen
    chosen=(i+pictures.length)%pictures.length
    const [name,src]=pictures[chosen]
    lens.src=src
    lens.style.translate=''
    camera.setAttribute('aria-label','Take photo. '+name+'.')
    $$('.choice').forEach((b,n)=>{
      b.setAttribute('aria-pressed',n===chosen)
      b.classList.toggle('picked',n===chosen)
    })
    if(click){
      sound.play('dial')
      say(name+' selected. Tap the camera to take the photo.')
      animate(lens,[{transform:'translateX('+(old>chosen?-65:65)+'%)',opacity:.3},{transform:'none',opacity:1}],320)
      animate($('#lens'),[{scale:'.88'},{scale:'1.04'},{scale:'1'}],350)
    }
  }
  pictures.forEach(([name,src],i)=>{
    const button=document.createElement('button')
    button.className='choice'
    button.innerHTML='<img alt=""><span></span>'
    $('img',button).src=src
    $('span',button).textContent=name
    button.setAttribute('aria-label',name)
    button.onclick=()=>select(i)
    $('#choices').append(button)
  })
  select(chosen,false)
  camera.onkeydown=e=>{
    if(e.key==='ArrowRight')select(chosen+1)
    if(e.key==='ArrowLeft')select(chosen-1)
  }
  gesture(camera,{
    move(dx){lens.style.translate=clamp(dx*.42,-46,46)+'px'},
    cancel(){lens.style.translate=''},
    finish(dx){
      if(Math.abs(dx)>camera.offsetWidth*.12)select(chosen+(dx<0?1:-1))
      else lens.style.translate=''
    },
    tap(){shoot(chosen)}
  })
  title()
  sound.play('tick')
  animate(camera,[{transform:'translateY(75vh) rotate(12deg)'},{transform:'none'}],630)
}

function shoot(i){
  if(busy)return
  chosen=i;busy=true
  $('#take').classList.add('shooting')
  animate($('#press'),[{scale:'1'},{scale:'.75'},{scale:'1'}],220)
  sound.play('dial')
  $$('.choice').forEach((b,n)=>{b.disabled=true;b.classList.toggle('picked',n===i)})
  let n=3
  function count(){
    if(n===0||reduced.matches){
      sound.play('shutter')
      animate($('#flash'),[{opacity:.54},{opacity:0}],400)
      $('#count').textContent=''
      return later(()=>end(true),150)
    }
    $('#count').textContent=n--
    sound.play('count')
    animate($('#count'),[{transform:'scale(1.3)'},{transform:'scale(.84)'}],505)
    later(count,605)
  }
  count()
}
function end(printing=false){
  mode('end','night')
  stage.innerHTML=`<section class="scene endScene">
    <div class="title"><h2>Happy birthday, <em id="lastName"></em></h2></div>
    <div id="output">
      <div class="machine"><img src="${assets.camera}" alt=""></div>
      <div class="slot">
        <button id="souvenir" aria-label="Enlarge the birthday photo">
          <img alt=""><span id="caption"></span><span id="initials"></span>
        </button>
        <button id="ticket" hidden><canvas></canvas></button>
        <button id="peek" hidden aria-label="Discover the back of the photo"><svg aria-hidden="true"><use href="#heart"/></svg></button>
      </div>
    </div>
    <div class="bottom lastButtons">
      <div><button id="save" class="action">${icon('download')}Save photo</button></div>
      <div><button class="ivory" id="retake">Another pose</button><button class="ivory" id="replay">Replay</button></div>
    </div>
  </section>`
  const [,src,alt]=pictures[chosen]
  $('#lastName').textContent=gift.to+'!'

  $('#caption').textContent=gift.caption
  $('#caption').hidden=!gift.caption
  $('#initials').textContent=gift.from+'  +  '+gift.to
  if(gift.caption.length>32||gift.from.length+gift.to.length>24)$('#souvenir').classList.add('extra')
  const photo=$('#souvenir img')
  // Like the stamp, a personal pose is read back into the saved PNG.
  photo.crossOrigin='anonymous'
  photo.alt=alt;photo.src=src
  $('#souvenir').onclick=()=>zoom(src,alt,gift.caption)
  makeStamp($('#souvenir'))
  const ticketReady=prepareTicket()
  $('#save').onclick=async()=>{if(!busy){await ticketReady;if(scene==='end')savePhoto()}}
  if(pictures.length===1)$('#retake').textContent='Retake photo'
  $('#retake').onclick=poses
  $('#replay').onclick=reset
  if(printing&&!reduced.matches){
    const output=$('#output')
    output.classList.add('develop')
    sound.play('print')
    later(()=>output.classList.remove('develop'),1900)
    later(()=>launch(.16*W,.21*H,true),900)
    later(()=>launch(.84*W,.24*H),1360)

  }
  title()
}
// The reverse of the final print is an optional, independently savable date ticket.
function prepareTicket(){
  const paper=$('#ticket'), print=$('#souvenir'), peek=$('#peek')
  if(!gift.ticketTitle){
    paper.remove();peek.remove();return
  }
  const art=new Image()
  art.src=gift.ticketArt==='bus'?'assets/bus.webp':gift.ticketArt==='camera'?assets.camera:assets.flowers
  const label=gift.ticketTitle+'. '+gift.ticketNote
  paper.setAttribute('aria-label',label+' Turn back to photo.')
  const c=$('canvas',paper).getContext('2d')
  c.canvas.width=1500;c.canvas.height=1950
  function paintTicket(){
    c.fillStyle='#fff6de';c.fillRect(0,0,1500,1950)
    const blue='#1c3659',red='#c23927'
    c.textAlign='center';c.textBaseline='middle'
    c.strokeStyle=blue
    c.lineWidth=10;c.strokeRect(57,57,1386,1836)
    c.lineWidth=2;c.strokeRect(77,77,1346,1796)
    function line(txt,y,sz,color,font='Pen'){
      do {c.font=(font==='Story'?'800 ':'700 ')+sz--+'px '+font} while(c.measureText(txt).width>1220&&sz>26)
      c.fillStyle=color;c.fillText(txt,750,y,1220)
    }
    line('A date for two',202,103,red)
    c.save()
    c.beginPath()
    c.roundRect(127,313,1246,672,30);c.clip()
    const scale=gift.ticketArt==='bus'?Math.max(1246/art.width,672/art.height):Math.min(1246/art.width,661/art.height)
    const w=art.width*scale,h=art.height*scale
    if(w&&h)c.drawImage(art,750-w/2,650-h/2,w,h)
    c.restore()
    line(gift.ticketTitle,1120,124,blue,'Story')
    const words=gift.ticketNote.split(/\s+/),lines=['']
    c.font='700 87px Pen'
    for(const word of words){
      const i=lines.length-1
      if(lines[i]&&c.measureText(lines[i]+' '+word).width>1220)lines.push('')
      else if(lines[i])lines[i]+=' '
      for(const char of word){
        if(c.measureText(lines.at(-1)+char).width>1220)lines.push('')
        lines[lines.length-1]+=char
      }
    }
    const pitch=Math.min(100,410/lines.length)
    lines.forEach((l,i)=>line(l,1400+(i-(lines.length-1)*.5)*pitch,pitch*.89,blue))
    c.beginPath();c.strokeStyle='#b45036';c.lineWidth=6;c.setLineDash([23,17]);c.moveTo(85,1655);c.lineTo(1415,1655);c.stroke();c.setLineDash([])
    for(const x of [60,1440]){
      c.beginPath();c.arc(x,1655,35,0,Math.PI*2);c.fillStyle=blue;c.fill()
    }
    line(gift.from+'   +   '+gift.to,1770,86,red)
  }
  paintTicket()
  art.onload=paintTicket
  document.fonts.ready.then(paintTicket)
  const save=$('#save')
  // The two faces turn as one piece of card, following a slow drag in either direction.
  let flipped=false,side=1,amount=0,gestureStarted=false
  const ready=art.decode().catch(()=>{})
  function drawTurn(t){
    amount=t
    const turnOver=t>=.5
    const reverse=flipped!==turnOver
    paper.hidden=!reverse
    print.hidden=reverse
    peek.hidden=reverse
    const face=reverse?paper:print
    face.style.transform=t===0||t===1?'':'perspective(900px) rotateY('+side*(t-(turnOver?1:0))*180+'deg)'
    face.style.filter=t===0||t===1?'':'brightness('+(1-.23*Math.sin(t*Math.PI))+')'
    peek.style.opacity=1-clamp(t*8)
  }
  function settle(change){
    if(busy)return
    busy=true
    const from=amount,to=change?1:0
    const restoreFocus=[print,paper,peek].includes(document.activeElement)
    if(!gestureStarted&&change)sound.play('paper')
    tween(Math.max(125,585*Math.abs(to-from)),x=>drawTurn(from+(to-from)*(.5-.5*Math.cos(x*Math.PI))),()=>{
      if(change)flipped=!flipped
      drawTurn(0)
      save.innerHTML=icon('download')+(flipped?'Save ticket':'Save photo')
      if(flipped){say(label);paintTicket()}
      if(restoreFocus)focus(flipped?paper:print)
      busy=false;gestureStarted=false
    })
  }
  function turn(){
    if(busy||gestureStarted)return
    side=flipped?1:-1
    settle(true)
  }
  peek.hidden=false
  peek.onclick=turn
  print.onclick=null
  print.setAttribute('aria-label','Enlarge the photo. Swipe across to turn it over.')
  for(const face of [print,paper]){
    gesture(face,{
      start(){gestureStarted=false},
      move(dx){
        if(Math.abs(dx)>9&&!gestureStarted){
          sound.play('paper')
          gestureStarted=true
        }
        side=Math.sign(dx)||1
        drawTurn(clamp(Math.abs(dx)/(face.offsetWidth||$('#output').offsetWidth)/.78,0,.995))
      },
      finish(){settle(amount>.28)},
      cancel(){settle(false)},
      tap(){
        if(flipped)turn()
        else zoom(pictures[chosen][1],pictures[chosen][2],gift.caption)
      }
    })
  }
  return ready.then(()=>{if(paper.isConnected)paintTicket()})

}

async function savePhoto(){
  const target=$('#save'),pic=$('#souvenir img')
  const data=pictures[chosen],ticket=$('#ticket:not([hidden]) canvas')
  target.disabled=true
  try{
    await document.fonts.ready
    await pic.decode()
    if(!pic.isConnected)return
    const page=document.createElement('canvas')
    page.width=1500;page.height=1950
    const c=page.getContext('2d')
    c.fillStyle='#fff9e9';c.fillRect(0,0,1500,1950)
    c.drawImage(pic,75,75,1350,1350)
    const stamp=$('#souvenir .postage img')
    if(stamp){
      await stamp.decode()
      const s=Math.min(stamp.naturalWidth,stamp.naturalHeight)
      c.save()
      c.translate(1318,1312);c.rotate(.145)
      c.fillStyle='#fffcef'
      c.shadowColor='#24141955';c.shadowBlur=23;c.shadowOffsetY=8;c.fillRect(-154,-154,308,308)
      c.shadowColor='transparent'
      c.lineWidth=5;c.strokeStyle='#d9af89';c.setLineDash([6,10]);c.strokeRect(-145,-145,290,290)
      c.drawImage(stamp,(stamp.naturalWidth-s)/2,(stamp.naturalHeight-s)/2,s,s,-126,-126,252,252)
      c.translate(-107,108);c.rotate(-.36);c.scale(3.55,3.55);c.translate(-12,-12)
      c.setLineDash([]);c.lineWidth=2;c.strokeStyle='#fffaf1';c.fillStyle='#dc3d34'
      const heart=new Path2D($('#heart path').getAttribute('d'));c.stroke(heart);c.fill(heart)
      c.restore()
    }
    c.textAlign='center';c.textBaseline='middle'
    function fit(text,font,size,y,color){
      c.fillStyle=color
      do{c.font='700 '+size--+'px '+font}while(c.measureText(text).width>1320&&size>22)
      c.fillText(text,750,y,1320)
    }
    const caption=gift.caption||('Happy birthday, '+gift.to+'!')
    const lines=['']
    for(const word of caption.split(' ')){
      const k=lines.length-1
      if(lines[k].length+word.length>30&&k===0&&lines[0])lines.push(word)
      else lines[k]+=(lines[k]?' ':'')+word
    }
    lines.forEach((line,i)=>fit(line,'Pen',lines.length===1?116:92,1590+(i-(lines.length-1)*.5)*106,'#1c3353'))
    fit(gift.from+'  +  '+gift.to,'Pen',81,1760,'#cc3828')
    fit('Happy birthday'+(ageDigits?'  •  '+ageDigits:'')+'  ♡','DM',39,1860,'#695441')
    const blob=await new Promise(resolve=>(ticket||page).toBlob(resolve,'image/png'))
    if(!blob)throw Error('Image encoding unavailable')
    const link=document.createElement('a')
    link.href=URL.createObjectURL(blob)
    link.download=ticket?'Our-Picnic-Date.png':'Birthday-Picnic-'+data[0].replaceAll(' ','-')+'.png'
    document.body.append(link);link.click();link.remove()
    setTimeout(()=>URL.revokeObjectURL(link.href),65000)
    sound.play('shutter');say(ticket?'Date ticket ready to save.':'Birthday photo ready to save.')
  }catch{
    zoom(ticket?ticket.toDataURL():data[1],data[2],'Press and hold the photo to save a copy.')
    $('img',viewer).style.webkitTouchCallout='default'
  }finally{target.disabled=false}
}
})()
