const story = window.frameElement?.storyData || window.storySample;
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const {to,from,opening,letters,closing}=story;
  const icon=name=>'<svg width="23" height="22" aria-hidden="true"><use href="#'+name+'"/></svg>';
  const draw=tieCord();
  // Store only opening dates and the sound preference. Keep previews and the
  // public demo from breaking the seals on a delivered gift with the same text.
  const source = window.frameElement?.dataset.source ||
    (window.frameElement?.storyData ? 'preview' : 'demo');
  const key='for-those-days.'+source+'.'+Array.from(JSON.stringify(story)).reduce((hash,char)=>
    Math.imul(hash^char.codePointAt(0),16777619)>>>0,2166136261).toString(36);
  const audio=shoreline($('sound'),key+'.sound');
  const dateKey=(now=new Date())=>[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
  const pretty=(date,year=false)=>new Date(date+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:year?'long':'short',year:year?'numeric':undefined});
  const firstDates={};
  for (const {art} of letters) {
    try {
      const day=localStorage.getItem(key+'.'+art);
      if(day && /^\d{4}-\d{2}-\d{2}$/.test(day)) firstDates[art]=day;
    } catch {}
  }
  let opened={...firstDates};
  function mark(letter) {
    if(opened[letter.art]) return;
    firstDates[letter.art]??=dateKey();
    opened[letter.art]=firstDates[letter.art];
    try { localStorage.setItem(key+'.'+letter.art,opened[letter.art]); } catch {}
  }
  const locked=l=>!opened[l.art] && l.date && l.date>dateKey();
  const finished=()=>Object.keys(opened).length>0 && letters.every(l=>opened[l.art] || locked(l));
  // A new delivery mustn't take the last note away. Reconstruct access from
  // the postmarks, including for gifts opened before a later date arrived.
  let lastNoteReady=Object.values(firstDates).some(day=>
    letters.every(l=>l.date>day || (firstDates[l.art] && firstDates[l.art]<=day))
  ) || finished();
  let screen='', selected=0, stackY=0, epoch=0, busy=false, gesture=null, finalDue=false;
  const active=new Set();
  const easing='cubic-bezier(.23,.7,.22,1)';
  function move(el,frames,time,delay=0,curve=easing) {
    if(motion.matches || !el.animate) return Promise.resolve();
    const a=el.animate(frames,{duration:time,delay,easing:curve,fill:'both'});
    active.add(a);
    return a.finished.catch(()=>{});
  }
  function stop() {
    epoch++;
    for(const animation of active) animation.cancel();
    active.clear(); busy=false; gesture=null;
    $('untie').removeAttribute('data-loose');
    document.querySelector('.fold-leaf')?.remove();
  }
  function appear(node,from,duration,delay=0) {
    if(motion.matches || !node.animate) return;
    const a=node.animate(Array.isArray(from)?from:[from,{}],{duration,delay,fill:'backwards',easing});
    active.add(a);
    a.onfinish=()=>active.delete(a);
  }
  function fitName() {
    const el=$('addressee');
    el.style.fontSize='13cqw';
    if(!el.offsetHeight) return;
    for(let n=12; n>=4 && (el.scrollHeight>el.clientHeight+1 || el.scrollWidth>el.clientWidth+1);n--) {
      el.style.fontSize=n+'cqw';
    }
  }
  document.title='For Those Days · For '+to;
  document.querySelectorAll('[data-name]').forEach(el=>el.textContent=story[el.dataset.name]);
  $('addressee').textContent='For '+to;
  $('untie').setAttribute('aria-label','Untie the cord · For '+to);
  $('greeting').textContent='Dear '+to+',';
  $('introduction').textContent=opening;
  $('letters').querySelector('header').classList.toggle('extended',opening.length>110 || to.length>14 || from.length>16 || opening.includes('\n'));
  $('lastTitle').textContent='For you, '+to;
  $('endNote').textContent=closing;
  draw(0);
  window.addEventListener('resize',()=>{if(screen==='cover') fitName()});
  document.fonts.ready.then(()=>{if(screen==='cover') fitName()});

  const sleeves=letters.map((l,i)=>{
    const b=document.createElement('button');
    b.className='sleeve';
    b.innerHTML='<img alt=""><span class="caption"><span class="label">Open when</span><strong></strong></span><span class="state"></span>';
    b.querySelector('img').src=prints[l.art].src;
    b.querySelector('strong').textContent=l.when;
    b.onclick=()=>{
      audio.start(); audio.play('read');
      go(opened[l.art]?'reading':'sealed',i);
    };
    $('stack').append(b);
    return b;
  });
  function refresh() {
    sleeves.forEach((b,i)=>{
      const l=letters[i], day=opened[l.art], state=b.lastElementChild;
      const text=day?'Opened '+pretty(day):locked(l)?'Opens '+pretty(l.date):'Sealed';
      b.setAttribute('aria-label','Open when '+l.when+' · '+text);
      if(day || locked(l)) {
        state.className=day?'read open':'read';
        state.innerHTML=icon(day?'post':'lock')+'<span></span>';
        state.lastElementChild.textContent=text.replace(' ','\n');
      } else {
        state.className='seal'; state.innerHTML=icon('lotus');
      }
    });
    $('last').hidden=!lastNoteReady;
  }
  function deliveryStatus() {
    const unread=letters.filter(l=>!opened[l.art]);
    const next=unread.map(l=>l.date).sort()[0];
    $('delivery').hidden=!unread.length;
    $('delivery').textContent=!unread.length?'':unread.every(locked)
      ?'Your next letter opens on '+pretty(next,true)+'.'
      :'There’s a new letter waiting for you.';
  }
  function prepareEnvelope(l) {
    $('occasion').textContent=l.when;
    $('occasion').classList.toggle('long',l.when.length>24);
    const button=$('breakSeal'), waiting=!!locked(l);
    button.disabled=waiting;
    button.setAttribute('aria-label',waiting?'Sealed until '+pretty(l.date,true):'Break the seal');
    button.querySelector('.flap').style.removeProperty('z-index');
    button.querySelector('.envelope').classList.remove('cracked');
    button.querySelectorAll('.shard').forEach(el=>el.remove());
    button.classList.toggle('locked',waiting);
    button.querySelector('.seal').innerHTML=icon(waiting?'lock':'lotus');
    button.style.setProperty('--art','url("'+prints[l.art].src+'")');
    button.querySelector('img').src=prints[l.art].src;
    $('waiting').hidden=!waiting;
    $('date').textContent=waiting?'Sealed until '+pretty(l.date,true):'';
  }
  const print=$('print').querySelector('button');
  function turn(over) {
    print.setAttribute('aria-pressed',String(over));
    print.setAttribute('aria-label',over ? 'P.S. '+letters[selected].ps+' Turn the print back':
      prints[letters[selected].art].alt+(letters[selected].ps?' · Turn over for a P.S.':''));
    print.firstElementChild.setAttribute('aria-hidden',String(over));
    print.lastElementChild.setAttribute('aria-hidden',String(!over));
  }
  print.onclick=()=>{
    audio.start(); audio.play('turn');
    turn(print.getAttribute('aria-pressed')!=='true');
  };
  function unfold(l) {
    const already=finished(), first=!opened[l.art];
    mark(l);
    finalDue=first && !already && finished();
    if(finalDue) lastNoteReady=true;
    $('subject').textContent=l.when;
    $('message').textContent=l.body;
    $('firstDate').textContent='Opened\n'+pretty(opened[l.art]);
    $('ps').textContent=l.ps;
    print.disabled=!l.ps;
    const image=print.querySelector('img'), original=sleeves[selected].firstElementChild;
    if(original.naturalWidth) {
      image.width=original.naturalWidth;
      image.height=original.naturalHeight;
    }
    image.src=prints[l.art].src;
    image.alt=prints[l.art].alt;
    turn(false);
  }
  function liftPrint(source) {
    const sheet=$('reading').firstElementChild;
    if(!source) {
      appear(sheet,{transform:'perspective(1000px) rotateX(-18deg) translateY(6%) scale(.86)',transformOrigin:'50% 0'},470);
      return;
    }
    // The picture coming out of the pocket becomes the print on the sheet.
    // Align their centres and reveal the folded edges around that point.
    const image=print.querySelector('img');
    const r=sheet.getBoundingClientRect(), p=image.getBoundingClientRect();
    const x=p.left+p.width/2, y=p.top+p.height/2;
    const dx=source.x-x, dy=source.y-y-scrollY;
    const ratio=source.ratio;
    const scale=Math.min(source.width,source.height*ratio)/Math.min(p.width,p.height*ratio);
    const hw=source.paperWidth/(2*scale), hh=source.paperHeight/(2*scale);
    const edges=[y-r.top-hh,r.right-x-hw,r.bottom-y-hh,x-r.left-hw].map(v=>Math.max(0,v)+'px');
    const transformOrigin=(x-r.left)+'px '+(y-r.top)+'px';
    appear(sheet,[
      {transformOrigin, transform:'translate('+dx+'px,'+dy+'px) rotate(-3deg) scale('+scale+')',clipPath:'inset('+edges.join(' ')+')'},
      {transformOrigin, transform:'translate(0,0) rotate(0) scale(1)',clipPath:'inset(0px 0px 0px 0px)'}
    ],500);
    appear($('fold'),{opacity:0,transform:'translateY(12px)'},220,275);
    appear(print.querySelector('.flip'),{opacity:0},200,100);
  }
  function liftedPrint() {
    const paper=$('breakSeal').querySelector('.insert'), image=paper.firstElementChild;
    const box=image.getBoundingClientRect();
    if(!image.naturalWidth || !box.width) return null;
    return {
      x:box.left+box.width/2, y:box.top+box.height/2,
      width:image.offsetWidth, height:image.offsetHeight, ratio:image.naturalWidth/image.naturalHeight,
      paperWidth:paper.offsetWidth, paperHeight:paper.offsetHeight
    };
  }
  const parent={letters:'cover',sealed:'letters',reading:'letters',closing:'letters',reply:'closing'};
  const headings={cover:'title',letters:'greeting',sealed:'occasion',reading:'subject',closing:'lastTitle',reply:'replyTitle'};
  const backLabel={letters:'Cover',reply:'Last note'};
  function show(next,i=0) {
    const prev=screen, previousIndex=selected;
    const source=prev==='letters'?sleeves[i].getBoundingClientRect():null;
    const bundle=prev==='cover'?$('bundle').getBoundingClientRect():null;
    const lifting=prev==='sealed' && next==='reading' && busy && !motion.matches;
    const lifted=lifting?liftedPrint():null;
    const l=letters[i];
    if(next==='reading' && locked(l)) next='sealed';
    if(next==='sealed' && opened[l.art]) next='reading';
    if(prev==='letters') stackY=scrollY;
    stop();
    screen=next; selected=i;
    for(const section of document.querySelectorAll('main > section')) section.hidden=section.id!==next;
    document.body.dataset.screen=next;
    $('back').hidden=next==='cover';
    $('back').lastElementChild.textContent=backLabel[next] || 'Letters';
    let focus=$(headings[next]);
    if(next==='cover') {
      draw(0); fitName();
      if(prev) {
        appear($('bundle'),{transform:'translateY(-25%) rotate(-11deg)'},500);
        focus=$('untie');
      }
    } else if(next==='letters') {
      refresh();
      if(prev==='cover') {
        stackY=0;
        const origin=bundle.top+bundle.height/2;
        sleeves.forEach((button,index)=>{
          const r=button.getBoundingClientRect();
          const dy=origin-(r.top+scrollY+r.height/2);
          const dx=bundle.left+bundle.width/2-r.left-r.width/2;
          appear(button,{transform:'translate('+dx+'px,'+dy+'px) rotate('+((index-2)*4)+'deg) scale(.9)'},610,index*48);
        });
        appear($('letters').querySelector('header'),{opacity:0,transform:'translateY(16px)'},510,120);
        audio.play('read');
      } else if(prev==='closing') focus=$('last').hidden?sleeves[previousIndex]:$('last');
      else if(prev) focus=sleeves[previousIndex];
    } else if(next==='sealed') {
      prepareEnvelope(l);
      const envelope=$('breakSeal').firstElementChild, dest=envelope.getBoundingClientRect();
      if(source) {
        const dx=source.left+source.width/2-dest.left-dest.width/2;
        const dy=source.top+source.height/2-(dest.top+scrollY+dest.height/2);
        appear(envelope,{transform:'translate('+dx+'px,'+dy+'px) rotate(-5deg) scale(.81)'},495);
      }
      appear($('sealed').querySelector('header'),{opacity:0},400);
    } else if(next==='reading') {
      unfold(l);
      liftPrint(lifted);
    } else if(next==='closing') {
      finalDue=false;
      deliveryStatus();
      audio.play('end');
      appear($('closing').firstElementChild,{transform:'translateY(36%) rotate(8deg)'},650);
      if(prev==='reply') focus=$('write');
    } else if(next==='reply') {
      window.preparePostcard(audio);
      appear($('reply').firstElementChild,{transform:'rotate(-6deg) translateY(10%)'},410);
    }
    if(prev) {
      window.scrollTo(0,next==='letters'?stackY:0);
      focus.focus({preventScroll:true});
      if(focus.tagName==='BUTTON') focus.scrollIntoView({block:'nearest'});
    }
  }

  // Put a strip of paper behind fixed controls once the sheet scrolls under them.
  window.addEventListener('scroll',()=>{
    document.body.classList.toggle('past-top',scrollY>7);
  },{passive:true});

  // Keep back from the sheet on the desk. A seal replaced by its letter
  // is one entry, so the browser's Back button never shows a phantom seal.
  let depth=history.state?.key===key ? history.state.level : 0, rewinding=false;
  function go(next,i=selected,replace=false) {
    // The Store owns Back and Close while a preview is open.
    if (source !== 'recipient') return show(next, i);
    const level=replace?depth:depth+1;
    try {
      history[replace?'replaceState':'pushState']({key,next,i,level},'');
      depth=level;
    } catch { depth=0; }
    show(next,i);
  }
  function back() {
    if(!parent[screen]) return;
    if(depth>0) history.back(); else go(parent[screen],selected,true);
  }
  window.addEventListener('popstate',({state})=>{
    if(state?.key===key && Object.hasOwn(headings,state.next)) {
      depth=state.level;
      if(rewinding) {
        rewinding=false;
        go('cover',0,true);
        return;
      }
      if(!lastNoteReady && (state.next==='closing' || state.next==='reply')) {
        go('letters',0,true);
        return;
      }
      show(state.next,state.i);
    }
  });
  try { history.scrollRestoration='manual'; } catch {}
  $('back').onclick=$('return').onclick=$('returnToStack').onclick=()=>{
    audio.start(); audio.play('tuck');
    back();
  };
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && !e.repeat) { e.preventDefault(); back(); }
  });
  $('last').onclick=()=>{audio.start();go('closing')};
  $('write').onclick=()=>{audio.start();audio.play('turn');go('reply')};
  $('replay').onclick=()=>{
    // Recreate the seals for this visit. Keep the original dates on disk.
    if(rewinding) return;
    opened={}; lastNoteReady=false; finalDue=false;
    audio.start(); audio.play('tuck');
    if(depth>0) {
      // The next pull begins a new history branch at the original cover.
      rewinding=true;
      history.go(-depth);
    } else go('cover',0,true);
  };
  $('fold').onclick=async()=>{
    if(busy) return;
    busy=true;
    audio.start(); audio.play('tuck');
    const token=epoch;
    const sheet=$('reading').firstElementChild;
    if(!motion.matches) {
      // Fold the exposed part of the letter up over the writing, then tuck it away.
      const size=Math.min(sheet.offsetHeight/2,innerHeight*.36);
      const leaf=document.createElement('div');
      leaf.className='fold-leaf';
      leaf.style.bottom=leaf.style.height=size+'px';
      leaf.innerHTML=icon('lotus');
      sheet.append(leaf);
      move(leaf,[{transform:'perspective(1050px) rotateX(-90deg)'},{transform:'perspective(1050px) rotateX(0deg)'}],230,160);
      await move(sheet,[{clipPath:'inset(0 0 0 0)'},{clipPath:'inset(0 0 '+size+'px 0)'}],170,0,'ease-in');
      if(token!==epoch) return;
      audio.play('tuck');
      await move(sheet,[{transformOrigin:'50% 78%'},{transformOrigin:'50% 78%',transform:'translateY(22vh) rotate(-6deg) scale(.58)'}],310,160,'ease-in');
    }
    if(token!==epoch) return;
    if(finalDue) go('closing',selected,true);
    else back();
  };
  $('breakSeal').onclick=async()=>{
    if(busy || locked(letters[selected])) return;
    busy=true;
    const token=epoch, panel=$('breakSeal'), flap=panel.querySelector('.flap'), insert=panel.querySelector('.insert');
    audio.start(); audio.play('crack');
    move(panel.querySelector('.primary'),[{opacity:1},{opacity:0}],160);
    move($('sealed').querySelector('header'),[{opacity:1},{opacity:0}],180);
    const envelope=panel.querySelector('.envelope');
    envelope.classList.add('cracked');
    const edge='54% 0,44% 34%,56% 48%,39% 67%,49% 74%,42% 100%';
    await Promise.all([-1,1].map(side=>{
      const half=panel.querySelector('.seal').cloneNode(true);
      half.classList.add('shard');
      half.style.clipPath='polygon('+edge+(side<0?',0 100%,0 0)':',100% 100%,100% 0)');
      envelope.append(half);
      return move(half,[
        {transform:'rotate(-7deg)'},
        {transform:'translate('+side*13+'%,-8%) rotate('+side*7+'deg)',offset:.25},
        {transform:'translate('+side*70+'%,140%) rotate('+side*53+'deg)',opacity:0}
      ],330,0,'ease-in');
    }));
    if(epoch!==token) return;
    audio.play('read');
    // Software renderers can paint a mirrored back face on top of the art.
    // Exchange the faces as the hinge passes edge-on as well as using CSS 3D.
    move(flap.querySelector('.front'),[{visibility:'visible'},{visibility:'hidden',offset:.41},{visibility:'hidden'}],440);
    move(flap.querySelector('.lining'),[{visibility:'hidden'},{visibility:'hidden',offset:.41},{visibility:'visible'}],440);
    await move(flap,[{transform:'rotateX(0)'},{transform:'rotateX(94deg)',offset:.41},{transform:'rotateX(179deg)'}],440);
    if(epoch!==token) return;
    flap.style.zIndex='0';
    audio.play('turn');
    await Promise.all([
      move(insert,[{transform:'translateY(0)'},{transform:'translateY(-65%) rotate(-3deg)',offset:.64},{transform:'translateY(-113%) rotate(-3deg)'}],590,0,'cubic-bezier(.4,0,.35,1)'),
      move(envelope,[{transform:'translateY(0)'},{transform:'translateY(27%)',offset:.64},{transform:'translateY(49%)'}],590,0,'cubic-bezier(.4,0,.35,1)')
    ]);
    if(epoch!==token) return;
    const pocket=envelope.getBoundingClientRect();
    go('reading',selected,true);
    if(!motion.matches && envelope.animate) {
      const empty=document.createElement('span');
      empty.className='envelope empty';
      empty.setAttribute('aria-hidden','true');
      empty.innerHTML='<span class="pocket"></span><span class="flap"><span class="lining"></span></span>';
      Object.assign(empty.style,{left:pocket.left+'px',top:pocket.top+'px',width:pocket.width+'px'});
      document.body.insertBefore(empty,document.querySelector('main'));
      move(empty,[{transform:'translateY(0)',opacity:1},{transform:'translateY(64%)',opacity:0}],380).then(()=>empty.remove());
    }
  };

  // A tap, keyboard press or deliberate horizontal pull all untie the bundle.
  const parcel=$('untie');
  let noClick=false;
  function runCord(start,end,dir,time,done) {
    const token=++epoch, t0=performance.now();
    function step(now) {
      if(token!==epoch) return;
      const t=motion.matches?1:Math.min(1,(now-t0)/time);
      const p=start+(end-start)*(t*t*(3-2*t));
      draw(p,dir);
      if(t<1) requestAnimationFrame(step); else done();
    }
    requestAnimationFrame(step);
  }
  function release(start=0,dir=1) {
    if(busy || screen!=='cover') return;
    busy=true;
    audio.start();
    if(start===0) audio.play('pull');
    parcel.setAttribute('data-loose','');
    const duration=840*(1-start);
    const token=epoch+1;
    setTimeout(()=>{ if(epoch===token) audio.play('release'); },motion.matches?0:Math.max(0,(.53-start)*800));
    runCord(start,1,dir,duration,()=>go('letters'));
  }
  parcel.onpointerdown=e=>{
    if(busy || !e.isPrimary || e.button!==0) return;
    audio.start();
    noClick=false;
    gesture={id:e.pointerId,x:e.clientX,amount:0,dir:1};
    parcel.setPointerCapture(e.pointerId);
  };
  parcel.onpointermove=e=>{
    if(gesture?.id!==e.pointerId) return;
    const delta=e.clientX-gesture.x;
    if(Math.abs(delta)<6 && !noClick) return;
    if(!noClick) audio.play('pull');
    noClick=true; gesture.dir=Math.sign(delta)||1;
    gesture.amount=Math.min(.72,Math.abs(delta)/(parcel.clientWidth*.48));
    if(!motion.matches) draw(gesture.amount,gesture.dir);
  };
  function lift(e) {
    if(gesture?.id!==e.pointerId) return;
    const {amount,dir}=gesture;
    gesture=null;
    if(!noClick) return;
    if(e.type==='pointerup' && amount>.24) release(amount,dir);
    else {
      busy=true;
      runCord(amount,0,dir,270,()=>{busy=false});
    }
  }
  parcel.onpointercancel=parcel.onlostpointercapture=parcel.onpointerup=lift;
  parcel.onclick=e=>{if(e.detail===0 || !noClick) release()};
  const checkDay=()=>{
    if(screen==='letters') refresh();
    if(screen==='closing') deliveryStatus();
    if(screen==='sealed' && !busy) prepareEnvelope(letters[selected]);
  };
  document.addEventListener('visibilitychange',()=>{if(!document.hidden) checkDay()});
  function midnight() {
    const tomorrow=new Date(); tomorrow.setHours(24,0,0,100);
    setTimeout(()=>{checkDay();midnight()},tomorrow-Date.now());
  }
  midnight();
  go(Object.keys(opened).length?'letters':'cover',0,true);
})();
