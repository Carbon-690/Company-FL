import { adaptPromisesGift, catQuips, catSound, demoGift } from './config.js';
import { loadRecipientGift } from './gift-loader.js';

/* =========================================
   1. PASTEL CLOUDSCAPE & BUBBLES CANVAS
   ========================================= */
function initCosmicBackground(signal) {
  const canvas = document.getElementById('bg-canvas');
  const ctx = canvas.getContext('2d');
  let frame;
  let width = 0;
  let height = 0;

  const pointer = { x: -999, y: -999 };
  const pulses = [];
  const bursts = [];
  const trail = [];
  let targetWarmth = 0;
  let warmth = 0;

  function resizeCanvas() {
    width = canvas.width = document.documentElement.clientWidth;
    height = canvas.height = document.documentElement.clientHeight;
  }
  resizeCanvas();

  const isCompact = width < 640;

  // Multi-puff fluffy morning clouds (back & front parallax layers)
  const clouds = Array.from({ length: isCompact ? 6 : 9 }, (_, idx) => {
    const isFront = idx % 2 === 0;
    const scale = isFront ? 0.95 + Math.random() * 0.45 : 0.6 + Math.random() * 0.35;
    return {
      x: Math.random() * (width + 300) - 150,
      y: height * (0.1 + Math.random() * 0.72),
      vx: (isFront ? 0.28 : 0.14) + Math.random() * 0.12,
      scale,
      alpha: isFront ? 0.82 : 0.52,
      puffs: [
        { dx: 0, dy: 0, r: 46 },
        { dx: -38, dy: 10, r: 34 },
        { dx: 40, dy: 8, r: 36 },
        { dx: -18, dy: -16, r: 32 },
        { dx: 20, dy: -14, r: 30 },
      ],
    };
  });

  // Rising iridescent soap bubbles
  const bubbles = Array.from({ length: isCompact ? 16 : 26 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: Math.random() * 16 + 8,
    vy: -(Math.random() * 0.65 + 0.28),
    swayAmp: Math.random() * 0.55 + 0.2,
    phase: Math.random() * Math.PI * 2,
    hueOffset: Math.random() * 360,
  }));

  // Gently floating pastel hearts
  const heartColors = [
    'rgba(255, 133, 161, 0.55)', // Pastel Rose
    'rgba(255, 179, 138, 0.55)', // Soft Peach
    'rgba(205, 164, 245, 0.52)', // Dreamy Lavender
    'rgba(255, 158, 181, 0.58)', // Blush Pink
  ];
  const hearts = Array.from({ length: isCompact ? 12 : 20 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    size: Math.random() * 8 + 7,
    vy: -(Math.random() * 0.55 + 0.25),
    swayAmp: Math.random() * 0.7 + 0.25,
    phase: Math.random() * Math.PI * 2,
    rot: (Math.random() - 0.5) * 0.5,
    color: heartColors[Math.floor(Math.random() * heartColors.length)],
  }));

  window.addEventListener('resize', resizeCanvas, { signal });
  window.addEventListener('orientationchange', resizeCanvas, { signal });

  window.addEventListener(
    'pointermove',
    e => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      if (trail.length < 32) {
        trail.push({
          x: e.clientX + (Math.random() - 0.5) * 12,
          y: e.clientY + (Math.random() - 0.5) * 12,
          vx: (Math.random() - 0.5) * 0.7,
          vy: -Math.random() * 0.9 - 0.3,
          r: Math.random() * 4.5 + 2.5,
          alpha: 0.85,
          isHeart: Math.random() > 0.6,
          color: heartColors[Math.floor(Math.random() * heartColors.length)],
        });
      }
    },
    { passive: true, signal }
  );

  function drawHeart(x, y, size, rotation, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.fillStyle = color;
    ctx.beginPath();
    const topCurveHeight = size * 0.3;
    ctx.moveTo(0, topCurveHeight);
    ctx.bezierCurveTo(0, 0, -size / 2, 0, -size / 2, topCurveHeight);
    ctx.bezierCurveTo(-size / 2, (size + topCurveHeight) / 2, 0, (size + topCurveHeight) / 1.35, 0, size);
    ctx.bezierCurveTo(0, (size + topCurveHeight) / 1.35, size / 2, (size + topCurveHeight) / 2, size / 2, topCurveHeight);
    ctx.bezierCurveTo(size / 2, 0, 0, 0, 0, topCurveHeight);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawCloud(c) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(c.scale, c.scale);

    // Soft pastel shadow base
    ctx.fillStyle = `rgba(218, 232, 250, ${c.alpha * 0.55})`;
    for (const p of c.puffs) {
      ctx.beginPath();
      ctx.arc(p.dx, p.dy + 6, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bright sunlit cloud puffs
    ctx.fillStyle = `rgba(255, 255, 255, ${c.alpha})`;
    for (const p of c.puffs) {
      ctx.beginPath();
      ctx.arc(p.dx, p.dy, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBubble(b, time) {
    ctx.save();
    // Iridescent rim gradient
    const hue1 = (b.hueOffset + time * 0.04) % 360;
    const hue2 = (hue1 + 110) % 360;
    const grad = ctx.createRadialGradient(
      b.x - b.r * 0.3,
      b.y - b.r * 0.3,
      b.r * 0.1,
      b.x,
      b.y,
      b.r
    );
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.06)');
    grad.addColorStop(0.68, `hsla(${hue1}, 90%, 82%, 0.16)`);
    grad.addColorStop(0.92, `hsla(${hue2}, 92%, 78%, 0.42)`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.72)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();

    // Crisp outer rim
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Glossy white window reflection
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.beginPath();
    ctx.ellipse(
      b.x - b.r * 0.36,
      b.y - b.r * 0.36,
      b.r * 0.24,
      b.r * 0.13,
      -Math.PI / 4,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();
  }

  function render(time) {
    warmth += (targetWarmth - warmth) * 0.04;
    const speedBoost = 1 + warmth * 0.55;

    // 1. Cheerful morning pastel sky gradient (warms into rose-gold sunrise with progress)
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    skyGrad.addColorStop(0, warmth > 0.45 ? '#d4eeff' : '#cdeaff');
    skyGrad.addColorStop(0.52, warmth > 0.45 ? '#ffe8f0' : '#f2f7ff');
    skyGrad.addColorStop(1, warmth > 0.45 ? '#fff0e0' : '#fff6ee');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. Warm morning sun halo in the upper right
    const sunX = width * 0.82;
    const sunY = height * 0.16;
    const sunRadius = Math.max(width, height) * 0.45;
    const sunGrad = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, sunRadius);
    sunGrad.addColorStop(0, `rgba(255, 246, 214, ${0.75 + warmth * 0.15})`);
    sunGrad.addColorStop(0.45, `rgba(255, 224, 194, ${0.28 + warmth * 0.12})`);
    sunGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
    ctx.fill();

    // 3. Drifting fluffy clouds
    for (const c of clouds) {
      c.x += c.vx * speedBoost;
      if (c.x - 140 * c.scale > width) {
        c.x = -140 * c.scale;
        c.y = height * (0.1 + Math.random() * 0.72);
      }
      drawCloud(c);
    }

    // 4. Floating pastel hearts
    for (const h of hearts) {
      h.phase += 0.025 * speedBoost;
      h.x += Math.sin(h.phase) * h.swayAmp;
      h.y += h.vy * speedBoost;
      if (h.y < -24) {
        h.y = height + 24;
        h.x = Math.random() * width;
      }
      drawHeart(h.x, h.y, h.size, h.rot + Math.sin(h.phase) * 0.18, h.color);
    }

    // 5. Rising iridescent bubbles (with gentle cursor breeze repulsion)
    for (const b of bubbles) {
      b.phase += 0.022 * speedBoost;
      b.x += Math.sin(b.phase) * b.swayAmp;
      b.y += b.vy * speedBoost;

      const dx = b.x - pointer.x;
      const dy = b.y - pointer.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 110 && dist > 0) {
        b.x += (dx / dist) * 1.4;
        b.y += (dy / dist) * 1.4;
      }

      if (b.y < -b.r * 2) {
        b.y = height + b.r * 2;
        b.x = Math.random() * width;
      }
      drawBubble(b, time);
    }

    // 6. Interactive pointer mini-bubbles & heart sparkles
    for (let i = trail.length - 1; i >= 0; i--) {
      const tr = trail[i];
      tr.x += tr.vx;
      tr.y += tr.vy;
      tr.alpha *= 0.93;
      if (tr.isHeart) {
        drawHeart(tr.x, tr.y, tr.r * 2.1, 0, tr.color.replace(/[\d.]+\)$/, `${tr.alpha})`));
      } else {
        ctx.strokeStyle = `rgba(255, 255, 255, ${tr.alpha})`;
        ctx.fillStyle = `rgba(255, 220, 238, ${tr.alpha * 0.45})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, tr.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      if (tr.alpha < 0.04) trail.splice(i, 1);
    }

    // 7. Celebratory bubble & heart bursts on tap
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i];
      p.radius += 5.5;
      p.alpha *= 0.93;
      ctx.strokeStyle = `rgba(232, 93, 128, ${p.alpha})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.stroke();
      if (p.alpha < 0.02) pulses.splice(i, 1);
    }

    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.x += b.vx;
      b.y += b.vy;
      b.vy -= 0.03; // float upward joyfully
      b.alpha *= 0.94;
      if (b.isHeart) {
        drawHeart(b.x, b.y, b.r * 2.2, b.rot, b.color.replace(/[\d.]+\)$/, `${b.alpha})`));
      } else {
        ctx.fillStyle = `rgba(255, 255, 255, ${b.alpha * 0.6})`;
        ctx.strokeStyle = `rgba(232, 120, 160, ${b.alpha})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      if (b.alpha < 0.03) bursts.splice(i, 1);
    }

    frame = requestAnimationFrame(render);
  }

  frame = requestAnimationFrame(render);

  signal.addEventListener('abort', () => cancelAnimationFrame(frame), { once: true });

  return {
    pulse(x, y) {
      pulses.push({ x, y, radius: 14, alpha: 0.75 });
      for (let i = 0; i < 16; i++) {
        const angle = (Math.PI * 2 * i) / 16 + Math.random() * 0.3;
        const speed = Math.random() * 4.2 + 1.8;
        bursts.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.8,
          r: Math.random() * 4.5 + 3,
          rot: (Math.random() - 0.5) * 0.6,
          alpha: 0.95,
          isHeart: i % 2 === 0,
          color: heartColors[i % heartColors.length],
        });
      }
    },
    setWarmth(ratio) {
      targetWarmth = Math.min(1, Math.max(0, ratio));
    },
  };
}
/* =========================================
   2. SUBTLE SYNTHESIZED CHIMES
   ========================================= */
function createSoundFX(catAudioSrc, schedule) {
  let muted = false;
  let audioCtx = null;
  const catAudio = new Audio(catAudioSrc);

  function chime(freq, duration = 0.18, type = 'sine') {
    if (muted) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch {
      // Ignore if audio context is blocked
    }
  }

  return {
    dispose() {
      catAudio.pause();
      catAudio.removeAttribute('src');
      catAudio.load();
      audioCtx?.close().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    playCat(step) {
      if (muted) return;
      catAudio.currentTime = 0;
      catAudio.play()?.catch(() => {});
      chime(440 + step * 24, 0.16, 'triangle');
    },
    playFlip() {
      chime(587.33, 0.22, 'sine');
    },
    playOpen() {
      chime(523.25, 0.25, 'sine');
      schedule(() => chime(659.25, 0.35, 'sine'), 110);
    },
  };
}

/* =========================================
   3. MAIN GIFT EXPERIENCE
   ========================================= */
function initializeGift({ recipient, promises }) {
  const content = document.getElementById('gift-content');
  const template = document.getElementById('gift-template');
  content.replaceChildren(template.content.cloneNode(true));

  const lifecycle = new AbortController();
  const { signal } = lifecycle;
  const timers = new Set();
  function schedule(callback, delay) {
    const timer = setTimeout(() => {
      timers.delete(timer);
      callback();
    }, delay);
    timers.add(timer);
  }

  const backdrop = initCosmicBackground(signal);
  const sfx = createSoundFX(catSound, schedule);

  const TOTAL_TAPS = 15;
  let taps = 0;
  let collectedCount = 0;
  let envelopeOpened = false;
  let catX = document.documentElement.clientWidth / 2;
  let catY = document.documentElement.clientHeight * 0.72;

  const topBar = document.getElementById('top-bar');
  const hudCard = document.getElementById('hud-card');
  const gameScreen = document.getElementById('game-screen');
  const finalScreen = document.getElementById('final-screen');
  const cat = document.getElementById('tap-target');
  const progressBar = document.getElementById('progress-bar');
  const tapCounterEl = document.getElementById('tap-counter');
  const catQuipEl = document.getElementById('cat-quip');
  const envelopeWrapper = document.getElementById('the-envelope');
  const envelopeEl = envelopeWrapper.querySelector('.envelope');
  const sceneContainer = document.getElementById('scene-container');
  const cardStack = document.getElementById('card-stack');
  const keepsakeGallery = document.getElementById('keepsake-gallery');
  const galleryGrid = document.getElementById('gallery-grid');
  const soundToggle = document.getElementById('sound-toggle');
  const soundLabel = document.getElementById('sound-label');

  document.title = `Promises for ${recipient}`;
  document.getElementById('dynamic-name').textContent = recipient;
  document.getElementById('envelope-recipient').textContent = recipient;

  soundToggle.addEventListener('click', e => {
    e.stopPropagation();
    const isMuted = sfx.toggleMute();
    soundToggle.classList.toggle('muted', isMuted);
    soundLabel.textContent = isMuted ? 'Muted' : 'Sound On';
  });

  function spawnParticle(symbol, className, x, y) {
    const el = document.createElement('div');
    el.textContent = symbol;
    el.className = className;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    content.appendChild(el);
    schedule(() => el.remove(), 1050);
    return el;
  }

  function getSafeBounds(scale) {
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;

    const baseWidth = cat.offsetWidth || 84;
    const baseHeight = cat.offsetHeight || 84;
    const halfW = (baseWidth * scale) / 2 + 16;
    const halfH = (baseHeight * scale) / 2 + 16;

    const minX = halfW;
    const maxX = Math.max(minX, vw - halfW);

    const hudRect = hudCard.getBoundingClientRect();
    const topBarRect = topBar.getBoundingClientRect();

    const maxY = Math.max(halfH + 10, vh - halfH - 16);
    let minY = hudRect.bottom + halfH + 16;

    if (minY > maxY - 20) {
      minY = Math.min(maxY, topBarRect.bottom + halfH + 10);
    }

    return { minX, maxX, minY, maxY };
  }

  function applyCatPosition(scale = 1, rotateDeg = 0) {
    const { minX, maxX, minY, maxY } = getSafeBounds(scale);
    catX = Math.max(minX, Math.min(maxX, catX));
    catY = Math.max(minY, Math.min(maxY, catY));
    cat.style.left = `${catX}px`;
    cat.style.top = `${catY}px`;
    cat.style.transform = `translate(-50%, -50%) scale(${scale}) rotate(${rotateDeg}deg)`;
  }

  function buildDeckAndGallery() {
    cardStack.replaceChildren();
    galleryGrid.replaceChildren();

    [...promises].reverse().forEach((promise, revIdx) => {
      const naturalIndex = promises.length - 1 - revIdx;
      const card = document.createElement('div');
      card.className = 'flip-card';
      card.style.zIndex = String(revIdx + 1);
      card.dataset.tilt = String((naturalIndex % 2 === 0 ? -1 : 1) * (naturalIndex * 1.1));

      const inner = document.createElement('div');
      inner.className = 'flip-card-inner';

      const front = document.createElement('div');
      front.className = 'flip-card-front';
      const ornament = document.createElement('span');
      ornament.className = 'card-ornament';
      ornament.textContent = '✦';
      const heading = document.createElement('h2');
      heading.textContent = promise.heading;
      const hint = document.createElement('span');
      hint.className = 'card-tap-hint';
      hint.textContent = 'Tap to reveal';
      front.append(ornament, heading, hint);

      const back = document.createElement('div');
      back.className = 'flip-card-back';

      const badge = document.createElement('div');
      badge.className = 'card-badge';
      badge.textContent = `${promise.label} of ${promises.length}`;

      const img = document.createElement('img');
      img.className = 'meme-img';
      img.src = promise.image;
      img.alt = promise.label;

      const text = document.createElement('p');
      text.textContent = promise.text;

      const cue = document.createElement('div');
      cue.className = 'card-next-cue';
      cue.textContent =
        naturalIndex < promises.length - 1
          ? 'Tap again to save & see next →'
          : 'Tap again to view all promises ✨';

      back.append(badge, img, text, cue);
      inner.append(front, back);
      card.append(inner);

      card.addEventListener('click', () => handleCardTap(card, naturalIndex));
      cardStack.append(card);
    });

    promises.forEach(promise => {
      const item = document.createElement('article');
      item.className = 'keepsake-item';

      const img = document.createElement('img');
      img.src = promise.image;
      img.alt = promise.label;

      const h3 = document.createElement('h3');
      h3.textContent = promise.label;

      const p = document.createElement('p');
      p.textContent = promise.text;

      item.append(img, h3, p);
      galleryGrid.append(item);
    });
  }

  function catchCat(event) {
    if (taps >= TOTAL_TAPS) return;
    taps++;

    sfx.playCat(taps);
    backdrop.pulse(catX, catY);
    backdrop.setWarmth(taps / TOTAL_TAPS);

    const emojis = ['🐾', '✨', '💖', '🌸'];
    spawnParticle(
      emojis[taps % emojis.length],
      'floating-emoji',
      event.clientX || catX,
      event.clientY || catY
    );

    progressBar.style.width = `${(taps / TOTAL_TAPS) * 100}%`;
    tapCounterEl.textContent = `${taps} / ${TOTAL_TAPS}`;

    const quipIdx = Math.min(
      catQuips.length - 1,
      Math.floor((taps / TOTAL_TAPS) * catQuips.length)
    );
    catQuipEl.textContent = catQuips[quipIdx];

    if (taps === TOTAL_TAPS) {
      catQuipEl.textContent = 'You caught me! Unlocking...';
      schedule(() => {
        cat.classList.add('hidden');
        gameScreen.classList.add('hidden');
        finalScreen.classList.remove('hidden');
      }, 420);
      return;
    }

    const scale = 1 + (taps / TOTAL_TAPS) * 0.24;
    const { minX, maxX, minY, maxY } = getSafeBounds(scale);
    const spanX = Math.max(0, maxX - minX);
    const spanY = Math.max(0, maxY - minY);
    const minJump = Math.min(90, Math.hypot(spanX, spanY) * 0.35);

    let nextX = minX + Math.random() * spanX;
    let nextY = minY + Math.random() * spanY;

    for (let attempt = 0; attempt < 15; attempt++) {
      const candidateX = minX + Math.random() * spanX;
      const candidateY = minY + Math.random() * spanY;
      if (Math.hypot(candidateX - catX, candidateY - catY) >= minJump) {
        nextX = candidateX;
        nextY = candidateY;
        break;
      }
    }

    catX = nextX;
    catY = nextY;
    applyCatPosition(scale, Math.random() * 24 - 12);
  }

  function openEnvelope() {
    if (envelopeOpened) return;
    envelopeOpened = true;
    sfx.playOpen();

    const rect = envelopeWrapper.getBoundingClientRect();
    const originX = rect.left + rect.width / 2;
    const originY = rect.top + rect.height / 2;
    backdrop.pulse(originX, originY);

    envelopeEl.classList.add('open');

    const symbols = ['✨', '💖', '🌸', '💛'];
    const burstRadius = Math.min(document.documentElement.clientWidth * 0.85, 380);
    for (let i = 0; i < 26; i++) {
      schedule(() => {
        const p = spawnParticle(symbols[i % symbols.length], 'sprinkle', originX, originY);
        p.style.setProperty('--tx', `${(Math.random() - 0.5) * burstRadius}px`);
        p.style.setProperty('--ty', `${(Math.random() - 0.65) * burstRadius}px`);
      }, i * 16);
    }

    const cards = Array.from(cardStack.children);
    schedule(() => {
      cards.forEach(card => {
        card.style.opacity = '1';
        card.style.transform = `translateY(-40px) scale(1) rotate(${card.dataset.tilt}deg)`;
      });

      schedule(() => {
        envelopeWrapper.style.opacity = '0';
        envelopeWrapper.style.pointerEvents = 'none';
        cards.forEach(card => {
          card.style.pointerEvents = 'auto';
          card.style.transform = `translateY(0px) scale(1) rotate(${card.dataset.tilt}deg)`;
        });
        document.getElementById('final-title').textContent = 'Promises I Made';
        document.getElementById('final-subtitle').textContent = 'Tap the top card to reveal Promise #1...';
      }, 750);
    }, 500);
  }

  function handleCardTap(card, index) {
    if (card.classList.contains('is-collected')) return;

    if (!card.classList.contains('is-flipped')) {
      sfx.playFlip();
      card.classList.add('is-flipped');
      card.style.transform = 'translateY(0px) scale(1.01) rotate(0deg)';
      document.getElementById('final-subtitle').textContent =
        'Tap the card again to save it & continue...';
      return;
    }

    sfx.playFlip();
    card.classList.add('is-collected');
    collectedCount++;

    if (collectedCount < promises.length) {
      document.getElementById('final-subtitle').textContent = `Tap to reveal Promise #${index + 2}...`;
    } else {
      schedule(() => {
        sceneContainer.classList.add('hidden');
        keepsakeGallery.classList.remove('hidden');
        document.getElementById('final-title').textContent = 'Every Promise, Always';
        document.getElementById('final-subtitle').textContent =
          'Here are all the promises I made for you.';
      }, 450);
    }
  }

  function resetExperience() {
    taps = 0;
    collectedCount = 0;
    envelopeOpened = false;

    backdrop.setWarmth(0);
    progressBar.style.width = '0%';
    tapCounterEl.textContent = `0 / ${TOTAL_TAPS}`;
    catQuipEl.textContent = 'Tap the glowing cat below';

    envelopeEl.classList.remove('open');
    envelopeWrapper.style.opacity = '1';
    envelopeWrapper.style.pointerEvents = 'auto';

    sceneContainer.classList.remove('hidden');
    keepsakeGallery.classList.add('hidden');
    document.getElementById('final-title').textContent = 'You Unlocked a Letter';
    document.getElementById('final-subtitle').textContent = 'Tap the gold wax seal to open it...';

    buildDeckAndGallery();
    finalScreen.classList.add('hidden');
    gameScreen.classList.remove('hidden');
    cat.classList.remove('hidden');
    positionCatAtStart();
  }

  function positionCatAtStart() {
    const { minX, maxX, minY, maxY } = getSafeBounds(1);
    catX = (minX + maxX) / 2;
    catY = (minY + maxY) / 2;
    applyCatPosition(1, 0);
  }

  content.addEventListener('click', e => {
    if (e.target.closest('#tap-target, .envelope-wrapper, .flip-card, button, .keepsake-item')) return;
    const symbols = ['✨', '💖', '✦'];
    spawnParticle(symbols[Math.floor(Math.random() * symbols.length)], 'floating-emoji', e.clientX, e.clientY);
  }, { signal });

  function handleViewportChange() {
    if (cat.classList.contains('hidden')) return;
    const currentScale = 1 + (taps / TOTAL_TAPS) * 0.24;
    applyCatPosition(currentScale, 0);
  }

  cat.addEventListener('click', catchCat);
  envelopeWrapper.addEventListener('click', openEnvelope);
  document.getElementById('replay-btn').addEventListener('click', resetExperience);
  window.addEventListener('resize', handleViewportChange, { signal });
  window.addEventListener('orientationchange', handleViewportChange, { signal });
  window.visualViewport?.addEventListener('resize', handleViewportChange, { signal });

  const observer = 'ResizeObserver' in window ? new ResizeObserver(handleViewportChange) : null;
  observer?.observe(hudCard);
  buildDeckAndGallery();

  cat.classList.remove('hidden');
  const firstFrame = requestAnimationFrame(positionCatAtStart);

  return () => {
    lifecycle.abort();
    observer?.disconnect();
    cancelAnimationFrame(firstFrame);
    timers.forEach(timer => clearTimeout(timer));
    timers.clear();
    sfx.dispose();
  };
}

loadRecipientGift({
  templateKey: 'promises-i-made',
  templateVersion: 2,
  hydrate: (payload, mediaUrl) => initializeGift(adaptPromisesGift(payload, mediaUrl)),
  mountDemo: () => initializeGift(demoGift),
});
