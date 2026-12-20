/* A small clockwork waltz, with an independent short effects bus. */
function createMusic() {
  let ctx,
    master,
    hiss,
    player,
    clock,
    beat = 0,
    nextTime = 0,
    room,
    notes,
    enabled = true,
    song = false
  function start() {
    if (!enabled || document.hidden) return
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)()
        master = ctx.createGain()
        master.gain.value = 0.68
        master.connect(ctx.destination)
        room = ctx.createGain()
        room.gain.value = 0.65
        room.connect(master)
        hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
        const data = hiss.getChannelData(0)
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
        schedule(false)
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {})
    } catch {
      enabled = false
    }
  }
  function curve(dest, loud, start, life, attack) {
    const gain = ctx.createGain()
    gain.connect(dest)
    gain.gain.setValueAtTime(0.00001, start)
    gain.gain.exponentialRampToValueAtTime(loud, start + attack)
    gain.gain.exponentialRampToValueAtTime(0.00001, start + life)
    return gain
  }
  function pitch(hz, life, vol, delay = 0, type = 'sine', end = 0, bus = master, attack = 0.008) {
    const t = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(hz, t)
    if (end) osc.frequency.exponentialRampToValueAtTime(end, t + life * 0.72)
    osc.connect(curve(bus, vol, t, life, attack))
    osc.start(t)
    osc.stop(t + life)
  }
  function noise(f, life, amp, delay = 0, q = 0.9, attack = 0.006, target = f * 0.45) {
    const t = ctx.currentTime + delay,
      src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter()
    src.buffer = hiss
    filter.type = 'bandpass'
    filter.Q.value = q
    filter.frequency.setValueAtTime(f, t)
    filter.frequency.exponentialRampToValueAtTime(target, t + life)
    src.connect(filter)
    filter.connect(curve(master, amp, t, life, attack))
    src.start(t, Math.random() * 0.181)
    src.stop(t + life)
  }
  function bell(n, delay = 0, vol = 0.1, bus = master) {
    const hz = 440 * 2 ** ((n - 69) / 12)
    pitch(hz, 1.28, vol, delay, 'sine', 0, bus, 0.012)
    pitch(hz * 2.004, 0.69, vol * 0.35, delay, 'sine', 0, bus)
    pitch(hz * 3.01, 0.23, vol * 0.12, delay, 'sine', 0, bus)
    pitch(hz, 0.67, vol * 0.089, delay + 0.178, 'sine', 0, bus)
  }
  const tune = [
    76, 0, 74, 72, 0, 67, 69, 0, 72, 0, 0, 0, 74, 0, 77, 76, 0, 72, 71, 0, 67, 0, 0, 0, 72, 0, 76, 79, 0,
    76, 81, 0, 79, 76, 0, 0, 74, 0, 72, 69, 0, 71, 72, 0, 0, 0, 0, 0,
  ]
  const birthday = [
    67, 67, 69, 0, 67, 0, 72, 0, 71, 0, 0, 0, 67, 67, 69, 0, 67, 0, 74, 0, 72, 0, 0, 0, 67, 67, 79, 0,
    76, 0, 72, 0, 71, 0, 69, 0, 77, 77, 76, 0, 72, 0, 74, 0, 72, 0, 0, 0,
  ]
  const chords = [
    [48, 55, 64],
    [45, 52, 60],
    [41, 48, 57],
    [43, 50, 59],
    [48, 55, 64],
    [41, 48, 57],
    [43, 50, 59],
    [48, 55, 64],
  ]
  function schedule(full) {
    clearInterval(clock)
    if (player) {
      const old = player
      old.gain.setTargetAtTime(0, ctx.currentTime, 0.036)
      setTimeout(() => old.disconnect(), 230)
    }
    song = full
    notes = full ? birthday : tune
    beat = 0
    player = ctx.createGain()
    player.connect(room)
    nextTime = ctx.currentTime + 0.074
    const advance = () => {
      if (document.hidden || !enabled) return
      if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.04
      while (nextTime < ctx.currentTime + 0.19) {
        const t = nextTime - ctx.currentTime,
          k = beat % notes.length
        if (full && beat >= notes.length) {
          schedule(false)
          return
        }
        if (notes[k]) bell(notes[k], t, full ? 0.136 : 0.061, player)
        const chord = chords[Math.floor(k / 6)]
        if (full) {
          if (k % 2 === 0)
            bell([55, 52, 48, 50, 55, 50, 48, 52, 55, 48, 53, 55][Math.floor(k / 4)], t, 0.062, player)
        } else if (k % 2 === 0) bell(chord[(k % 6) / 2], t, 0.048, player)
        const pickup = full && [0, 12, 24, 36].includes(k)
        nextTime += full ? (pickup ? 0.318 : [1, 13, 25, 37].includes(k) ? 0.139 : 0.235) : 0.322
        beat++
      }
    }
    clock = setInterval(advance, 97)
    advance()
  }
  function fx(key, n = 0) {
    if (!enabled || !ctx || document.hidden) return
    switch (key) {
      case 'tap':
        pitch(800, 0.078, 0.115, 0, 'sine', 346)
        break
      case 'lift':
        noise(3700, 0.17, 0.14)
        noise(1340, 0.36, 0.24, 0.09)
        pitch(210, 0.17, 0.068, 0, 'triangle', 560)
        break
      case 'flight':
        noise(560, 0.81, 0.32, 0, 0.88, 0.151, 2200)
        pitch(88, 0.7, 0.054, 0, 'triangle', 274, master, 0.18)
        break
      case 'stamp':
        pitch(192, 0.14, 0.23, 0, 'sine', 74, master, 0.003)
        noise(1080, 0.093, 0.28, 0, 0.55, 0.002, 370)
        noise(3480, 0.11, 0.092, 0.068, 0.91, 0.008, 1950)
        break
      case 'gold':
        ;[72, 76, 79, 84].forEach((m, i) => bell(m, i * 0.088, 0.127))
        break
      case 'rub':
        noise(3600 + Math.random() * 980, 0.123, 0.172, 0, 0.67, 0.011, 1924)
        break
      case 'puff':
        noise(1220, 0.439, 0.39, 0, 0.657, 0.046, 366)
        noise(4260, 0.365, 0.09, 0.011)
        break
      case 'slice':
        noise(1806, 0.284, 0.192, 0, 0.77, 0.038)
        pitch(486, 0.18, 0.046, 0, 'sine', 244)
        break
      case 'plate':
        bell(83, 0, 0.058)
        pitch(2144, 0.365, 0.045)
        pitch(364, 0.112, 0.109, 0, 'sine', 132)
        break
      case 'flip':
        noise(2430, 0.206, 0.16, 0, 0.74, 0.026, 839)
        noise(4000, 0.126, 0.067, 0.11)
        pitch(274, 0.116, 0.054, 0.12, 'sine', 131)
        break
      case 'pop':
        noise(5200, 0.046, 0.59, 0, 0.45, 0.0013, 533)
        noise(1110, 0.17, 0.51, 0.001, 0.58, 0.001, 311)
        pitch(286 + n * 32, 0.124, 0.52, 0, 'sine', 49, master, 0.001)
        pitch(965, 0.038, 0.17, 0, 'triangle', 168, master, 0.001)
        bell([72, 74, 76, 79, 81][n % 5], 0.128, 0.103)
        break
    }
  }
  function sound(value) {
    enabled = value
    if (enabled) start()
    if (ctx) master.gain.setTargetAtTime(enabled ? 0.68 : 0, ctx.currentTime, 0.008)
  }
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return
    if (document.hidden) ctx.suspend().catch(() => {})
    else if (enabled) start()
  })
  return {
    start,
    fx,
    sound,
    get enabled() {
      return enabled
    },
    get playing() {
      return song
    },
    quiet(value) {
      if (ctx) room.gain.setTargetAtTime(value ? 0.283 : 0.71, ctx.currentTime, 0.29)
    },
    song(full) {
      if (ctx) schedule(full)
    },
  }
}
