// The two birds, the lights on the lake and sound all persist across chapters.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (sel) => document.querySelector(sel);
  const rand = (a, b) => a + Math.random() * (b - a);
  function bird(pink, id) {
    const [stroke, mid, light, dark, belly] = pink
      ? ['#913d50', '#ef7973', '#ffb391', '#c2485c', '#ffddbb']
      : ['#34345e', '#6b7eb1', '#b7c8ef', '#414a84', '#ffdab2'];
    return `<svg aria-hidden="true" class="bird ${pink ? 'pink' : 'blue'}" viewBox="0 0 110 110">
    <defs>
    <radialGradient id="body${id}" cx="65%" cy="18%" r="77%"><stop stop-color="${light}"/><stop offset=".68" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></radialGradient>
    <radialGradient id="breast${id}" cx="68%" cy="35%" r="73%"><stop stop-color="#fffcdd"/><stop offset=".83" stop-color="${belly}"/><stop offset="1" stop-color="#e59982"/></radialGradient>
    </defs>
    <g fill="none" stroke="#6c3841" stroke-width="2.7"><path d="M52 81l-3 12m11-10v11m-15 2q2-7 7-1m4 2q5-8 7 0"/></g>
    <g class="birdBody">
    <path class="tail" fill="${dark}" stroke="${stroke}" d="M39 67Q23 78 3 82Q3 86 17 86L7 97Q30 96 48 78Z"/>
    <path fill="url(#body${id})" stroke="${stroke}" stroke-width="1.7" d="M51 30C28 36 33 62 17 73Q17 78 27 78Q61 104 84 74C97 56 80 24 51 30Z"/>
    <path fill="url(#breast${id})" d="M40 80Q60 97 79 78Q98 60 79 42L57 53Q51 76 40 80Z"/>
    <g class="head">
      <path fill="url(#body${id})" stroke="${stroke}" stroke-width="1.7" d="M33 50C32 42 33 25 48 20Q42 15 42 10Q51 11 56 17Q54 10 58 7Q64 11 64 18C83 18 93 33 88 51Q87 56 83 59L67 55 49 55Z"/>
      <path fill="${mid}" d="M32 45L62 56 68 63 32 60Z"/>
      <path fill="#fff0cf" d="M87 53Q82 68 72 67Q53 67 50 56Q43 40 65 38Q86 33 87 53Z"/>
      <path fill="#ffbd57" stroke="#793748" stroke-width="1.5" d="M84 39L98 44 85 50Q81 45 84 39Z"/>
      <ellipse fill="#fa8b86" opacity=".83" cx="60" cy="52" rx="8" ry="4.5"/>
      <g class="eye"><ellipse cx="71" cy="39" rx="4.8" ry="5.9" fill="#2c1c36"/><circle cx="72.4" cy="36.9" r="1.9" fill="white"/></g>
      <g fill="none" stroke="${light}" stroke-width="2"><path d="M41 35q2-5 7-7M49 33l4-4M59 26l3-2"/></g>
      ${pink ? '<g transform="translate(43 28)" fill="#fff6d9"><ellipse ry="9" rx="4"/><ellipse ry="9" rx="4" transform="rotate(60)"/><ellipse ry="9" rx="4" transform="rotate(-60)"/><circle r="3.3" fill="#ec8846"/></g>' : ''}
    </g>
    <g class="feather"><path fill="url(#body${id})" stroke="${stroke}" stroke-width="1.5" d="M29 54Q41 39 55 54Q62 72 25 77L27 73Q21 75 18 70Q23 68 29 54Z"/>
    <path fill="none" stroke="${light}" stroke-width="2.3" d="M29 67q6 0 10-6m-3 8q5-1 10-7m-2 5q4-1 6-6"/></g></g></svg>`;
  }
  document.querySelectorAll('.pair').forEach((pair, i) => {
    pair.innerHTML =
      bird(false, i * 2) +
      '<svg class="heart" aria-hidden="true"><use href="#love"/></svg>' +
      bird(true, i * 2 + 1);
    pair.parentElement.insertAdjacentHTML(
      'afterbegin',
      '<svg class="cord" viewBox="0 0 500 70" preserveAspectRatio="none" aria-hidden="true"><path d="M0 2C52 43 104 39 250 39S448 43 500 2" stroke="#6b3547" fill="none" stroke-width="2.3" vector-effect="non-scaling-stroke"/><path d="M0 0C52 41 104 37 250 37S448 41 500 0" stroke="#f4b57e" fill="none" stroke-width=".8" vector-effect="non-scaling-stroke"/></svg>',
    );
  });
  const water = $('#water'),
    light = $('#light'),
    w = water.getContext('2d'),
    l = light.getContext('2d');
  let width,
    height,
    last = -1000,
    particles = [],
    fade = 0,
    raf;
  const dust = Array.from({ length: 95 }, () => [Math.random(), Math.random(), rand(0, 6), rand(0.48, 1.45)]);
  const glints = Array.from({ length: 105 }, () => [rand(-1, 1), rand(0, 1), rand(0, 6)]);
  function size() {
    const d = Math.min(1.6, devicePixelRatio);
    width = innerWidth;
    height = innerHeight;
    for (const ctx of [l, w]) {
      ctx.canvas.width = width * d;
      ctx.canvas.height = height * d;
      ctx.scale(d, d);
    }
    last = -1000;
    tick(performance.now());
  }
  function burst(x, y, count = 12, type = 'star') {
    if (reduce.matches) return;
    for (let i = 0; i < count; i++)
      particles.push({
        x,
        y,
        dx: rand(-117, 117),
        dy: rand(75, 220),
        life: rand(0.8, 1.65),
        size: rand(3, 11),
        t: performance.now() + i * 19,
        type,
      });
  }
  function star(c, x, y, r) {
    c.beginPath();
    c.moveTo(x, y - r * 1.4);
    c.quadraticCurveTo(x, y, x + r, y);
    c.quadraticCurveTo(x, y, x, y + r * 1.4);
    c.quadraticCurveTo(x, y, x - r, y);
    c.quadraticCurveTo(x, y, x, y - r * 1.4);
    c.fill();
  }
  const heart = new Path2D('M0 5C-13 -2 -4 -10 0 -4C4 -10 13 -2 0 5Z');
  function tick(now) {
    cancelAnimationFrame(raf);
    if (document.hidden) return;
    if (!reduce.matches) raf = requestAnimationFrame(tick);
    if (now - last < (particles.length ? 15 : 32)) return;
    last = now;
    const t = now / 1000,
      night = document.body.classList.contains('dark');
    fade += ((night ? 1 : 0) - fade) * (reduce.matches ? 1 : 0.065);
    w.clearRect(0, 0, width, height);
    w.fillStyle = night ? '#ffedb8' : '#ba3f48';
    for (const [a, b, p, s] of dust) {
      const x = width * a + Math.sin(t * 0.32 + p) * 6,
        y = height * (b * 0.76) + Math.cos(t * 0.5 + p) * 8;
      const power = (0.5 + 0.47 * Math.sin(t * s + p)) * (0.42 + 0.58 * fade);
      w.globalAlpha = power;
      if (p > 5.12) star(w, x, y, s * 3);
      else {
        w.beginPath();
        w.arc(x, y, s, 0, 2 * Math.PI);
        w.fill();
      }
    }
    w.fillStyle = '#fff5bb';
    for (const [a, b, p] of glints) {
      const y = (0.806 + 0.108 * b) * height;
      const x = width * (0.5 + a * (0.15 + 0.13 * b)) + 2 * Math.sin(t + p);
      w.globalAlpha = Math.pow((1 + Math.sin(2.8 * t + p * 17)) / 2, 4) * 0.84;
      w.fillRect(x, y, 1 + (3 + 2 * Math.cos(3 * t + p)) * b, 1.1);
    }
    l.clearRect(0, 0, width, height);
    particles = particles.filter((o) => (now - o.t) / 1000 < o.life);
    for (const o of particles) {
      const age = (now - o.t) / 1000;
      if (age < 0) continue;
      const k = age / o.life,
        x = o.x + o.dx * age,
        y = o.y - o.dy * age + 64 * age * age;
      l.save();
      l.globalAlpha = Math.sin(Math.PI * k);
      l.fillStyle = o.type === 'heart' ? (o.dx > 0 ? '#ff647c' : '#ffbd91') : '#ffd678';
      if (o.type === 'heart') {
        l.translate(x, y);
        l.rotate(o.dx * 0.005 * k);
        l.scale(o.size / 6, o.size / 6);
        l.fill(heart);
      } else star(l, x, y, o.size * (1 - k));
      l.restore();
    }
  }
  addEventListener('resize', size);
  document.addEventListener('visibilitychange', size);
  reduce.addEventListener('change', size);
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
  track.volume = 0.31;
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
        tone(395, 760 + n * 60, 0.16, 0.092);
        tone(830, 965 + n * 60, 0.22, 0.043, 0.055);
        break;
      case 'slide':
        rustle(0, 0.32, 2900, 620, 0.19);
        rustle(0.09, 0.22, 1700, 4100, 0.08);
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
    reset() {
      track.currentTime = 0;
      particles = [];
      size();
    },
  };
})();
