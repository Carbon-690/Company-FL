function poem(){
 const words=['stay past <em>sunset,</em>','sing <em>off-key,</em>','sleep <em>till noon,</em>','and wish for <em>more.</em>']
 const ink=line('M5 12Q40 3 105 4T209 9Q121 6 60 14','0 0 215 18')
 const heart=line('M26 42Q-6 15 8 7Q18 2 25 21C39 -16 59 13 26 42Q25 45 20 35','0 0 52 48')
 scene.innerHTML=`<section class="scene poem">
  <div class="poemLayout">
    <div class="verses">
      <div class="salute">Aarav, with you I’d${heart}</div>
      ${map((i,m)=>`<div class="verse">
      <button data-item="${i}" aria-label="Read line ${i+1}. ${m.caption}">
       <span class="word">${words[i]}${ink}</span>
       <span class="vpic">${pic(i)}</span>
      </button><div class="verseRoom"><div></div></div></div>`)}
      <div class="verseTip">Choose a line to see its memory</div>
    </div>
    <div class="extraRoom"></div>
    <button class="inkPhoto">${expand}<span class="printCut"></span><span class="poemCaption hand"></span></button>
    <footer>${write()}</footer>
  </div>
 </section>`
 const page=$('.poemLayout'),big=$('.inkPhoto'),frame=$('.printCut'),cap=$('.poemCaption')
 const narrow=matchMedia('(max-width: 600px), (max-width: 779px) and (min-height: 591px)')
 const lines=$$('.verse')
 function place(){
 const region=narrow.matches?$('.verseRoom>div',lines[current]):$('.extraRoom')
 region.append(big)
 }
 function change(i,prev){
 const old=prev!==undefined?big.getBoundingClientRect():null
 marks(page)
 lines.forEach((l,j)=>l.classList.toggle('read',i===j))
 const from=$('.vpic',lines[i]).getBoundingClientRect()
 place()
 frame.innerHTML=pic(i)
 big.setAttribute('aria-label','Enlarge '+memory[i].caption)
 cap.textContent=memory[i].caption
 if(!old||reduced())return
 const to=frame.getBoundingClientRect()
 const atX=from.x+from.width/2-to.x-to.width/2
 const atY=from.y+from.height/2-to.y-to.height/2
 animate(frame,[{transform:'translate('+atX+'px,'+atY+'px) rotate(-7deg) scale(.16)',borderRadius:'50%'},{transform:'translate(0px,0px) rotate(0deg) scale(1)',borderRadius:'0%'}],545)
 animate(cap,[{opacity:0},{opacity:1}],440)
 }
 lines.forEach((l,i)=>$('button',l).onclick=()=>{
 if(i===current)return openPhoto()
 const start=lines.map(l=>$('button',l).getBoundingClientRect().top)
 select(i)
 if(narrow.matches){
 lines.forEach((l,j)=>{let b=$('button',l);animate(b,[{transform:'translateY('+(start[j]-b.getBoundingClientRect().y)+'px)'},{transform:'none'}],475)})
 }
 })
 big.onclick=()=>openPhoto()
 listen(narrow,'change',place)
 change(current)
 return {change}
}
