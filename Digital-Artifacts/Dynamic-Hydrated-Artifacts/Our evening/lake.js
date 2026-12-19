// The letter and postscript share a pair of swallows on a fine wire.
// Only the authorised loader or the website editor supplies the scene.
window.sameSky = window.frameElement?.evening;
if (window.sameSky) (() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (sel) => document.querySelector(sel);
  const rand = (a, b) => a + Math.random() * (b - a);
  document.querySelectorAll('.pair').forEach((pair) => {
    const bird = '<svg viewBox="0 0 63 62" aria-hidden="true"><use href="#ink-bird"/>' +
      '<path class="wing" d="M40 31Q30 27 8 12Q13 34 27 41Z"/></svg>';
    pair.innerHTML = '<span class="bird">' + bird + '</span>' +
      '<svg class="little-heart"><use href="#love"/></svg>' +
      '<span class="bird">' + bird + '</span>';
    pair.insertAdjacentHTML('beforebegin', '<svg class="wire-line" aria-hidden="true" ' +
      'viewBox="0 0 400 60" preserveAspectRatio="none"><path d="M0 20Q200 66 400 20"/></svg>');
  });

  // Only the night sky and the short contact glints need a drawing loop.
  const canvas = $('#light');
  const pen = canvas.getContext('2d');
  const sky = Array.from({ length: 54 }, () => [Math.random(), Math.random(), rand(0, 6), rand(0.5, 1.6)]);
  let width, height, frame, nightTime = false, last = -1000;
  let glints = [];
  function size() {
    const dpr = Math.min(1.6, devicePixelRatio);
    width = innerWidth;
    height = innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    pen.scale(dpr, dpr);
    draw();
  }
  function burst(x, y) {
    if (reduce.matches) return;
    const now = performance.now();
    for (let i = 0; i < 5; i++) {
      glints.push({ x, y, dx: rand(-40, 40), dy: rand(24, 78), radius: rand(2, 5), start: now + i * 55 });
    }
    draw();
  }
  function star(x, y, r) {
    pen.beginPath();
    pen.moveTo(x, y - r * 1.5);
    pen.quadraticCurveTo(x, y, x + r, y);
    pen.quadraticCurveTo(x, y, x, y + r * 1.5);
    pen.quadraticCurveTo(x, y, x - r, y);
    pen.quadraticCurveTo(x, y, x, y - r * 1.5);
    pen.fill();
  }
  function draw() {
    cancelAnimationFrame(frame);
    last = -1000;
    tick(performance.now());
  }
  function tick(now) {
    if (document.hidden) return;
    if ((nightTime || glints.length) && !reduce.matches) frame = requestAnimationFrame(tick);
    if (now - last < (glints.length ? 22 : 64)) return;
    last = now;
    pen.clearRect(0, 0, width, height);
    pen.fillStyle = '#ffe0a9';
    if (nightTime) {
      for (const [u, v, phase, s] of sky) {
        pen.globalAlpha = 0.29 + 0.21 * Math.cos(now * 0.001 * s + phase);
        const x = u * width, y = v * height;
        if (phase > 5.2) star(x, y, s * 2.3);
        else {
          pen.beginPath();
          pen.arc(x, y, s * 0.77, 0, Math.PI * 2);
          pen.fill();
        }
      }
    }
    glints = glints.filter((g) => now < g.start + 1050);
    pen.fillStyle = document.body.dataset.part === '4' ? '#996026' : '#ffe3ae';
    for (const g of glints) {
      const t = (now - g.start) / 1050;
      if (t < 0) continue;
      pen.globalAlpha = Math.sin(Math.PI * t);
      star(g.x + g.dx * t, g.y - g.dy * t, g.radius * (1 - t * 0.65));
    }
  }
  addEventListener('resize', size);
  document.addEventListener('visibilitychange', draw);
  reduce.addEventListener('change', draw);
  size();

  // Dedicated gain stage means even a delayed effect respects mute.
  let enabled = true,
    started = false,
    ctx,
    master,
    noise;
  const track = new Audio();
  if (sameSky.music) track.src = sameSky.music;
  track.loop = true;
  track.volume = 0.28;
  function wake() {
    started = true;
    if (!enabled || document.hidden) return;
    if (track.src && track.paused) track.play().catch(() => {});
    if (!window.AudioContext) return;
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const buf = noise.getChannelData(0);
      for (let i = 0; i < buf.length; i++) buf[i] = rand(-1, 1);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    master.gain.value = 0.7;
  }
  function tone(a, b, d, vol, wait = 0, shape = 'sine') {
    const clock = ctx.currentTime + wait;
    const osc = ctx.createOscillator(),
      amp = ctx.createGain();
    osc.type = shape;
    osc.frequency.setValueAtTime(a, clock);
    osc.frequency.exponentialRampToValueAtTime(b, clock + d * 0.76);
    amp.gain.setValueAtTime(0.0001, clock);
    amp.gain.linearRampToValueAtTime(vol, clock + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, clock + d);
    osc.connect(amp).connect(master);
    osc.start(clock);
    osc.stop(clock + d + 0.02);
  }
  function rustle(at, len, hi, lo, level) {
    const t = ctx.currentTime + at,
      src = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      amp = ctx.createGain();
    src.buffer = noise;
    f.type = 'bandpass';
    f.Q.value = 1.35;
    f.frequency.setValueAtTime(hi, t);
    f.frequency.exponentialRampToValueAtTime(lo, t + len);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(level, t + len * 0.26);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(f).connect(amp).connect(master);
    src.start(t, rand(0, 0.25), len);
  }
  function play(name, n = 0) {
    if (!enabled || !ctx || document.hidden) return;
    const chime = (f, at = 0) => {
      tone(f, f * 0.999, 1.35, 0.088, at);
      tone(f * 2, f * 2, 0.4, 0.025, at);
    };
    switch (name) {
      case 'chirp':
        for (const t of [0, 0.16, 0.41]) {
          tone(1550, 2860, 0.125, 0.038, t);
          tone(2300, 1410, 0.12, 0.024, t + 0.065);
        }
        break;
      case 'text':
        tone(660, 659, 0.36, 0.065);
        chime([830.61, 987.77, 1108.73, 987.77, 1318.51][n % 5], 0.05);
        break;
      case 'slide':
        rustle(0, 0.32, 2900, 620, 0.19);
        rustle(0.09, 0.22, 1700, 4100, 0.08);
        break;
      case 'gather':
        rustle(0, 0.56, 1850, 520, 0.1);
        rustle(0.14, 0.48, 1400, 360, 0.065);
        break;
      case 'cloth':
        rustle(0, 0.39, 1400, 470, 0.12);
        rustle(0.09, 0.36, 730, 320, 0.09);
        break;
      case 'heartbeat':
        for (const t of [0, 0.21]) {
          tone(136, 58, 0.28, t ? 0.19 : 0.26, t);
          tone(272, 116, 0.18, t ? 0.045 : 0.065, t);
          rustle(t, 0.16, 220, 98, 0.12);
        }
        break;
      case 'seal':
        rustle(0, 0.095, 5500, 1300, 0.34);
        tone(470, 119, 0.14, 0.13);
        rustle(0.16, 0.35, 850, 4100, 0.17);
        for (const t of [0.42, 0.64, 0.76, 0.88, 1.08]) rustle(t, 0.25, rand(1600, 4200), 630, 0.142);
        break;
      case 'hug':
        for (const t of [0, 0.23, 0.71, 0.96]) {
          tone(110, 55, 0.23, 0.26, t);
          rustle(t, 0.16, 170, 90, 0.14);
        }
        chime(659, 0.54);
        chime(831, 0.71);
        break;
      case 'stars':
        [493.88, 659.25, 830.61, 987.77, 1108.73, 1318.51, 1661.22].forEach((f, i) => chime(f, i * 0.26));
        break;
      case 'string':
        chime([493.88, 554.37, 659.25, 830.61, 987.77, 1108.73, 1318.51][Math.min(n, 12 - n)]);
        break;
      default:
        chime(659);
        chime(987.77, 0.135);
    }
  }
  const sound = $('#sound');
  sound.onclick = () => {
    enabled = !enabled;
    if (!enabled) {
      track.pause();
      if (master) master.gain.value = 0;
    } else {
      wake();
      play('start');
    }
    sound.setAttribute('aria-pressed', String(enabled));
    sound.setAttribute('aria-label', enabled ? 'Mute sound' : 'Enable sound');
  };
  document.addEventListener(
    'click',
    (e) => {
      if (e.target.closest('button') && !sound.contains(e.target)) wake();
    },
    true,
  );
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      track.pause();
      if (master) master.gain.value = 0;
    } else if (started) wake();
  });
  window.lake = {
    play,
    burst,
    wake,
    reduce,
    night(active) {
      nightTime = active;
      glints = [];
      draw();
    },
    reset() {
      track.currentTime = 0;
      glints = [];
      size();
    },
  };
})();
