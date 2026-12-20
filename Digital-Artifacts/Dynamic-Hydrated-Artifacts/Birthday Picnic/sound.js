// Original music-box waltz, birthday melody and foley, generated without a network.
const sound = (() => {
  let ctx, out, music, noise, verb, timer, next, beat, voice, ducked = false, enabled = true
  const melody = [76,0,74,72,0,67, 69,0,72,76,0,0, 77,0,76,74,0,72, 71,0,67,64,0,0,
    72,0,76,79,0,76, 81,0,79,76,0,72, 74,76,74,71,0,67, 72,0,0,0,0,0]
  const harmony = [[48,55,64,59],[45,52,60,55],[41,48,57,52],[43,50,59,53],
    [40,47,55,50],[41,48,57,52],[43,50,59,53],[48,55,64,59]]
  const bday = [67,67,69,0,67,0,72,0,71,0,0,0,67,67,69,0,67,0,74,0,72,0,0,0,
    67,67,79,0,76,0,72,0,71,0,69,0,77,77,76,0,72,0,74,0,72,0,0,0]
  let birthday = false
  function begin() {
    if (!enabled) return
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return
      try {
        ctx = new AC()
        out = ctx.createGain()
        out.gain.value = .63
        const limiter = ctx.createDynamicsCompressor()
        out.connect(limiter).connect(ctx.destination)
        music = ctx.createGain()
        music.gain.value = .78
        music.connect(out)
        noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
        const data = noise.getChannelData(0)
        for (let i=0; i<data.length; i++) data[i] = Math.random()*2-1
        verb = ctx.createConvolver()
        verb.buffer = ctx.createBuffer(2, Math.floor(ctx.sampleRate*1.6), ctx.sampleRate)
        for (let n=0; n<2; n++) {
          const v = verb.buffer.getChannelData(n)
          for(let i=0;i<v.length;i++) v[i] = (Math.random()*2-1) * (1-i/v.length)**4
        }
        const wet = ctx.createGain()
        wet.gain.value=.2
        music.connect(verb).connect(wet).connect(out)
        next=ctx.currentTime+.07; beat=0
        timer=setInterval(schedule,90)
      } catch { ctx=null; return }
    }
    if (ctx.state !== 'running') ctx.resume().catch(()=>{})
  }
  // Very short attacks, longer decays. Delayed partials give each note a soft, woody strike.
  function tone(hz,length,level,delay=0,end=hz,bus=out,type='sine',attack=.009) {
    if(!ctx || !enabled) return
    const at=ctx.currentTime+Math.max(0,delay), o=ctx.createOscillator(), envelope=ctx.createGain()
    o.type=type; o.frequency.setValueAtTime(hz,at);o.frequency.exponentialRampToValueAtTime(end,at+length)
    envelope.gain.setValueAtTime(.0001,at)
    envelope.gain.exponentialRampToValueAtTime(level,at+attack)
    envelope.gain.exponentialRampToValueAtTime(.0001,at+length)
    o.connect(envelope).connect(bus);o.start(at);o.stop(at+length+.01)
  }
  function note(n,amp,delay,len) {
    const f=440*2**((n-69)/12)
    tone(f,len,amp,delay,f,music,'sine',.016)
    tone(f*2.003,len*.65,amp*.32,delay,f*2,music)
    tone(f*3.01,len*.32,amp*.14,delay,f*3,music,'sine',.004)
  }
  function schedule() {
    if(!ctx||!enabled||ctx.state!=='running') return
    if(next<ctx.currentTime) next=ctx.currentTime+.04
    while(next<ctx.currentTime+.27) {
      const delay=next-ctx.currentTime, k=beat%48, i=k%6, j=Math.floor(k/6)
      const chord=harmony[birthday?[0,3,3,0,0,4,5,3][j]:j]
      if(!birthday || k>1) note(chord[[0,1,2,3,2,1][i]],i?.054:.092,delay,1.75)
      const n=(birthday?bday:melody)[k]
      if(n) note(n,.102,delay+.018,1.95)
      next+=(birthday?.238:.298)*(i%2?.96:1.04)
      if(++beat%48===0) birthday=false
    }
  }
  function rustle(hz,end,length,amp,delay=0,q=1,attack=.01) {
    if (!ctx||!enabled) return
    const at=ctx.currentTime+delay, s=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain()
    s.buffer=noise;filter.type='bandpass';filter.Q.value=q
    filter.frequency.setValueAtTime(hz,at);filter.frequency.exponentialRampToValueAtTime(end,at+length)
    g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(amp,at+attack)
    g.gain.exponentialRampToValueAtTime(.0001,at+length)
    s.connect(filter).connect(g).connect(out);s.start(at,Math.random()*.25);s.stop(at+length)
  }
  const sounds = {
    pull(){rustle(3200,930,.24,.19,0,1.6,.046);rustle(6700,1600,.1,.07,.04)},
    knot(){rustle(500,4300,.35,.26,0,.8,.06);tone(280,.16,.15,.14,105)},
    pop(){rustle(2700,210,.12,.56,0,.79,.002);tone(610,.11,.34,.001,71);rustle(4600,670,.36,.15,.03,.5,.02)},
    stamp(){tone(233,.16,.24,0,82);rustle(860,210,.15,.3,0,.7,.003);tone(784,.48,.064,.074);tone(1175,.47,.044,.15)},
    nibble(){rustle(1100,175,.21,.25,0,1,.018);tone(420,.17,.19,.015,128);rustle(2350,990,.1,.18,.15);tone(370,.155,.15,.14,188)},
    dial(){tone(540,.075,.073,0,210);rustle(1220,790,.12,.18,0,1,.009)},
    lid(){tone(135,.31,.25,0,68);rustle(860,225,.23,.4);rustle(1600,3800,.34,.25,.026); [784,988,1175,1568].forEach((f,i)=>tone(f,.82,.07,i*.063))},
    paper(){rustle(5200,880,.37,.22,0,.6,.052);rustle(640,2400,.32,.17,.075);tone(194,.15,.11,.11,95)},
    seal(){tone(720,.09,.14,0,125);rustle(4800,1700,.092,.29);rustle(1400,3100,.15,.06,.08)},
    light(){rustle(3300,500,.15,.16);tone(880,.75,.065,0,886);tone(1320,.48,.025)},
    wind(){rustle(460,2350,.62,.42,0,.64,.16);rustle(2500,920,.53,.19,.14,.7,.12)},
    puff(){rustle(1650,250,.33,.26,0,.7,.037);tone(154,.14,.1,.02,82)},
    slice(){rustle(3450,485,.4,.21,0,.75,.032);rustle(800,155,.28,.24,.1)},
    dish(){tone(1320,.56,.077);tone(2010,.21,.042);tone(655,.4,.06);rustle(3000,900,.095,.21)},
    count(){tone(988,.12,.09)},
    shutter(){for(const d of [0,.09]){rustle(4000,400,.115,.52,d,.8,.003);tone(280,.08,.16,d,65)}},
    print(){for(let i=0;i<14;i++){rustle(1350,815,.11,.085,i*.046);tone(188,.09,.028,i*.046,139)}sounds.paper()},
    burst(){tone(126,.49,.2,0,36);rustle(620,88,.76,.41);for(let i=0;i<10;i++)rustle(2500+Math.random()*4000,1000,.11,.056,.13+Math.random()*.51)},
    tick(){tone(525,.095,.08,0,470)}
  }
  function mix() {
    if(!ctx)return
    music.gain.setTargetAtTime(voice?.paused===false?.09:ducked?.33:.78,ctx.currentTime,.12)
  }
  function stopVoice(){
    if(voice){voice.pause(); voice.currentTime=0; voice=null; mix()}
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) {ctx?.suspend().catch(()=>{});voice?.pause()}
    else if(ctx&&enabled) ctx.resume().catch(()=>{})
  })
  return {
    begin, get enabled(){return enabled},
    play(name){if(ctx&&enabled) sounds[name]?.()},
    birthday(){birthday=true;beat=0},
    reset(){birthday=false;beat=0;stopVoice()},
    quiet(on){ducked=on;mix()},
    toggle(){
      enabled=!enabled
      if(enabled) begin()
      if(ctx)out.gain.setTargetAtTime(enabled?.63:0,ctx.currentTime,.007)
      if(!enabled)voice?.pause()
      return enabled
    },
    stopVoice,
    async message(src,update) {
      if(!voice) {
        voice=new Audio(src)
        voice.onpause=()=>{mix();update(false)}
        voice.onended=()=>{mix();update(false)}
        voice.onplaying=()=>{mix();update(true)}
      }
      if(voice.paused) await voice.play()
      else voice.pause()
    }
  }
})()
