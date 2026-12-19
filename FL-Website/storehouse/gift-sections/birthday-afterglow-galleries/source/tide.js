function tide(){
 const palettes=[['#b6c7d0','#fbceb0','#ffdd9e','#bc8876','#536073','#293e4a'],['#354765','#a47673','#e3ab80','#915564','#4d445f','#21263e'],['#d4be9e','#e8ba93','#ffe3b5','#af8972','#515f59','#253f3d'],['#955c6c','#f6b28a','#ffdb98','#b16e62','#694d5b','#362638']]
 const gull=(x,y,s)=>'<g transform="translate('+x+' '+y+') scale('+s+')"><path d="M-25 -6Q-11 -11 0 1Q12 -16 26 -12Q11 -13 0 7Q-12 -7 -25 -6Z"/></g>'
 const hills=`<svg class="coast" viewBox="0 0 1100 250" preserveAspectRatio="none" aria-hidden="true">
 <path opacity=".16" d="M0 80Q90 81 145 155T400 214L770 220Q865 175 922 160T1100 6V250H0Z"/>
 <path opacity=".27" d="M0 148L42 141 119 170 201 184 306 230 740 240 878 204 921 179 977 164 1100 80V250H0Z"/>
 <path opacity=".52" d="M0 171Q70 160 124 196T311 244L825 240Q908 207 985 200T1100 153V250H0Z"/>
 <path opacity=".9" d="M0 204L76 213 140 229 158 227 212 238 306 250H0ZM1100 177L1030 201 966 224 912 230 858 249H1100Z"/>
 ${repeat(60,i=>'<rect x="'+(925+(i*67%180))+'" y="'+(239-(i*67%180)*.25+Math.sin(i)*8)+'" width="2" height="1.8" fill="#ffeab8"/>')}
 </svg>`
 const boat=`<svg viewBox="0 0 120 76" aria-hidden="true">
 <path d="M3 25L41 36 58 3 84 36 117 24 93 60 29 60Z" fill="#d99669"/>
 <path d="M28 49L58 3 66 50Z" fill="#fff1cf"/><path d="M58 3L95 49 65 52Z" fill="#eeb287"/>
 <path d="M3 25L93 60 29 60Z" fill="#ffe3b1"/><path d="M117 24L93 60 29 60Z" fill="#fff4d1"/><path d="M29 60L62 46 58 45Z" fill="#de8959"/>
 <path d="M8 28L60 46 113 27" stroke="white" stroke-width="1.3" fill="none"/>
 <path d="M77 45q-1-5-5-2t5 9q10-8 5-10t-5 3" fill="#b54d42"/>
 <g fill="none" stroke="#ffe0ae" stroke-linecap="round"><path d="M13 63h92m-81 4h55m11 1h19M41 71h43"/></g></svg>`
 scene.innerHTML=`<section class="scene tide">
 <div class="skywash"></div><div class="haze"></div>${hills}
 <svg class="birds" viewBox="0 0 800 360" aria-hidden="true">${gull(117,145,.8)+gull(173,113,.46)+gull(130,95,.39)+gull(685,82,.56)+gull(711,100,.32)}</svg>
 <div class="seaTitle"><div class="miniLabel">A little longer, with you</div><h2></h2></div>
 <button class="oceanPhoto"></button>
 <div class="sea"><canvas></canvas></div>
 <div class="sail"><div class="sailPath"></div>
 ${map((i,m)=>`<button class="stop" data-item="${i}" aria-label="Visit ${m.caption}">${line(symbols[i])}</button>`)}
 <button class="boat" aria-label="Move the boat or tap for the next memory"><span>${boat}</span></button>
 </div>
 <div class="seaFoot"><div class="hand">Drag the boat or pick a stop</div>${write()}</div>
 </section>`
 const root=$('.tide'),photo=$('.oceanPhoto'),canvas=$('.sea canvas'),ctx=canvas.getContext('2d'),sail=$('.sail'),ship=$('.boat')
 let W=0,H=0,aw=0,frame,when=0,progress=current/3,goal=progress,grabbing=false
 function draw(t){
 if(!W||!H)return
 const from=img[current]
 ctx.clearRect(0,0,W,H)
 if(!from.naturalWidth)return
 const shift=from.naturalHeight/(aw*1.08)
 const time=reduced()?0:t/1000
 const depth=Math.min(H,aw*.78)
 for(let y=0;y<depth;y+=2){
 const a=y/depth
 const wave=(Math.sin(y*.5+time*2.8)*3+Math.sin(y*.19-time*2)*7+Math.sin(y*1.33+time)*4)*(a*3+.35)
 const sy=clamp(503-y*shift*1.12+wave*.55,0,502)
 ctx.globalAlpha=.69*(1-a)**1.38
 ctx.drawImage(from,0,sy,504,1,(W-aw)/2+wave,y,aw,2.3)
 }
 for(let k=1;k<Math.min(720,W);k++){
 const a=(k*157%691)/691, y=a*a*H
 const x=((k*423.119)%W)+Math.sin(time*1.45+k)*6
 ctx.fillStyle=k%4?'#ffdfb4':'#141e2b'
 ctx.globalAlpha=(.12+.103*Math.cos(time*1.6+k*.32))*(1-a*.72)
 ctx.fillRect(x,y,4+(k*13%42)*(a+.4),.6+.9*a)
 }
 ctx.globalAlpha=1
 }
 function frameLoop(t){
 if(!reduced()&&!document.hidden&&!$('dialog[open]')&&t-when>48){
 when=t;draw(t)
 }
 if(!grabbing&&Math.abs(goal-progress)>.0004){progress+=(goal-progress)*.12;move(progress)}
 if(!reduced())frame=requestAnimationFrame(frameLoop)
 }
 function move(x){ship.style.left=(12.5+75*x)+'%'}
 function size(){
 W=canvas.width=Math.round(Math.min(canvas.clientWidth,1320));H=canvas.height=Math.round(canvas.clientHeight*W/canvas.clientWidth)
 aw=photo.offsetWidth*W/canvas.clientWidth; draw(0)
 }
 const observe=new ResizeObserver(size);observe.observe(root)
 function change(i,prev){
 const pal=palettes[i]
 pal.forEach((v,k)=>root.style.setProperty('--t'+k,v))
 const words=memory[i].caption.split(' '),end=words.pop()
 $('.seaTitle h2').innerHTML=words.join(' ')+' <em>'+end+'</em>'
 photo.innerHTML=pic(i)+expand; photo.setAttribute('aria-label','Enlarge '+memory[i].caption)
 if(prev!==undefined)animate($('img',photo),[{opacity:.15,transform:'translateY(10%) scale(1.08)'},{opacity:1,transform:'none'}],580)
 marks(sail);goal=i/3
 if(reduced()){progress=goal;draw(0);move(progress)}
 }
 $$('.stop').forEach((b,i)=>b.onclick=()=>i===current?openPhoto():select(i))
 ship.onclick=()=>select(current===3?0:current+1)
 photo.onclick=()=>openPhoto()
 listen(sail,'click',e=>{if(e.target===sail)select(Math.round(progressAt(e)*3))})
 function progressAt(e){const r=sail.getBoundingClientRect();return clamp(((e.clientX-r.x)/r.width-.125)/.75)}
 drag(sail,(dx,dy,state,e)=>{
 grabbing=true;progress=progressAt(e);move(progress)
 const i=Math.round(progress*3)
 if(i!==current)select(i)
 },(dx,dy,state,cancel)=>{grabbing=false;goal=current/3;if(cancel)select(state.base);if(reduced())move(goal)})
 change(current);move(progress);size();img.forEach(im=>im.decode().then(()=>{if(root.isConnected)draw(0)}).catch(()=>{}))
 frame=requestAnimationFrame(frameLoop)
 listen(reduce,'change',()=>{cancelAnimationFrame(frame);progress=goal;move(goal);frame=requestAnimationFrame(frameLoop)})
 return {change,dispose(){cancelAnimationFrame(frame);observe.disconnect()}}
}
