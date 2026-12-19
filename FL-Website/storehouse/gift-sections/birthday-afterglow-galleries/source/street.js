// The lane is drawn at a common scale so neighbouring cornices and the ground join.
function plants(seed,amount,spread){
 return repeat(amount,j=>{
 const a=Math.sin((seed+j)*47),b=Math.sin((j+seed)*138),c=Math.cos(j*73)
 const x=spread*(Math.cos(j*39)+1)/2,y=(1+Math.cos(j*71))*(14+Math.abs(c)*19)
 const green=['#224c3e','#415b37','#6b813d','#446b4e','#82904d','#587b46'][j%6]
 const red=['#b8284c','#f19284','#df4c58','#ff9a8c','#be314f'][j%5]
 return '<g transform="translate('+x+' '+y+') rotate('+a*78+') scale('+(1+b*.34)+')"><path d="M0 -1Q12 6 0 23Q-8 8 0 0M0 0q-21 14-19-1Q-7 -7 0 0" fill="'+green+'"/>'+(j%3?'<path d="M0 3q-12-6-7-11t8 0q9-7 10 1t-8 7Q9 13 0 11t0-8Z" fill="'+red+'"/><circle r="1.6" fill="#ffeabb"/>':'')+'</g>'
 })
}
function villa(k){
 const [wall,rim,slat,y]=[['#df996c','#ffe6b6','#365c58',60],['#d7a649','#ffedc9','#834341',21],['#739381','#fff1c6','#285353',47],['#ce7b78','#f9d6ad','#534558',9]][k]
 const ornament=repeat(9,j=>'<path d="M180 155L180 84" transform="rotate('+(-80+j*20)+' 180 155)"/>')
 const sh=repeat(20,j=>'<rect x="7" y="'+(8+7*j)+'" width="40" height="5" rx=".9" fill="#ffdda4" opacity=".27"/><path d="M8 '+(13+7*j)+'h39" stroke="#1f2736" opacity=".4"/>')
 return `<div class="villa" style="--wall:${wall};--trim:${rim};--slat:${slat};--tiles:${y}">
 <svg class="house" viewBox="0 0 360 465" aria-hidden="true">
 <path d="M0 ${y+12}H361V465H0Z" fill="${wall}"/>
 <path d="M0 ${y+11}H361V${y+68}L0 ${y+37}Z" fill="#562232" opacity=".16"/>
 <g transform="translate(0 ${y})">
 <path d="M0 3H360V28H0Z" fill="${rim}"/><path d="M0 19H360V24H0Z" fill="#7b4740" opacity=".4"/>
 <rect width="360" height="13" fill="#874034"/>
 ${repeat(24,j=>'<path d="M'+j*15+' 0q6-5 13 0l2 10q-7 8-15 0Z" fill="'+['#b05a42','#d2794c','#bf6046'][j%3]+'"/>')}
 </g>
 <path d="M0 ${y+28}h11V465H0ZM349 ${y+28}h11V465H349Z" fill="${rim}" opacity=".7"/>
 <path d="M0 418H360V466H0Z" fill="#581f2a" opacity=".2"/><path d="M0 416h360m-360 6h360" stroke="${rim}" stroke-width="3"/>
 <path d="M74 355V185a106 106 0 1 1 212 0v170Z" stroke="#774234" stroke-width="5" opacity=".35" transform="translate(3 4)"/>
 <path d="M74 355V185a106 106 0 1 1 212 0v170Z" fill="${rim}"/>
 <path d="M83 355V185a97 97 0 1 1 194 0v170Z" stroke="#a66a48" stroke-width="2" fill="#553331"/>
 ${repeat(11,j=>'<path d="M180 77v10" stroke="#956341" stroke-width="2" opacity=".55" transform="rotate('+(j*16-80)+' 180 185)"/>')}
 <path d="M165 72h30l-6 23h-18Z" fill="${rim}" stroke="#b78055"/>
 <g fill="${rim}"><path d="M68 177h24v13H68Zm200 0h24v13h-24Z"/><path d="M59 337h242v12H59Zm10 12h222v9H69Z"/></g>
 <path d="M62 348h237m-230 10h222" stroke="#572637" opacity=".4" stroke-width="3"/>
 <g transform="translate(17 182)"><rect width="54" height="155" fill="${slat}"/>${sh}</g>
 <g transform="translate(289 182)"><rect width="54" height="155" fill="${slat}"/>${sh}</g>
 ${k===1||k===3?'<g transform="translate(18 36) scale(.58)">'+plants(1+k,40,205)+'</g>':''}
 <g transform="translate(318 385)"><path d="M-19 21h38l-6 35h-27Z" fill="#96523b"/><path d="M-22 17h44v10h-44Z" fill="#c56d47"/><g transform="translate(-20 -26) scale(.73)">${plants(k,16,54)}</g></g>
 </svg>
 <button class="window" data-item="${k}" aria-label="Look inside. ${memory[k].caption}">${pic(k)}<span class="blind leftBlind"></span><span class="blind rightBlind"></span></button>
 <svg class="rail" viewBox="0 0 360 465" aria-hidden="true">
 <g stroke="#393136" stroke-width="3.5" fill="none"><path d="M67 303H293M67 333H293"/>
 ${repeat(12,j=>'<path d="M'+(76+j*19)+' 303v31m0-23q-13 9 0 17q13-8 0-17"/>')}</g>
 <g transform="translate(54 309)"><rect x="2" width="85" height="28" rx="2" fill="#a35139"/><g transform="translate(-3 -31) scale(.61)">${plants(k+3,31,156)}</g></g>
 <g transform="translate(40 131)"><path d="M-10 0L0 -13 10 0Z" fill="#452832"/><path d="M-9 1H9L6 23H-6Z" fill="#ffe391" stroke="#562d2b" stroke-width="2"/><path d="M0 1v23M-8 24H8m-8 0v5" stroke="#48232e" stroke-width="2"/><circle r="20" cy="10" fill="#ffe482" opacity=".2"/></g>
 </svg>
 <button class="plaque" aria-label="Visit ${memory[k].caption}">${memory[k].caption}</button>
 </div>`
}
function street(){
 const cat=`<svg viewBox="0 0 90 86" class="cat" aria-hidden="true">
 <path d="M42 75C15 79 7 65 11 48" fill="none" stroke="#432e30" stroke-width="8" stroke-linecap="round"/>
 <path d="M70 78H34Q22 67 36 51L44 34Q37 28 37 23L40 5 51 15 65 14 78 4 76 21Q81 34 66 39Q71 51 67 70Q78 70 70 78" fill="#432e30"/>
 <path d="M41 36L68 40L66 44L41 40Z" fill="#c43841"/><circle cx="60" cy="44" r="3" fill="#ffcb64"/>
 <path d="M46 27q3 3 7 0m9 0q4 4 8 0" stroke="#f4c27f" stroke-width="2" fill="none"/><path d="M55 32h5l-2 3Z" fill="#f99b89"/></svg>`
 const wire=`<svg class="cable" viewBox="0 0 700 140" aria-hidden="true">
 <path d="M-10 0Q260 178 718 36" stroke="#674044" stroke-width="1.4" fill="none"/>
 <g fill="#51303a">${[140,185,226].map((x,i)=>'<path transform="translate('+x+' '+(i===0?65:i===1?76:82)+') scale('+(i===1?-1:1)+' 1)" d="M-7 4q-6-8 0-17q3-10 9-4l6 2-6 2q1 7 12 15l11 8-16-5M-6 2v6h2V2"/>').join('')}</g></svg>`
 scene.innerHTML=`<section class="scene street">
 <div class="stTitle"><h2>Come for a <em>walk?</em></h2>
 <div class="hand">Aarav, pick a window</div></div>
 <div class="lane">${wire}
 <div class="terrace">${map(i=>villa(i))}</div>
 <div class="streetBase"></div>
 ${cat}
 </div>
 <footer><div class="addresses">${map((i,m)=>`<button data-item="${i}" aria-label="Visit ${m.caption}">${line(symbols[i])}</button>`)}</div>${write()}</footer>
 </section>`
 const lane=$('.lane'),row=$('.terrace'),windows=$$('.window'),kitty=$('.cat')
 let pageW,max,offset,prior
 function calc(n){
 if(max<=0)return (lane.clientWidth-row.offsetWidth)/2
 return -clamp(pageW*(n+.5)-lane.clientWidth/2,0,max)
 }
 function move(x){
 offset=x
 row.style.transform='translate3d('+x+'px,0,0)'
 kitty.style.left=(x+pageW*(current+.31))+'px'
 }
 function size(){
 pageW=row.getBoundingClientRect().width/4
 max=row.offsetWidth-lane.clientWidth
 $('.stTitle .hand').textContent=max>0?'Swipe along the street or tap a window':'Aarav, pick a window'
 move(calc(current))
 }
 const resize=new ResizeObserver(size);resize.observe(lane);resize.observe(row)
 function change(n,prev){
 marks(scene);move(calc(current))
 if(prev!==undefined)animate(kitty,[{transform:"translateY(0)"},{transform:"translateY(-4px) rotate(-5deg)"},{transform:"translateY(0)"},{transform:"translateY(-6px) rotate(4deg)"},{transform:"translateY(0)"}],650)
 windows.forEach((w,i)=>w.setAttribute('aria-label',(current===i?'Enlarge ':'Look inside. ')+memory[i].caption))
 }
 function visit(i){if(i===current)openPhoto();else select(i)}
 windows.forEach((w,i)=>w.onclick=()=>visit(i))
 $$('.plaque').forEach((w,i)=>w.onclick=()=>visit(i))
 $$('.addresses button').forEach((w,i)=>w.onclick=()=>visit(i))
 drag(lane,(x)=>{
 if(max<=0)return
 row.classList.add('panning')
 move(clamp(prior+x,-max-12,12))
 },(x,y,state,cancel)=>{
 row.classList.remove('panning')
 if(!cancel&&Math.abs(x)>29)select(state.base-Math.sign(x)*Math.max(1,Math.round(Math.abs(x)/pageW)))
 move(calc(current))
 },'x',()=>prior=offset)
 listen(lane,'focusin',e=>{const vi=e.target.closest('.villa');if(vi&&e.target.matches(':focus-visible'))select($$('.villa').indexOf(vi))})
 size();change()
 return {change,dispose(){resize.disconnect()}}
}
