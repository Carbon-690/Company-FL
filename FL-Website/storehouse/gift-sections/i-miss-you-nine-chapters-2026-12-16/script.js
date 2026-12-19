(() => {
  'use strict';
  const config = window.gift;
  const $ = query => document.querySelector(query);
  const all = query => [...document.querySelectorAll(query)];
  const el = (tag, parent, text) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    parent.append(node);
    return node;
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const artwork = {
    moon:'assets/moon.webp', tea:'assets/tea.webp',
    camera:'assets/camera.webp', tape:'assets/tape.webp', envelope:'assets/envelope.webp',
    bear:'assets/bear.webp', daisies:'assets/daisies.webp', plane:'assets/plane.webp'
  };
  const icons = {
    down:'<path d="m5 9 7 7 7-7"/>',
    stars:'<path fill="currentColor" stroke="none" d="M10 2Q11 12 19 13Q11 14 10 24Q9 14 1 13Q9 12 10 2M19 0Q19 5 24 5Q19 6 19 11Q18 6 14 5Q18 5 19 0Z"/>',
    send:'<path d="m21 3-6 18-4-8-8-4 18-6Zm0 0L11 13"/>',
    left:'<path d="M20 12H4m7-7-7 7 7 7"/>',right:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
    close:'<path d="m5 5 14 14M19 5 5 19"/>',
    music:'<path d="M8 17V6l12-3v12M8 10l12-3"/><ellipse cx="5" cy="17.5" rx="3" ry="2.5"/><ellipse cx="17" cy="15.5" rx="3" ry="2.5"/>',
    pause:'<path stroke-width="3.5" d="M8 5v14M16 5v14"/>', play:'<path fill="currentColor" d="M7 4v16l13-8Z"/>',
    volume:'<path d="M4 9h4l5-4v14l-5-4H4ZM17 9q3 3 0 6m3-9q5 6 0 12"/>',
    again:'<path d="M3 4v6h6m-6 0a9 9 0 1 1 1 7"/>',
    rewind:'<path d="M4 3v5h5M4 8a9 9 0 1 1-.6 7M8 12l2-1.5V16"/><rect x="13" y="10.5" width="3.5" height="5.5" rx="1.6"/>',
    forward:'<path d="M20 3v5h-5m5 0a9 9 0 1 0 .6 7M8 12l2-1.5V16"/><rect x="13" y="10.5" width="3.5" height="5.5" rx="1.6"/>'
  };
  function icon(node, key) {
    node.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + icons[key] + '</svg>';
  }
  all('[data-icon]').forEach(node => icon(node,node.dataset.icon));
  document.title = 'I miss you, ' + config.recipient + '.';
  $('#greeting').textContent = 'Hey, ' + config.recipient;
  $('#intro').textContent = config.introduction;
  all('.moon').forEach(node => node.src = artwork.moon);
  $('#goodnight').textContent = 'Goodnight, ' + config.recipient + '.';
  $('#closing').textContent = config.closing;
  $('.signed').textContent = 'With love, ' + config.sender;

  const pages = $('#pages'), scenes = all('.scene');
  const detail = $('#detail');
  const sky = nightSky(reduced);
  let page = 0;
  const onScene = name => document.body.dataset.scene === name;
  const sleepTime = ms => reduced.matches ? 0 : ms;
  function focus(node) {
    node.tabIndex = -1;
    node.focus({preventScroll:true});
  }
  function centerOf(node) {
    const box = node.getBoundingClientRect();
    return [box.left + box.width/2,box.top + box.height/2];
  }
  function reveal(node) {
    const overflow = node.getBoundingClientRect().bottom - $('nav').getBoundingClientRect().top;
    if (overflow > 0) pages.scrollBy({top:overflow + 12, behavior:reduced.matches?'instant':'smooth'});
  }
  function picture(button,asset) {
    const img = el('img',button);
    img.alt = '';
    img.src = artwork[asset];
    return img;
  }
  function showThought(node,text) {
    node.textContent = text;
    if (!reduced.matches) {
      node.getAnimations().forEach(a=>a.cancel());
      node.animate([{opacity:.25,transform:'translateY(8px)'},{opacity:1,transform:'none'}],
        {duration:340,easing:'ease-out'});
    }
    reveal(node);
  }
  const threads = [[7,26],[15,14],[23,21],[74,16],[81,27],[88,17]];
  for (const [i,[left,height]] of threads.entries()) {
    const thread = el('i',$('.hangings'));
    thread.style.left = left+'%';
    thread.style.height = height+'%';
    thread.style.animationDelay = -i*1.7+'s';
    el('b',thread);
  }
  $('.orbit').onclick = e => {
    sky.shoot();
    sky.burst(...centerOf(e.currentTarget),26,155);
    ring(4);
  };
  // One audio element serves both the corner control and the full player.
  const audio = $('#music');
  let musicEnabled = true;
  const time = seconds => Math.floor(seconds/60) + ':' + String(Math.floor(seconds%60)).padStart(2,'0');
  const fill = slider => slider.style.setProperty('--position', (100 * slider.value / slider.max) + '%');
  $('#song').textContent = config.music.title;
  $('#dedication').textContent = config.music.dedication;
  // Simple file servers may ignore byte ranges. Give the player a seekable copy.
  const file = config.music.file;
  if (/^https?:$/.test(location.protocol) && !file.startsWith('data:')) {
    fetch(file).then(response => {
      if (!response.ok) throw new Error('Music unavailable');
      return response.blob();
    }).then(blob => { audio.src = URL.createObjectURL(blob); })
      .catch(() => { audio.src = file; });
  } else audio.src = file;
  audio.volume = Number($('#volume').value);
  $('#volume').oninput = e => { audio.volume = Number(e.target.value); fill(e.target); };
  fill($('#volume'));
  const updateMusic = () => {
    const playing = !audio.paused;
    document.body.classList.toggle('listening',playing);
    $('#sound').classList.toggle('playing',playing);
    for (const button of [$('#sound'), $('#play'), $('.record')]) {
      button.setAttribute('aria-label', playing ? 'Pause music' : 'Play music');
      if (button.id) icon(button, playing ? 'pause' : button.id === 'play' ? 'play' : 'music');
    }
  };
  function tryPlay() {
    if (musicEnabled && audio.paused && !document.hidden) {
      audio.play().catch(e => {
        if (e.name !== 'AbortError') $('#musicStatus').textContent = 'Tap play to try the music again.';
        updateMusic();
      });
    }
  }
  $('.record').onclick = $('#sound').onclick = $('#play').onclick = () => {
    musicEnabled = audio.paused;
    if (musicEnabled) tryPlay();
    else audio.pause();
  };
  function setTime() {
    if (!Number.isFinite(audio.duration)) return;
    $('#duration').textContent = time(audio.duration);
    $('#elapsed').textContent = time(audio.currentTime);
    $('#seek').max = audio.duration;
    $('#seek').value = audio.currentTime;
    $('#seek').setAttribute('aria-valuetext',time(audio.currentTime));
    fill($('#seek'));
    $('.arm').style.setProperty('--progress',(audio.currentTime/audio.duration*18)+'deg');
  }
  audio.onloadedmetadata = audio.ontimeupdate = setTime;
  audio.onplaying = () => { $('#musicStatus').textContent = ''; updateMusic(); };
  audio.onpause = updateMusic;
  $('#seek').oninput = e => {audio.currentTime = +e.target.value; setTime();};
  all('[data-skip]').forEach(node => node.onclick = () => {
    if (Number.isFinite(audio.duration)) audio.currentTime = Math.max(0,Math.min(audio.duration-.1,audio.currentTime + Number(node.dataset.skip)));
  });
  let resume = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { resume = !audio.paused; audio.pause(); }
    else if (resume) { resume = false; tryPlay(); }
  });
  updateMusic();

  // Soft pentatonic bell tones follow the same pause and volume controls as Moonrise.
  let bells;
  const pitches = [554.37,622.25,698.46,830.61,932.33];
  function ring(i) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio || audio.paused || !audio.volume || document.hidden) return;
    bells ??= new Audio();
    if (bells.state === 'suspended') bells.resume();
    const tone = bells.createOscillator(), gain = bells.createGain(), now = bells.currentTime;
    tone.frequency.value = pitches[i%5] * (i >= 5 ? 2 : 1);
    tone.connect(gain).connect(bells.destination);
    gain.gain.setValueAtTime(0,now);
    gain.gain.linearRampToValueAtTime(.054*audio.volume,now+.021);
    gain.gain.exponentialRampToValueAtTime(.0001,now+1);
    tone.start(); tone.stop(now+1.02);
  }
  // Let the reader scrub by turning the record, without turning a drag into a pause.
  const vinyl = $('.record');
  let turn, scrubbed = false, rotation = 0;
  function angle(e) {
    const [x,y] = centerOf(vinyl);
    return Math.atan2(e.clientY-y, e.clientX-x);
  }
  vinyl.onpointerdown = e => {
    if (!e.isPrimary || e.button) return;
    scrubbed=false;
    turn=angle(e);
    vinyl.setPointerCapture(e.pointerId);
  };
  vinyl.onpointermove = e => {
    if (turn == null || !e.isPrimary || !Number.isFinite(audio.duration)) return;
    const a=angle(e), diff = Math.atan2(Math.sin(a-turn),Math.cos(a-turn));
    if (!scrubbed && Math.abs(diff)<.08) return;
    scrubbed=true;
    turn=a;
    rotation+=diff;
    vinyl.firstElementChild.style.rotate=rotation+'rad';
    audio.currentTime = Math.max(0,Math.min(audio.duration-.1, audio.currentTime+diff*3));
    setTime();
  };
  vinyl.onlostpointercapture = () => { turn=null; };
  vinyl.addEventListener('click',e=>{
    if (e.detail && scrubbed) e.stopImmediatePropagation();
  },true);

  const paper = $('.letter .paper'), seal = $('#unseal'), more = $('#more');
  const invitation = $('.invitation'), rest = $('#rest');
  $('time').textContent = config.date;
  $('.address').textContent = 'For ' + config.recipient;
  $('.paper h3').textContent = 'Dear ' + config.recipient + ',';
  config.letter.forEach((p,i) => {
    const line = document.createElement('p');
    line.textContent=p;
    if (i<2) $('#paragraphs').append(line);
    else rest.insertBefore(line,$('#signature'));
  });
  $('#signature').textContent = 'Yours, ' + config.sender;
  picture(paper,'daisies');
  function foldLetter() {
    invitation.hidden = false;
    paper.hidden = true;
    seal.classList.remove('opening');
    more.hidden = config.letter.length<=2;
    more.setAttribute('aria-expanded',String(more.hidden));
    rest.hidden = !more.hidden;
  }
  foldLetter();
  let opening;
  function unfold() {
    seal.classList.remove('opening');
    invitation.hidden = true;
    paper.hidden = false;
    if (onScene('letter')) focus($('.paper h3'));
  }
  seal.onclick = () => {
    if (seal.classList.contains('opening')) return;
    sky.burst(...centerOf($('.wax')),22);
    ring(1);
    seal.classList.add('opening');
    opening=setTimeout(unfold,sleepTime(850));
  };
  more.onclick = () => {
    const start=paper.getBoundingClientRect();
    more.setAttribute('aria-expanded','true');
    more.hidden=true;
    rest.hidden=false;
    const end=paper.getBoundingClientRect();
    if (!reduced.matches) {
      paper.animate([
        {translate:'0 '+(start.top-end.top)+'px',clipPath:'inset(0 0 '+(end.height-start.height)+'px 0)'},
        {translate:'0 0',clipPath:'inset(0)'}
      ],{duration:540,easing:'cubic-bezier(.23,.73,.24,1)'});
    }
    focus(rest);
    reveal(rest);
    ring(3);
  };

  // Each star draws one segment. Tapping in any order or drawing in either
  // direction completes the same heart, without locking access to later scenes.
  const stars = [[50,19],[34,7],[15,10],[7,27],[17,47],[36,64],[50,75],[67,61],[86,43],[93,23],[75,7]];
  const heart = $('#heartSky'), lit = new Set();
  $('#initials').textContent = [config.sender,config.recipient].map(s=>Array.from(s.trim())[0]).join(' + ');
  const echo = $('#beacon svg');
  const outline = document.createElementNS('http://www.w3.org/2000/svg','polygon');
  outline.setAttribute('points',stars.join(' '));
  outline.setAttribute('pathLength','1');
  echo.append(outline);
  stars.forEach(([x,y], i) => {
    const point = document.createElementNS('http://www.w3.org/2000/svg','circle');
    point.setAttribute('cx',x);point.setAttribute('cy',y);point.setAttribute('r','1.9');
    point.style.setProperty('--i',i);
    echo.append(point);
    const segment = document.createElementNS('http://www.w3.org/2000/svg','path');
    segment.setAttribute('d','M'+[x,y].join(' ')+'L'+stars[(i+1)%stars.length].join(' '));
    segment.setAttribute('pathLength','1');
    $('#heartSky svg').append(segment);
    const star = el('button',heart);
    star.style.left=x+'%';star.style.top=y/80*100+'%';
    star.style.setProperty('--i',i);
    star.setAttribute('aria-label','Memory '+(i+1));
    star.setAttribute('aria-pressed','false');
    star.onclick = () => {
      all('#heartSky button').forEach(b=>b.classList.toggle('active',b===star));
      showThought($('#memory'),config.stars[i]);
      ring(i);
      if (lit.has(i)) return;
      lit.add(i);
      star.setAttribute('aria-pressed','true');
      segment.classList.add('lit');
      sky.burst(...centerOf(star),12,56);
      if (lit.size===stars.length) {
        heart.classList.add('whole');
        sky.burst(...centerOf(heart),65,heart.clientWidth*.67);
        sky.shoot();
      }
    };
  });
  let tracing;
  function touchStar(e) {
    const over=document.elementFromPoint(e.clientX,e.clientY)?.closest('#heartSky button');
    if (!over || over===tracing) return;
    tracing=over;over.click();
  }
  heart.onpointerdown=e=>{
    if (!e.isPrimary || e.button) return;
    heart.setPointerCapture(e.pointerId);
    touchStar(e);
  };
  heart.onpointermove=e=> { if (heart.hasPointerCapture(e.pointerId)) touchStar(e); };
  heart.onlostpointercapture=()=>{ tracing=null; };
  heart.addEventListener('click',e=>{ if (e.detail) e.stopPropagation(); },true);

  // A picture turns over and a folded note slips out. Both land on the
  // same readable piece of stationery, even on a narrow phone.
  function readNote(button,caption,message,asset) {
    const isNote=button.closest('#notes');
    const photo=$('#detail img'), card=$('#detail .paper');
    $('#caption').textContent=caption;
    $('#message').textContent=message;
    $('#detail .signed').textContent='♡  '+config.sender;
    photo.src=artwork[asset];
    button.classList.add('opened','seen');
    button.setAttribute('aria-expanded','true');
    const box=button.getBoundingClientRect();
    detail.showModal();
    detail.scrollTop=0;
    const [cx,cy]=centerOf(card);
    const translate='translate('+(box.x+box.width/2-cx)+'px,'+(box.y+box.height/2-cy)+'px)';
    const size=Math.min(.85,box.width/card.offsetWidth);
    ring(isNote?2:4);
    if (reduced.matches) return;
    card.animate([
      {opacity:0,transform:translate+' scale('+size+') '+(isNote?'rotateX(55deg)':'rotateY(-96deg)')},
      {opacity:1,offset:.32},
      {transform:'translateY(-5px) rotate(1deg)',offset:.8},
      {transform:'none'}
    ],{duration:550,delay:isNote?180:120,fill:'backwards',easing:'cubic-bezier(.22,.72,.2,1)'});
  }
  detail.onclose = () => {
    all('.opened').forEach(node=>{
      node.classList.remove('opened');
      node.setAttribute('aria-expanded','false');
    });
  };
  detail.onclick=e=>{if(e.target===detail) detail.close();};
  $('#putBack').onclick=()=>detail.close();
  function piece(group,label,i) {
    const button=el('button',$(group));
    button.setAttribute('aria-haspopup','dialog');
    button.setAttribute('aria-expanded','false');
    button.setAttribute('aria-label',label);
    button.style.setProperty('--i',i);
    button.style.setProperty('--angle',[-6,4,-3,5,-4,6][i%6]+'deg');
    return button;
  }
  config.reminders.forEach(([asset,label,text],i)=>{
    const button=piece('#reminders',label,i);
    const face=el('span',button);
    picture(face,asset);
    el('span',face,label);
    button.onclick=()=>readNote(button,label,text,asset);
  });
  config.letters.forEach(([title,message],i)=>{
    const button=piece('#notes','Open when '+title,i);
    const mail=el('span',button);
    mail.className='mail';
    for (const part of ['insert','pocket','lid','wax']) el('span',mail,part==='wax'?'♥':'').className=part;
    el('span',mail,title).className='address';
    button.onclick=()=>readNote(button,'Open when '+title,message,'envelope');
  });

  const meter=$('.meter'), number=$('#number'), measure=$('#measure'), result=$('#result');
  const initialResult=result.textContent;
  const compact=new Intl.NumberFormat('en-US',{notation:'compact'});
  const swirl=$('#swirl');
  const ink=swirl.getContext('2d');
  swirl.width=swirl.height=680;
  ink.translate(340,340);
  let countingSince=null, counted=false, counterFrame;
  function countStars(now) {
    const t = counted ? 1 : countingSince==null ? 0 : Math.min(1,(now-countingSince)/3400);
    if (countingSince!=null) {
      if (t>=1 || reduced.matches) {
        counted=true;countingSince=null;
        number.textContent='∞';
        meter.classList.add('infinite');
        result.textContent='We ran out of stars. I’m still counting.';
        measure.disabled=false;
        measure.textContent='Count again';
        if (onScene('counting')) {sky.burst(...centerOf(meter),76,meter.clientWidth*.68);ring(5);}
      } else {
        number.textContent=compact.format(Math.round(10**(t*8.8)));
      }
    }
    ink.clearRect(-340,-340,680,680);
    const progress=counted?1:Math.min(1,Math.max(0,(t-.76)/.24));
    const blend=progress*progress*(3-2*progress);
    const cycle=now/1000;
    // The orbit tightens as the count accelerates, then splits into two loops.
    for(let i=0;i<206;i++){
      const angle=i/206*2*Math.PI;
      const a=angle+cycle*.16+t*t*13;
      const radius=(232+Math.sin(i*22.5)*28+Math.sin(i*8+cycle)*25)*(1-.4*t);
      const b=angle+cycle*.36;
      const x=radius*Math.cos(a)*(1-blend)+blend*(272+Math.sin(i*14)*9)*Math.sin(b);
      const y=radius*Math.sin(a)*(1-blend)+blend*(128+Math.cos(i*31)*8)*Math.sin(2*b);
      const alpha=.58+.4*Math.cos(i*53+cycle*2.4);
      const r=(i%13===0?8:3)*alpha+blend;
      ink.fillStyle=i%3===0?'#fff7df':'#ffcd7f';
      ink.globalAlpha=alpha;
      if(i%13===0) sky.glint(ink,x,y,r*2);
      else {ink.beginPath();ink.arc(x,y,r,0,Math.PI*2);ink.fill();}
    }
    if (onScene('counting') && !reduced.matches) counterFrame=requestAnimationFrame(countStars);
  }
  measure.onclick=()=>{
    counted=false;number.textContent='1';
    meter.classList.remove('infinite');
    measure.disabled=true;
    measure.textContent='Counting…';
    result.textContent='One for every time I’ve thought of you…';
    countingSince=performance.now();
    ring(0);
    if (reduced.matches) countStars(countingSince);
  };

  // A cubic flight path in viewport coordinates. The nose follows its tangent.
  // The last spark becomes a light in the sky instead of snapping the plane back.
  const plane=$('#plane'), beforeFlight=$('.beforeFlight'), afterFlight=$('.afterFlight');
  $('#plane img').src=artwork.plane;
  let flights=0, flightFrame, flying=false, pull;
  function groundPlane() {
    cancelAnimationFrame(flightFrame);
    flying=false; pull=null;
    beforeFlight.hidden=false; afterFlight.hidden=true;
    plane.style.transform='';
    plane.disabled=$('#launch').disabled=false;
    $('.flight').classList.remove('sent','flying');
    if (onScene('flight')) sky.change('flight');
  }
  function landed() {
    flights++;
    flying=false;
    $('.flight').classList.remove('flying');
    $('.flight').classList.add('sent');
    sky.change('sent');
    beforeFlight.hidden=true;afterFlight.hidden=false;
    $('#signals').textContent=flights===1?'One wish in the night sky.':flights+' wishes in the night sky.';
    focus($('#signals'));
    sky.burst(innerWidth*.78,innerHeight*.22,48,130);
    ring(5);
  }
  function launch(dx=0,dy=0) {
    if (flying || beforeFlight.hidden) return;
    flying=true;pull=null;
    plane.style.transform='';
    plane.disabled=$('#launch').disabled=true;
    if (reduced.matches) return landed();
    const [x,y]=centerOf(plane);
    const w=innerWidth, h=innerHeight;
    const start=performance.now();
    $('.flight').classList.add('flying');
    ring(3);
    // Three connected curves form a banked loop. Each segment starts
    // in the direction of the previous one, even after a hand launch.
    const path = [
      [[x+dx,y+dy],[w*.13,h*.74],[w*.94,h*.72],[w*.66,h*.45]],
      [[w*.66,h*.45],[w*.38,h*.18],[w*.12,h*.64],[w*.46,h*.49]],
      [[w*.46,h*.49],[w*.60,h*.429],[w*.69,h*.27],[w*.78,h*.22]]
    ];
    function position(t) {
      const i=Math.min(2,Math.floor(t*3)), s=t*3-i, u=1-s;
      const [a,b,c,d]=path[i];
      return [0,1].map(k=>u**3*a[k]+3*u*u*s*b[k]+3*u*s*s*c[k]+s**3*d[k]);
    }
    function fly(now) {
      const t=Math.min(1,(now-start)/2930);
      const s=t*t*(3-2*t);
      const [px,py]=position(s);
      const [nx,ny]=position(Math.min(1,s+.002));
      const roll=s<.09 ? -s*95 : Math.atan2(ny-py,nx-px)*180/Math.PI+34;
      const scale=.028+.972*(1-s)**2;
      plane.style.transform='translate('+(px-x)+'px,'+(py-y)+'px) rotate('+roll+'deg) scale('+scale+')';
      if(t<.98) sky.burst(px,py,2,10);
      if(t<1) flightFrame=requestAnimationFrame(fly);
      else landed();
    }
    flightFrame=requestAnimationFrame(fly);
  }
  plane.onpointerdown=e=>{
    if (!e.isPrimary || e.button || flying) return;
    plane.setPointerCapture(e.pointerId);
    pull={x:e.clientX,y:e.clientY};
  };
  plane.onpointermove=e=>{
    if(!pull || !e.isPrimary || reduced.matches) return;
    plane.style.transform='translate('+(e.clientX-pull.x)+'px,'+(e.clientY-pull.y)+'px) rotate(-8deg)';
  };
  plane.onpointerup=e=>{ if (pull && e.isPrimary) launch(e.clientX-pull.x,e.clientY-pull.y); };
  plane.onpointercancel=()=>{pull=null;if (!flying) plane.style.transform='';};
  plane.onclick=$('#launch').onclick=()=>launch();
  $('#another').onclick=()=>{groundPlane();plane.focus({preventScroll:true});};
  $('#land').onclick=()=>go(scenes.length-1);

  let leaving;
  function go(index) {
    if (index<0 || index>=scenes.length || index===page) return;
    if (page===0) tryPlay();
    if (onScene('letter') && seal.classList.contains('opening')) {clearTimeout(opening);unfold();}
    if (onScene('counting')) cancelAnimationFrame(counterFrame);
    if (onScene('flight') && flying) groundPlane();
    const dir=index>page?1:-1;
    const prev=scenes[page], next=scenes[index];
    // Finish just the previous exit if the reader navigates faster than the animation.
    leaving?.finish();
    prev.inert=true;
    prev.classList.add('out');
    if (reduced.matches) prev.hidden=true;
    else {
      const scroll=pages.scrollTop;
      leaving=prev.animate([
        {opacity:1,transform:'translateY('+-scroll+'px)'},
        {opacity:0,transform:'translate('+-dir*5+'vw,'+(-scroll-15)+'px) scale('+(dir===1?1.16:.82)+')'}
      ],{duration:360,easing:'ease-in',fill:'forwards'});
      leaving.onfinish=e=>{
        if (prev.inert) prev.hidden=true;
        e.target.cancel();
        if (leaving===e.target) leaving=null;
      };
    }
    page=index;
    next.classList.remove('out');
    next.getAnimations().forEach(a=>a.cancel());
    next.inert=false;next.hidden=false;
    const name=next.classList[1];
    document.body.dataset.scene=name;
    sky.change(name==='flight' && afterFlight.hidden===false?'sent':name,dir);
    if (!reduced.matches) {
      next.animate([
        {opacity:0,transform:'translateX('+dir*4+'vw) scale('+(dir===1?.82:1.14)+')'},
        {opacity:1,transform:'none'}
      ],{delay:195,duration:635,easing:'cubic-bezier(.16,.79,.19,1)',fill:'backwards'});
    }
    $('nav').hidden=page===0;
    $('#next').hidden=name==='end';
    $('#again').hidden=name!=='end';
    pages.scrollTop=0;
    if (name==='counting') countStars(performance.now());
    if (name==='end') sky.shoot();
    const heading=[...next.querySelectorAll('h1,h2,h3')].find(node=>!node.closest('[hidden]'));
    focus(heading);
  }
  $('#enter').onclick=$('#next').onclick=()=>go(page+1);
  $('#prev').onclick=()=>go(page-1);
  $('#again').onclick=()=>{
    foldLetter();
    all('.seen,.active,.lit').forEach(node=>node.classList.remove('seen','active','lit'));
    all('[aria-pressed=true]').forEach(node=>node.setAttribute('aria-pressed','false'));
    lit.clear();heart.classList.remove('whole');
    $('#memory').textContent='';
    countingSince=null;counted=false;
    meter.classList.remove('infinite');
    number.textContent='0';result.textContent=initialResult;
    measure.disabled=false;measure.textContent='Start counting';
    groundPlane();flights=0;
    rotation=0;vinyl.firstElementChild.style.rotate='';
    audio.pause();audio.currentTime=0;
    go(0);
  };
  document.addEventListener('keydown',e=>{
    if (detail.open || e.target instanceof HTMLInputElement || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key==='ArrowRight') go(page+1);
    if (e.key==='ArrowLeft') go(page-1);
  });
  // The constellation, plane, record and sliders own their drag gestures.
  let start, swiped;
  pages.addEventListener('pointerdown',e=>{
    swiped=false;
    start=e.isPrimary && !e.button && !e.target.closest('input,label,#heartSky,#plane,.record')?e:null;
  });
  pages.addEventListener('pointercancel',()=>start=null);
  pages.addEventListener('pointerup',e=>{
    if (!start || e.pointerId!==start.pointerId) return;
    const dx=e.clientX-start.clientX, dy=e.clientY-start.clientY;
    start=null;
    if (Math.abs(dx)>55 && Math.abs(dx)>Math.abs(dy)*1.65) {
      swiped=true;
      go(page+(dx<0?1:-1));
    }
  });
  pages.addEventListener('click',e=>{
    if (swiped && e.detail) e.stopPropagation();
    swiped=false;
  },true);
  reduced.addEventListener('change',()=>{
    if (onScene('counting')) {cancelAnimationFrame(counterFrame);countStars(performance.now());}
    if (flying && reduced.matches) {cancelAnimationFrame(flightFrame);landed();}
  });
})();
