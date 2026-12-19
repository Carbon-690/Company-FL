function dinnerPlate(i){
 const cols=['#285687','#ac3b42','#337061','#415c97']
 const color=cols[i]
 const outer=repeat(24,k=>{
 const angle=(k*15-7.5)*Math.PI/180,a=angle+Math.PI/24
 const t=angle+Math.PI/12
 return (k?'':'M'+Math.cos(angle)*190+' '+Math.sin(angle)*190)+' Q'+(204*Math.cos(a))+' '+(204*Math.sin(a))+' '+(190*Math.cos(t))+' '+(190*Math.sin(t))
 })+'Z'
 const motifs=[
 '<path d="M-17 0Q-12 12 0 1T21 -2M-17 -3q9-9 15-1l-7 3Z M11 5q8 -8 11 1L12 9Z"/><circle cy="-3" r="4"/>',
 '<path d="M0 6Q-17 -1 -10 -8Q-7 -11 0 -5Q7 -11 10 -8Q17 -1 0 6Z"/><path d="M12 -2Q20 -7 22 2Q16 5 12 -2ZM-12 -2Q-20 -7 -22 2Q-16 5 -12 -2Z"/>',
 '<path d="M-17 6Q-6 -6 0 7Q3 -7 17 6Q4 12 0 7Q-11 11 -17 6Z M0 3Q-10 -4 0 -12Q10 -4 0 3ZM5 0Q5 -10 16 -8L11 -2Z M-5 0Q-5 -10 -16 -8L-11 -2Z"/>',
 '<path d="M-20 -6q20 30 40 0" stroke-width="3" stroke="currentColor" fill="none"/><path d="M-8 -2Q0 -7 0 -11Q3 -4 8 -2Q2 -1 0 5Q-3 -2 -8 -2"/><circle cx="20" cy="-7" r="3.5"/>'
 ]
 return `<svg viewBox="-201 -201 402 402" aria-hidden="true" style="color:${color}">
 <defs>
 <radialGradient id="glaze${i}"><stop offset=".68" stop-color="#ebe3d5"/><stop offset=".73" stop-color="#cfc7b6"/><stop offset=".79" stop-color="#ffffff"/><stop offset=".93" stop-color="#fff9ec"/><stop offset="1" stop-color="#cdc7bc"/></radialGradient>
 <g id="sprig${i}" fill="currentColor">${motifs[i]}</g>
 </defs>
 <path d="${outer}" fill="url(#glaze${i})" stroke="#a87939" stroke-width="3"/>
 <path d="${outer}" transform="scale(.976)" fill="none" stroke="currentColor" stroke-width="3"/>
 <g stroke="currentColor" fill="none"><circle r="179" stroke-width="1.7"/><circle r="153" stroke-width="2.6"/><circle r="148"/></g>
 <circle r="141" fill="none" stroke="#c98a3c" stroke-width="2"/>
 ${repeat(24,k=>'<g transform="rotate('+k*15+')"><use href="#sprig'+i+'" y="-166"/><circle cy="-185" r="2.6" fill="#bc8644"/></g>')}
 <circle r="138" fill="#e6d7b0"/></svg>`
}
function cutlery(){
 const fork='M37 299Q49 298 46 281C34 200 34 126 49 109Q57 102 57 86L54 7Q53 1 51 7L50 74Q48 82 46 74L43 5Q41 0 40 6L39 74Q37 82 35 74L33 5Q31 0 30 5L28 74Q25 82 24 74L21 8Q20 0 18 7L16 86Q17 103 25 109Q38 126 27 281Q25 298 37 299Z'
 const spoon='M35 297Q48 296 46 280C32 212 35 139 38 116Q40 109 51 103C88 89 63 2 36 2C6 2 -16 89 20 103Q31 109 32 116Q35 176 24 280Q22 297 35 297Z'
 return [fork,spoon].map((d,i)=>`<svg class="metal m${i}" viewBox="0 0 72 306" aria-hidden="true"><defs>
 <linearGradient id="gold${i}">${['#785132','#b58136','#ffeab5','#daa85c','#997039','#efd58d','#7d4d21','#d89d4d','#ffe8ac','#9d652b'].map((c,j)=>'<stop offset="'+j/9+'" stop-color="'+c+'"/>').join('')}</linearGradient>
 <radialGradient id="bowl"><stop stop-color="#fee9ae"/><stop offset="1" stop-color="#8b5426"/></radialGradient>
 </defs><path fill="url(#gold${i})" d="${d}" stroke="#946b35" stroke-width="1"/>${i?'<ellipse cx="36" cy="55" rx="28" ry="46" fill="url(#bowl)" opacity=".7"/>':''}
 <path d="M36 291q-7-2 0-13q7 11 0 13M36 276v-69" fill="none" stroke="#85511d" stroke-width="1.1"/></svg>`).join('')
}
function porcelain(){
 const bow=line('M45 17C-8 -23 -11 49 45 17C90 -19 104 48 45 17M42 18Q38 32 22 38L26 31L16 33Q30 30 42 18M47 17Q57 31 75 30L67 33L70 38Q54 36 47 17M41 14q5 -6 8 0v7h-8z','0 0 90 43')
 scene.innerHTML=`<section class="scene porcelain">
 <div class="napkin"></div><div class="napkin two"></div>
 <div class="table">
  <div class="setting">${bow}<h2>A table <em>for two</em></h2></div>
  <div class="dishes">${cutlery()}${map((i,m)=>`<button class="plate" data-item="${i}" style="--k:${i}" aria-label="Lift plate. ${m.caption}">${dinnerPlate(i)}<span class="chinaPic">${pic(i)}</span></button>`)}
    <button class="setDown" aria-label="Set the plate back down">${cross}</button>
  </div>
  <div class="dishRead"><span class="hand"></span><button class="seeAll">See the whole photo ${right}</button></div>
  ${write()}
 </div>
 </section>`
 const root=$('.porcelain'),dishes=$('.dishes'),all=$$('.plate'),status=$('.dishRead .hand')
 let lifted=false
 function render(){
 const usingPlates=all.includes(document.activeElement)
 root.classList.toggle('chosen',lifted)
 all.forEach((p,i)=>{
 p.inert=lifted&&i!==current
 p.classList.toggle('raised',i===current&&lifted)
 p.setAttribute('aria-expanded',i===current&&lifted)
 p.setAttribute('aria-label',(lifted&&i===current?'Enlarge ':'Lift plate. ')+memory[i].caption)
 })
 if(lifted&&usingPlates)all[current].focus({preventScroll:true})
 status.textContent=lifted?memory[current].caption:'Pick a plate to bring it closer'
 $('.seeAll').hidden=$('.setDown').hidden=!lifted
 }
 function down(){
 if(!lifted)return false
 lifted=false;render();sound();all[current].focus({preventScroll:true});return true
 }
 function pick(i){
 if(i===current&&lifted)return openPhoto()
 if(i===current)sound()
 lifted=true
 select(i,{force:true})
 }
 all.forEach((p,i)=>p.onclick=()=>pick(i))
 $('.setDown').onclick=down;$('.seeAll').onclick=()=>openPhoto()
 listen(root,'click',e=>{if(!e.target.closest('button'))down()})
 render()
 return {change:render,escape:down,step(d){
 if(!lifted)pick(clamp(current+d,0,N-1))
 else if(current+d>=0&&current+d<N)pick(current+d)
 }}
}
