// All sounds are generated here. Slow filtered surf, sparse plucked strings,
// and short, differently shaped transients for silk, paper and sealing wax.
function shoreline(button, storageKey) {
  const Engine=window.AudioContext || window.webkitAudioContext;
  if(!Engine) { button.hidden=true; return {start(){}, play(){}}; }
  let context, output, noise, timer, step=0, muted=false;
  try { muted = localStorage.getItem(storageKey)==='off'; } catch {}
  function update() {
    button.classList.toggle('muted',muted);
    button.setAttribute('aria-label',muted?'Turn sound on':'Mute sound');
  }
  function gain(target,when,volume,attack,duration) {
    const env=context.createGain();
    env.gain.setValueAtTime(.0001,when);
    env.gain.linearRampToValueAtTime(volume,when+attack);
    env.gain.exponentialRampToValueAtTime(.0001,when+duration);
    env.connect(target);
    return env;
  }
  function pluck(pitch,delay,volume=.038,duration=2.7) {
    const when=context.currentTime+delay;
    const harmonics=[1,.26,.09,.05];
    harmonics.forEach((level,i)=>{
      const wave=context.createOscillator();
      wave.frequency.value=pitch*(i+1)*(1+i*.0008);
      wave.connect(gain(output,when,level*volume,.016,duration/(1+.6*i)));
      wave.start(when); wave.stop(when+duration+.1);
    });
  }
  function brush(delay,length,hz,volume,endHz=hz,attack=.013) {
    const when=context.currentTime+delay;
    const filter=context.createBiquadFilter(), source=context.createBufferSource();
    source.buffer=noise; filter.type='bandpass'; filter.Q.value=.72;
    filter.frequency.setValueAtTime(hz,when);
    filter.frequency.exponentialRampToValueAtTime(endHz,when+length);
    source.connect(filter); filter.connect(gain(output,when,volume,attack,length));
    source.start(when,Math.random()); source.stop(when+length);
  }
  function music() {
    if(!muted && !document.hidden) {
      const chord=[[196,294,440,587],[164.81,247,392,494],[130.81,196,330,440],[146.83,220,294,392]][step%4];
      const pattern=[[0,2,3,1],[0,1,2],[0,3,2,1],[0,1,3]][step%4];
      pattern.forEach((note,i)=>pluck(chord[note],[.2,.94,2.2,3.6][i],i===0?.035:.023,4.7));
      step++;
    }
    timer=setTimeout(music,6700);
  }
  function ocean() {
    const src=context.createBufferSource();
    src.buffer=noise; src.loop=true; src.connect(makeWave(610,.032,.135));
    src.connect(makeWave(1800,.010,.104));
    src.start();
    function makeWave(hz,level,frequency) {
      const f=context.createBiquadFilter(), levelNode=context.createGain();
      f.type='lowpass'; f.frequency.value=hz;
      f.connect(levelNode); levelNode.gain.value=level;
      const swell=context.createOscillator(), depth=context.createGain();
      swell.frequency.value=frequency; depth.gain.value=level*.71;
      swell.connect(depth); depth.connect(levelNode.gain); swell.start();
      levelNode.connect(output);
      return f;
    }
  }
  function start() {
    if(muted || document.hidden) return;
    try {
      if(!context) {
        context=new Engine();
        output=context.createGain(); output.connect(context.destination);
        noise=context.createBuffer(1,context.sampleRate*4,context.sampleRate);
        const data=noise.getChannelData(0);
        for(let n=0; n<data.length; n++) data[n]=Math.random()*2-1;
        ocean(); music();
      }
      if(context.state!=='running') context.resume().catch(()=>{});
      output.gain.setTargetAtTime(.84,context.currentTime,.014);
    } catch { button.hidden=true; }
  }
  function play(kind) {
    if(!context || !output || muted || document.hidden) return;
    if(kind==='pull') {
      brush(0,.33,3400,.095,820,.06); brush(.08,.22,2650,.042,1920);
    } else if(kind==='release') {
      brush(0,.35,830,.14,4700,.06); pluck(660,.04,.037,.43); pluck(880,.095,.025,.45);
    } else if(kind==='crack') {
      brush(0,.097,2700,.48,990,.002); brush(.05,.091,4200,.28,3400,.002);
      brush(.11,.18,1250,.16,660,.005); pluck(205,0,.092,.106);
    } else if(kind==='read' || kind==='tuck' || kind==='turn') {
      const down=kind==='tuck';
      brush(0,.46,down?3100:760,.155,down?760:3900,.07);
      for(let i=0;i<7;i++) brush(i*.036,.085,1600+Math.random()*3200,.031);
      brush(.24,.205,610,.17,420,.017);
      if(kind==='turn') pluck(785,.26,.023,.91);
    } else if(kind==='end') {
      [294,392,493.88,587,880].forEach((f,i)=>pluck(f,.22*i,.046,3));
    }
  }
  update();
  button.onclick=()=>{
    muted=!muted; update();
    try { localStorage.setItem(storageKey,muted?'off':'on'); } catch {}
    if(muted && context) {
      output.gain.cancelScheduledValues(context.currentTime);
      output.gain.setValueAtTime(0,context.currentTime);
    } else { start(); if(context) pluck(587,0); }
  };
  document.addEventListener('visibilitychange',()=>{
    if(!context) return;
    if(document.hidden) { clearTimeout(timer); context.suspend().catch(()=>{}); }
    else { music(); start(); }
  });
  return {start,play};
}
