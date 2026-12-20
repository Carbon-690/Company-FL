// Crossfade the background and the record independently of the gesture cues.
const sound = (() => {
  let ctx, out, hush, backgroundGain, recordGain;
  let on=true, started=false, recordPlaying=false, ending=false, stopping=false;
  let mix=0, fadeFrame=0;
  const backgroundLevel=.28, recordLevel=.63;
  const startFade=900, endFade=1200, pauseFade=320;
  const background = new Audio();
  background.preload='none';
  background.loop=true;
  background.volume=backgroundLevel;
  background.src=window.ASSETS?.background||'assets/background.mp3';
  const music = new Audio();
  music.preload='metadata';
  music.volume=0;

  function connectTrack(track,level){
    const gain=ctx.createGain();
    gain.gain.value=level;
    ctx.createMediaElementSource(track).connect(gain);
    gain.connect(ctx.destination);
    track.volume=1;
    return gain.gain;
  }
  function setMix(value){
    mix=value;
    const angle=value*Math.PI/2;
    const backgroundVolume=backgroundLevel*Math.cos(angle);
    const recordVolume=recordLevel*Math.sin(angle);
    if(backgroundGain){
      backgroundGain.setTargetAtTime(backgroundVolume,ctx.currentTime,.008);
      recordGain.setTargetAtTime(recordVolume,ctx.currentTime,.008);
    }else{
      background.volume=backgroundVolume;
      music.volume=recordVolume;
    }
  }
  function fadeTo(target,duration,done){
    cancelAnimationFrame(fadeFrame);
    const from=mix, start=performance.now();
    function step(now){
      const progress=Math.min(1,Math.max(0,(now-start)/duration));
      const eased=progress*progress*(3-2*progress);
      setMix(from+(target-from)*eased);
      if(progress<1)fadeFrame=requestAnimationFrame(step);
      else done?.();
    }
    fadeFrame=requestAnimationFrame(step);
  }
  function syncBackground(){
    if(!started||!on||document.hidden){background.pause();return}
    if(recordPlaying&&!ending&&!stopping&&mix===1)return;
    if(background.paused)background.play().catch(()=>{});
  }
  function fadeIntoRecord(){
    ending=false;
    fadeTo(1,startFade,()=>background.pause());
  }
  function fadeIntoBackground(duration,done){
    syncBackground();
    fadeTo(0,duration,done);
  }
  music.addEventListener('playing',()=>{
    if(music.paused||recordPlaying)return;
    recordPlaying=true;
    fadeIntoRecord();
  });
  function checkRecordEnd(){
    if(!recordPlaying||music.paused||stopping)return;
    const remaining=(music.duration-music.currentTime)/music.playbackRate*1000;
    if(remaining<=endFade){
      if(ending)return;
      ending=true;
      fadeIntoBackground(Math.max(1,remaining));
    }else if(ending)fadeIntoRecord();
  }
  music.addEventListener('timeupdate',checkRecordEnd);
  music.addEventListener('seeked',checkRecordEnd);
  function stopRecord(){
    if(music.paused||stopping)return;
    if(!recordPlaying||!on||document.hidden){music.pause();return}
    stopping=true;
    fadeIntoBackground(pauseFade,()=>{if(stopping)music.pause()});
  }
  function recordStopped(){
    if(!recordPlaying)return;
    const wasFadingBack=ending||stopping;
    recordPlaying=ending=stopping=false;
    if(wasFadingBack)syncBackground();
    else fadeIntoBackground(pauseFade);
  }
  music.addEventListener('pause',recordStopped);
  music.addEventListener('ended',recordStopped);
  music.addEventListener('error',recordStopped);
  const soft = () => {
    background.muted=music.muted=!on||document.hidden;
    if(ctx)out.gain.setTargetAtTime(on&&!document.hidden ? .67 : 0,ctx.currentTime,.021);
    syncBackground();
  };
  function start(){
    started=true;
    if(!on) return;
    if(!ctx){
      try {ctx = new (window.AudioContext||window.webkitAudioContext)()}catch{syncBackground();return}
      out = ctx.createGain(); out.gain.value=.67; out.connect(ctx.destination);
      hush = ctx.createBuffer(1,ctx.sampleRate*1.5,ctx.sampleRate);
      let a=hush.getChannelData(0); for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
      if(ctx.createMediaElementSource){
        backgroundGain=connectTrack(background,backgroundLevel);
        recordGain=connectTrack(music,0);
      }
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    syncBackground();
  }
  function note(hz, delay=0, dur=.32, vol=.12, slide=0, type='sine'){
    if(!ctx||!on||document.hidden)return;
    const g=ctx.createGain(),o=ctx.createOscillator(),t=ctx.currentTime+delay;
    o.type=type; o.frequency.value=hz;
    if(slide){o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(slide,t+dur*.73)}
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.006);
    g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    o.connect(g);g.connect(out);o.start(t);o.stop(t+dur+.015);
  }
  function puff(t,len,freq,vol=.1,to=.45){
    if(!ctx||!on||document.hidden)return;
    const now=ctx.currentTime+t,s=ctx.createBufferSource(),b=ctx.createBiquadFilter(),g=ctx.createGain();
    s.buffer=hush;b.type='bandpass';b.Q.value=.57;b.frequency.setValueAtTime(freq,now);
    b.frequency.exponentialRampToValueAtTime(freq*to,now+len);
    g.gain.setValueAtTime(.0001,now);g.gain.linearRampToValueAtTime(vol,now+len*.15);
    g.gain.exponentialRampToValueAtTime(.0001,now+len);
    s.connect(b);b.connect(g);g.connect(out);s.start(now);s.stop(now+len);
  }
  function twinkle(v,d=0,s=.087){note(v,d,1.07,s);note(2.01*v,d,.38,s*.2)}
  function cue(kind,n=0){
    if(!on)return;
    start();
    switch(kind){
      case 'pull': puff(0,.51,900,.14,3.5);puff(.21,.36,5100,.08);note(215,.27,.19,.12,670);break;
      case 'open': puff(.01,.48,510,.15,4);note(144,0,.33,.28,780);[587,740,880,1175,1480].forEach((v,i)=>twinkle(v,.09+i*.086));break;
      case 'page': puff(0,.32,2100,.091,.21);puff(.09,.29,4750,.043);note(138,.215,.12,.123,98);break;
      case 'flip': puff(0,.144,1800,.08);note(264,0,.09,.095,116);break;
      case 'shutter': puff(0,.077,1800,.47);puff(.105,.113,1450,.32);note(440,0,.128,.193,118);note(235,.098,.092,.19,363);puff(.27,.84,830,.1);note(198,.25,.85,.032,236,'triangle');break;
      case 'seal': note(384,0,.29,.26,86);puff(.01,.155,601,.22);twinkle(988,.124);twinkle(1480,.222);break;
      case 'win': [392,494,587,784,988].forEach((v,i)=>{twinkle(v,i*.064,.127);note(v*.5,.036+i*.061,.63,.077,0,'triangle')});break;
      case 'kiss': note(324,0,.224,.213,893);twinkle(1174,.19);twinkle(1397,.24);break;
      case 'beat': note(102,0,.234,.24,56);note(126,.154,.28,.213,63);break;
      case 'song':puff(0,.186,807,.117);note(360,.05,.12,.085,166);break;
      case 'tap':note(434,0,.134,.117,689);break;
      case 'move':puff(0,.35,750,.081,2.5);twinkle([587,659,740,880,988,1175][n%6],.046,.069);break;
      default:note(491,0,.146,.135,861);twinkle([587,659,740,880,988,1175][n%6],.055,.088);
    }
  }
  function toggle(){on=!on;soft();if(on)cue('pop');return on}
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)music.pause();soft();
    if(!document.hidden&&started&&on&&ctx?.state==='suspended')ctx.resume().catch(()=>{});
  });
  return {cue,start,toggle,stopRecord,music,get enabled(){return on}};
})();
