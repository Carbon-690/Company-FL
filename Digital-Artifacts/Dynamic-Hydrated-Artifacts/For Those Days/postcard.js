// Keep the return postcard on this device. No message is transmitted.
window.preparePostcard = (() => {
  const $=id=>document.getElementById(id);
  const card=$('card'), pen=card.getContext('2d'), words=$('words');
  const images=new Map(), choices=[];
  let current=0, started=false, canSave=false;
  const hint='Save the picture to share it yourself.';
  const ink='#17354c';
  function stamp() {
    if(!window.Path2D) return;
    pen.save();
    pen.translate(940,1225); pen.rotate(.1);
    pen.strokeStyle='#a23928'; pen.lineWidth=5; pen.lineJoin=pen.lineCap='round';
    pen.strokeRect(-50,-50,100,100);
    pen.scale(1.55,1.55); pen.translate(-26,-19); pen.lineWidth=2.6;
    document.querySelectorAll('#lotus path').forEach(path=>pen.stroke(new Path2D(path.getAttribute('d'))));
    pen.restore();
  }
  function linesFor(text,width) {
    const lines=[];
    for(const paragraph of text.split('\n')) {
      let line='';
      for(const word of paragraph.trim().split(/\s+/)) {
        const next=line?line+' '+word:word;
        if(pen.measureText(next).width<=width) { line=next; continue; }
        if(line) lines.push(line);
        line='';
        for(const char of word) {
          if(pen.measureText(line+char).width>width) { lines.push(line); line=''; }
          line+=char;
        }
      }
      lines.push(line);
    }
    return lines;
  }
  function draw() {
    const image=images.get(current);
    canSave=false;
    if(!image?.naturalWidth) {
      pen.clearRect(0,0,1080,1350);
      $('downloadInfo').textContent='Preparing the print…';
      return;
    }
    const message=words.value.trim();
    pen.fillStyle='#fff5df'; pen.fillRect(0,0,1080,1350);
    if(fibre) {
      pen.save(); pen.globalAlpha=.6; pen.scale(2,2);
      pen.fillStyle=pen.createPattern(fibre,'repeat'); pen.fillRect(0,0,540,675);
      pen.restore();
    }
    pen.strokeStyle='#ad8b60'; pen.lineWidth=2; pen.strokeRect(24,24,1032,1302);
    const h=Math.round(970*image.naturalHeight/image.naturalWidth);
    pen.drawImage(image,55,54,970,h);
    pen.fillStyle=ink; pen.textBaseline='middle'; pen.textAlign='center';
    pen.font='italic 500 68px Cormorant,serif';
    pen.fillText('Dear '+story.from+',',540,h+141,932);
    let size=52,lines=[];
    do {
      pen.font=size+'px Letter,serif';
      lines=linesFor(message,895);
      if(size*1.24*lines.length < 956-h || size<=33) break;
      size--;
    } while(true);
    canSave=size*1.24*lines.length<=956-h;
    if(!message) {
      $('downloadInfo').textContent=hint;
      pen.strokeStyle='#bea47f99';
      for(const y of [-42,42]) {
        pen.beginPath(); pen.moveTo(174,(h+1340)/2+y); pen.lineTo(906,(h+1340)/2+y); pen.stroke();
      }
    } else if(!canSave) {
      $('downloadInfo').textContent='Please use fewer lines to fit your note on the postcard.';
      pen.fillStyle='#9c3526'; pen.font='42px Letter,serif';
      pen.fillText('A few too many lines…',540,(h+1330)/2);
    } else {
      $('downloadInfo').textContent=hint;
      const middle=(h+1340)/2;
      lines.forEach((line,i)=>pen.fillText(line,540,middle+(i-(lines.length-1)/2)*size*1.24,908));
    }
    pen.fillStyle=ink; pen.font='78px Hand,cursive';
    const span=Math.min(pen.measureText(story.to).width,780);
    pen.fillText(story.to,Math.min(540,842-span/2),1227,780);
    stamp();
    card.setAttribute('aria-label',prints[story.letters[current].art].alt+
      (message?'. Dear '+story.from+', '+message+' — '+story.to:'. Blank postcard for '+story.from+'.'));
  }
  function select(index) {
    current=index;
    choices.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===index)));
    draw();
  }
  words.oninput=draw;
  $('download').onclick=()=>{
    if(!words.value.trim()) {
      $('downloadInfo').textContent='Write a message first.';
      words.focus();
      return;
    }
    if(!canSave) { words.focus(); return; }
    try {
      const link=document.createElement('a');
      link.download='Postcard-for-'+story.from.replace(/[^\p{L}\p{N}]+/gu,'-')+'.png';
      link.href=card.toDataURL('image/png'); document.body.append(link); link.click(); link.remove();
      $('downloadInfo').textContent='Your postcard is ready. Look for the PNG in your downloads.';
    } catch {
      $('downloadInfo').textContent='Open the gift in your browser to save the postcard, or take a screenshot.';
    }
  };
  return audio=>{
    if(!started) {
      started=true;
      story.letters.forEach((l,i)=>{
        const b=document.createElement('button'), image=new Image();
        b.setAttribute('aria-label',prints[l.art].alt); image.alt='';
        b.onclick=()=>{ audio.start(); audio.play('turn'); select(i); };
        image.onload=()=>{ if(current===i) draw(); };
        images.set(i,image); image.src=prints[l.art].src;
        choices.push(b); b.append(image); $('chooser').append(b);
      });
    }
    select(current); document.fonts.ready.then(draw);
  };
})();
