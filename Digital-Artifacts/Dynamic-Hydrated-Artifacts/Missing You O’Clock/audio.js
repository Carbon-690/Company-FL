// Music starts under the first gesture. Keep the record player and master mute separate.
const sound = (() => {
  let context, effects, noise, muted = false, started = false;
  const song = new Audio(diary.music);
  song.loop = true;
  song.volume = .35;
  function unlock() {
    if (!window.AudioContext) return;
    if (!context) {
      context = new AudioContext();
      effects = context.createGain();
      effects.connect(context.destination);
      noise = context.createBuffer(1,context.sampleRate*2,context.sampleRate);
      const data = noise.getChannelData(0);
      for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
    }
    if(context.state === 'suspended') context.resume().catch(()=>{});
  }
  function play(){
    started = true;
    song.play().catch(()=>{});
  }
  function start(){
    unlock();
    if(!started&&!muted) play();
  }
  function mute(value){
    unlock();
    song.muted = muted = value;
    if(effects) effects.gain.value = muted ? 0 : 1;
    if(!muted && !started) play();
  }
  // A short attack keeps touches crisp while avoiding a pop on the output.
  function note(hz,vol,duration,delay=0,end=hz,type='sine'){
    if(!context||muted)return;
    const t=context.currentTime+delay;
    const voice=context.createOscillator(),gain=context.createGain();
    voice.type=type;
    voice.frequency.setValueAtTime(hz,t);
    voice.frequency.exponentialRampToValueAtTime(end,t+duration);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(vol,t+.007);
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    voice.connect(gain).connect(effects);
    voice.start(t);voice.stop(t+duration+.01);
  }
  function rustle(low,high,duration,vol,delay=0){
    if(!context||muted)return;
    const t=context.currentTime+delay;
    const voice=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
    voice.buffer=noise;
    filter.type='bandpass';
    filter.frequency.setValueAtTime(low,t);
    filter.frequency.exponentialRampToValueAtTime(high,t+duration);
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(vol,t+duration*.22);
    gain.gain.linearRampToValueAtTime(vol*.72,t+duration*.72);
    gain.gain.linearRampToValueAtTime(0,t+duration);
    voice.connect(filter).connect(gain).connect(effects);
    voice.start(t);voice.stop(t+duration);
  }
  const sounds={
    wake(){
      for(let i=0;i<2;i++){
        note(112,.105,.175,.21*i,95,'triangle');
        rustle(164,133,.17,.13,.21*i);
      }
      note(880,.06,.5,.22);note(1109,.057,.68,.32);
    },
    pillow(){rustle(820,390,.38,.13)},
    tea(){
      note(1880,.08,.38);note(2925,.027,.5);
      rustle(570,1250,1.13,.11,.49);
      for(let i=0;i<38;i++){
        const f=275+i*7+Math.random()*175;
        note(f,.022,.06+Math.random()*.06,.52+i*.028,f*1.68);
      }
      note(656,.052,.13,1.62,1030);
    },
    find(index){note([587,659,740,880,988][index],.095,.85)},
    wish(){rustle(190,750,1,.052);[587,740,880,1109].forEach((f,i)=>note(f,.058,.82,.17*i))},
    firefly(i){
      // Glass attack, a flutter through the neck, then a softer answering note.
      const pitch=[587.33,739.99,880,1174.66][i];
      note(pitch,.092,.86);
      note(pitch*2.68,.027,.24);
      rustle(1800,3600,.12,.044,.09);
      rustle(1300,2700,.18,.036,.2);
      note(pitch*1.5,.044,.92,.36);
    },
    heart(){
      [587.33,739.99,880,1174.66,1479.98].forEach((f,k)=>note(f,.051,1.34,.26*k));
      note(293.66,.069,1.8,1.04);
    },
    refill(){[1175,880,740,587].forEach((f,k)=>note(f,.045,.6,k*.075))},
    vinyl(){rustle(850,1100,.28,.08);note(330,.05,.12,0,220)},
    room(){[587,740,880,1175].forEach((f,i)=>note(f,.056,.93,.134*i))},
    open(){
      rustle(940,350,.19,.14);
      rustle(490,1350,.42,.13,.14);rustle(1860,640,.55,.105,.51);
      [440,587,740,1109].forEach((f,i)=>note(f,.05,1.6,.62+.155*i));
    }
  };
  return {
    song,start,play,mute,
    get muted(){return muted},
    effect(name,number){if(!muted){unlock();sounds[name](number)}},
    reset(){song.pause();song.currentTime=0;started=false}
  };
})();
