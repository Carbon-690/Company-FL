// A slow, lightly voiced electric piano. All sound stays on this device.
const sounds = (() => {
  const song = window.gift?.music ? new window.Audio(window.gift.music) : null
  if(song){ song.loop = true; song.volume = .48 }
  let context, master, buffer, beat=0, when=0, muted=false
  const hz = midi => 440 * Math.pow(2,(midi-69)/12)
  const chords = [
    [38,54,57,61,64], [37,52,57,59,64], [35,50,54,57,61], [33,49,52,57,61],
    [31,50,54,57,62], [30,50,57,61,64], [28,47,55,59,62], [33,52,55,59,62]
  ]
  const phrases = [[69,68,66,64,69,66,67,64],[66,69,73,69,71,69,67,64]]
  function tone(f,duration,volume,delay=0,end=f,attack=.012){
    if(!context || muted)return
    const t=context.currentTime+delay, osc=context.createOscillator(), amp=context.createGain()
    osc.frequency.setValueAtTime(f,t)
    osc.frequency.exponentialRampToValueAtTime(end,t+duration)
    amp.gain.setValueAtTime(.0001,t)
    amp.gain.linearRampToValueAtTime(volume,t+attack)
    amp.gain.exponentialRampToValueAtTime(.0001,t+duration)
    osc.connect(amp).connect(master)
    osc.start(t)
    osc.stop(t+duration+.02)
  }
  function hush(len,volume,filter,delay=0){
    if(!context || muted)return
    const src=context.createBufferSource(), band=context.createBiquadFilter(), amp=context.createGain()
    const t=context.currentTime+delay
    src.buffer=buffer
    band.type='bandpass'
    band.frequency.setValueAtTime(filter,t)
    band.frequency.exponentialRampToValueAtTime(filter*.46,t+len)
    amp.gain.setValueAtTime(0,t)
    amp.gain.linearRampToValueAtTime(volume,t+len*.17)
    amp.gain.exponentialRampToValueAtTime(.0001,t+len)
    src.connect(band).connect(amp).connect(master)
    src.start(t,Math.random()*.5,len)
  }
  function key(note,d,v=.028){
    const f=hz(note)
    tone(f,3.8,v,d,f,.019)
    tone(f*1.003,2.9,v*.4,d+.012)
    tone(f*2.003,1.5,v*.28,d)
    tone(f*3.99,.22,v*.09,d)
  }
  function score(){
    if(song || !context || muted || context.state!=='running' || document.hidden)return
    if(when<context.currentTime-.1)when=context.currentTime
    while(when<context.currentTime+.16){
      const d=Math.max(0,when-context.currentTime), bar=Math.floor(beat/8), p=beat%8
      const chord=chords[bar%8], melody=phrases[Math.floor(bar/8)%2][bar%8]
      if(p===0){
        key(chord[0],d,.039)
        key(chord[1],d+.035,.019)
        key(chord[3],d+.065,.018)
        key(melody,d+.097,.029)
      }
      if(p===3)key(chord[2],d,.014)
      if(p===4)key(chord[4],d,.023)
      if(p===6 && bar%4!==3)key(chord[3],d,.015)
      when+=.405
      beat++
    }
  }
  function start(){
    const Audio=window.AudioContext || window.webkitAudioContext
    if(muted || document.hidden)return
    if(song?.paused)song.play().catch(()=>{})
    if(!Audio)return
    if(!context){
      try {
        context=new Audio()
        master=context.createGain()
        master.gain.value=.8
        master.connect(context.destination)
        buffer=context.createBuffer(1,context.sampleRate*2,context.sampleRate)
        const data=buffer.getChannelData(0)
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
        setInterval(score,100)
      } catch {context=null;return}
    }
    if(context.state==='suspended')context.resume().catch(()=>{})
    score()
  }
  function rustle(delay=0){
    start()
    hush(.34,.132,4100,delay)
    hush(.31,.12,1470,delay+.054)
    hush(.16,.069,5400,delay+.152)
    tone(201,.097,.046,delay+.219,89)
  }
  function toggle(){
    muted=!muted
    if(muted)song?.pause()
    if(!muted)start()
    if(context){
      master.gain.cancelScheduledValues(context.currentTime)
      master.gain.setTargetAtTime(muted?0:.8,context.currentTime,.012)
    }
    return muted
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)song?.pause()
    if(!context)return
    if(document.hidden)context.suspend().catch(()=>{})
    else if(!muted)start()
  })
  return {
    start,toggle,rustle,
    open(){
      start()
      tone(245,.088,.092,0,102)
      hush(.08,.24,2410)
      rustle(.11)
      rustle(.43)
    },
    arrival(){ [57,64,66,73].forEach((n,i)=>key(n,i*.13,.046)) },
    message(sent){
      start()
      tone(sent?341:601,.15,.067,0,sent?661:498)
      if(!sent)tone(741,.33,.037,.068)
    },
    mark(checked){
      start()
      if(checked){
        hush(.086,.13,4400)
        hush(.185,.14,3370,.067)
        tone(194,.098,.046,0,75)
      } else hush(.18,.14,1810)
    },
    heart(){
      tone(111,.295,.158,0,61,.031)
      tone(104,.218,.118,.154,56,.025)
      tone(192,.12,.032,.01,96)
    }
  }
})()
