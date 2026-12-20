// Two paper recordings, plus a soft original fingerpicked waltz and the
// little knocks of the binding. The audio graph only starts on a gesture.
'use strict';
const sound = (() => {
  let context, out, room, next, tick = 0, enabled = ALBUM.sound;
  const turn = new Audio('assets/page-turn.mp3'), slip = new Audio('assets/page-related.mp3');
  const song = ALBUM.audio ? new Audio(ALBUM.audio) : null;
  if (song) {
    song.loop = true;
    song.volume = .46;
  }
  const parts = [
    [41,48,57,60,64],[40,48,55,60,62],[38,45,53,57,60],[36,43,52,57,60],
    [34,41,50,53,57],[33,41,48,53,60],[31,38,50,53,58],[36,43,52,55,62],
    [41,48,53,57,64],[45,52,55,60,64],[46,53,57,62,65],[45,52,57,60,64],
    [43,50,53,58,62],[36,43,52,58,62],[41,48,55,57,60],[36,43,55,58,64]
  ];
  const melody = [[69,67],[64,62],[65,69],[67],[65,62],[60,57],[58,62],[64],
                  [69,72],[71,69],[70,69],[67,64],[65,62],[64,67],[65],[]];
  const samples = new Map();
  function pluck(note,t,v) {
    if(!samples.has(note)) {
      const hz=440*2**((note-69)/12), rate=24000, b=context.createBuffer(1,rate*3,rate), s=b.getChannelData(0);
      for(let i=0;i<s.length;i++){
        const tm=i/rate, p=2*Math.PI*hz*tm;
        const strike=Math.min(1,tm*94)*Math.exp(-tm*(1.75+hz/600));
        s[i]=strike*(.53*Math.sin(p)+.2*Math.sin(p*1.002)+Math.exp(-tm*3)*(.19*Math.sin(2.001*p)+.08*Math.sin(3.003*p)));
      }
      samples.set(note,b);
    }
    const s=context.createBufferSource(), amp=context.createGain();
    s.buffer=samples.get(note);amp.gain.value=v;
    s.connect(amp);amp.connect(out);amp.connect(room);s.start(t);
  }
  function score() {
    if(song||!enabled||document.hidden||!context||context.state!=='running')return;
    if(next<context.currentTime-.1)next=context.currentTime;
    while(next<context.currentTime+.25){
      const n=Math.floor(tick/6)%16, b=tick%6, chord=parts[n], notes=melody[n];
      const index=[0,1,3,4,2,3][b];
      if(b!==5||n%2===0)pluck(chord[index],next,b===0?.066:.034);
      if(!b&&notes[0])pluck(notes[0],next+.046,.066);
      if(b===4&&notes[1])pluck(notes[1],next+.027,.052);
      tick++; next+=b%2?.331:.374;
    }
  }
  function unlock(){
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!enabled||document.hidden)return;
    if(song?.paused)song.play().catch(()=>{});
    if(!AC)return;
    if(!context) {
      try {
        context=new AC(); out=context.createGain(); out.connect(context.destination);
        room=context.createDelay();room.delayTime.value=.235;
        const repeat=context.createGain();repeat.gain.value=.23;
        room.connect(repeat);repeat.connect(room);repeat.connect(out);
        next=context.currentTime;if(!song)setInterval(score,145);
      }catch{context=null;return;}
    }
    if(context.state!=='running')context.resume().then(score).catch(()=>{});
    score();
  }
  function paper(clip,speed) {
    const other=clip===slip?turn:slip;
    other.pause();clip.currentTime=0;clip.playbackRate=speed;clip.volume=.95;
    clip.play().catch(()=>{});
  }
  function effect(name) {
    if(!enabled||document.hidden)return;
    unlock();
    if(name==='turn'||name==='open')paper(turn,name==='open'?.86:1.13);
    if(['lift','back','seal','drag'].includes(name))paper(slip,name==='lift'?1.04:1.27);
    if(!context)return;
    const t=context.currentTime;
    if(name==='seal'||name==='keep') {
      (name==='seal'?[65,69,72,76]:[69,72]).forEach((n,i)=>pluck(n,t+i*.12,.099));
    }
    const heavy=name==='land'||name==='open';
    if(heavy||name==='tap'||name==='keep'||name==='back'){
      const osc=context.createOscillator(), vol=context.createGain();
      const f=heavy?149:531;
      osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(f*.46,t+.068);
      vol.gain.setValueAtTime(0,t);vol.gain.linearRampToValueAtTime(heavy?.118:.045,t+.005);
      vol.gain.exponentialRampToValueAtTime(.0001,t+.098);
      osc.connect(vol).connect(out);osc.start(t);osc.stop(t+.12);
    }
  }
  function pause(){song?.pause();turn.pause();slip.pause();if(context)context.suspend().catch(()=>{});}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else if(context)unlock();});
  return {effect,unlock,get enabled(){return enabled;},toggle(){
    enabled=!enabled;
    if(enabled){unlock();effect('tap');}else pause();
  }};
})();
