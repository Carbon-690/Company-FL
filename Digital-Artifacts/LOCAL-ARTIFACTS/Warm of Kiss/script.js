function initializePinLock(CONFIG) {
  const lock = document.getElementById('pin-lock');
  const form = document.getElementById('pin-form');
  const input = document.getElementById('pin-input');
  const error = document.getElementById('pin-error');
  const content = document.getElementById('gift-content');
  const pinLock = CONFIG.pinLock;

  const showGift = () => {
    lock.hidden = true;
    content.classList.remove('pin-locked');
    content.inert = false;
  };

  if (!pinLock?.enabled) {
    showGift();
    return;
  }

  const correctPin = String(pinLock.pin ?? '');
  if (!/^\d{4}$/.test(correctPin)) {
    error.textContent = 'This gift can’t be opened right now.';
    input.disabled = true;
    form.querySelector('button').disabled = true;
    return;
  }

  input.addEventListener('input', () => {
    input.value = input.value.replace(/\D/g, '').slice(0, 4);
    input.removeAttribute('aria-invalid');
    error.textContent = '';
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();

    if (input.value.length !== 4) {
      error.textContent = 'Enter all four digits, please ♡';
      input.setAttribute('aria-invalid', 'true');
      input.focus();
    } else if (input.value !== correctPin) {
      error.textContent = 'That PIN doesn’t match. Try again ♡';
      input.value = '';
      input.setAttribute('aria-invalid', 'true');
      input.focus();
    } else {
      showGift();
      document.getElementById('startBtn').focus({ preventScroll: true });
    }
  });
}

function initializeGift(CONFIG, restart) {
  if (!window.gsap) throw new Error('Animation unavailable');
  const content = document.getElementById('gift-content');
  const template = content.innerHTML;
  const listeners = new AbortController();
  const timers = new Set();
  const animations = new Set();
  const particles = new Set();

  const later = (callback, delay) => {
    const timer = setTimeout(() => {
      timers.delete(timer);
      if (!listeners.signal.aborted) callback();
    }, delay);
    timers.add(timer);
  };

  const gsap = Object.fromEntries(
    ['to', 'from', 'fromTo', 'set'].map((method) => [
      method,
      (...args) => {
        const animation = window.gsap[method](...args);
        animations.add(animation);
        return animation;
      },
    ])
  );

  document.title = 'Warm of Kiss';

  // --- DOM REFS ---
  const topHud = document.getElementById('topHud');
  const soundToggle = document.getElementById('soundToggle');
  const soundLabel = document.getElementById('soundLabel');

  const startOverlay = document.getElementById('startOverlay');
  const startBtn = document.getElementById('startBtn');
  const scene1 = document.getElementById('scene1');
  const scene2 = document.getElementById('scene2');
  const scene3 = document.getElementById('scene3');
  const scene4 = document.getElementById('scene4');
  const finalGif = document.getElementById('finalGif');
  const finalOverlay = document.getElementById('finalOverlay');
  const finalText = document.getElementById('finalText');
  const replayBtn = document.getElementById('replayBtn');

  const chargeRingProgress = document.getElementById('chargeRingProgress');
  const chargeHeart = document.getElementById('chargeHeart');
  const chargeStatus = document.getElementById('chargeStatus');
  const chargeHint = document.getElementById('chargeHint');
  const meterTrack = document.getElementById('meterTrack');
  const meterFill = document.getElementById('meterFill');
  const meterTips = document.getElementById('meterTips');
  const meterWrap = document.getElementById('meterWrap');

  const envelope = document.getElementById('envelope');
  const deckEl = document.getElementById('deck');
  const deckCounter = document.getElementById('deckCounter');
  const undoCardBtn = document.getElementById('undoCardBtn');
  const resetBtn = document.getElementById('resetBtn');

  // --- STATE ---
  const RING_CIRCUMFERENCE = 2 * Math.PI * 52;
  let meterValue = 0;
  let audioEl = null;
  let isMuted = false;
  let isPlaying = false;
  let cardsStack = [];
  let dismissedCards = [];
  let totalCards = 0;
  let envelopeOpened = false;
  let burstInterval = null;
  let decayInterval = null;
  let holdInterval = null;

  // --- INTERACTIVE VELVET BOKEH & SILK PETAL CANVAS ---
  const canvas = document.getElementById('ambientCanvas');
  const ctx = canvas.getContext('2d');
  let canvasW = (canvas.width = window.innerWidth);
  let canvasH = (canvas.height = window.innerHeight);
  let rafId = null;
  let previousFrameTime = null;
  let warmthRatio = 0;
  const middleGlow = window.gsap.utils.interpolate('#360430', '#4c0638');
  const outerGlow = window.gsap.utils.interpolate('#5e0634', '#8f0a42');
  const ripples = [];

  const handleResize = () => {
    canvasW = canvas.width = window.innerWidth;
    canvasH = canvas.height = window.innerHeight;
  };
  window.addEventListener('resize', handleResize, { signal: listeners.signal });

  const bokehOrbs = Array.from({ length: 14 }, () => ({
    x: Math.random() * canvasW,
    y: Math.random() * canvasH,
    r: 45 + Math.random() * 95,
    vx: (Math.random() - 0.5) * 0.35,
    vy: -0.15 - Math.random() * 0.25,
    hue: Math.random() > 0.35 ? 332 : 34,
    alpha: 0.06 + Math.random() * 0.08,
  }));

  const petals = Array.from({ length: 22 }, () => ({
    x: Math.random() * canvasW,
    y: Math.random() * canvasH,
    size: 5 + Math.random() * 7,
    vy: 0.35 + Math.random() * 0.65,
    swayAmp: 0.4 + Math.random() * 0.8,
    phase: Math.random() * Math.PI * 2,
    rot: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 0.025,
    alpha: 0.22 + Math.random() * 0.32,
  }));

  function addCanvasRipple(x, y) {
    ripples.push({ x, y, r: 6, maxR: 95, alpha: 0.55 });
  }

  function renderAmbientCanvas(now) {
    const t = now * 0.001;
    const elapsed = now - (previousFrameTime ?? now);
    previousFrameTime = now;
    // Ease toward the charge level so rapid taps cannot jump the palette.
    warmthRatio += (meterValue / 100 - warmthRatio) * (1 - Math.exp(-elapsed / 220));
    ctx.clearRect(0, 0, canvasW, canvasH);

    // Rich shifting velvet gradient
    const grad = ctx.createLinearGradient(0, 0, canvasW, canvasH);
    grad.addColorStop(0, '#180220');
    grad.addColorStop(0.5, middleGlow(warmthRatio));
    grad.addColorStop(1, outerGlow(warmthRatio));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvasW, canvasH);

    const speedBoost = 1 + warmthRatio * 1.4;

    // Soft rose & champagne bokeh orbs
    for (const orb of bokehOrbs) {
      orb.x += orb.vx * speedBoost;
      orb.y += orb.vy * speedBoost;
      if (orb.y < -orb.r) {
        orb.y = canvasH + orb.r;
        orb.x = Math.random() * canvasW;
      }
      if (orb.x < -orb.r) orb.x = canvasW + orb.r;
      if (orb.x > canvasW + orb.r) orb.x = -orb.r;

      const g = ctx.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, orb.r);
      const boostAlpha = orb.alpha * (1 + warmthRatio * 0.65);
      g.addColorStop(0, `hsla(${orb.hue}, 90%, 68%, ${boostAlpha})`);
      g.addColorStop(1, `hsla(${orb.hue}, 90%, 68%, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Drifting silk petals
    for (const p of petals) {
      p.y += p.vy * speedBoost;
      p.x += Math.sin(t + p.phase) * p.swayAmp;
      p.rot += p.rotSpeed * speedBoost;
      if (p.y > canvasH + 20) {
        p.y = -20;
        p.x = Math.random() * canvasW;
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = `rgba(255, 175, 210, ${p.alpha})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Touch ripples
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += 2.6;
      rp.alpha *= 0.94;
      if (rp.alpha < 0.02 || rp.r >= rp.maxR) {
        ripples.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = `rgba(255, 185, 218, ${rp.alpha})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    rafId = requestAnimationFrame(renderAmbientCanvas);
  }
  rafId = requestAnimationFrame(renderAmbientCanvas);

  // --- HELPERS ---
  const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));

  const haptic = (ms = 12) => {
    if (navigator.vibrate) navigator.vibrate(ms);
  };

  

  function getChargeStatusText(val) {
    if (val === 0) return 'Waiting for your touch…';
    if (val < 30) return 'Warming up softly… ✨';
    if (val < 60) return 'Heartbeats getting closer… 💓';
    if (val < 90) return 'Sparks flying everywhere… 🔥';
    if (val < 100) return 'Almost overflowing… 💋';
    return '100% — Overflowing with love! 💖';
  }

  const setMeter = (v) => {
    meterValue = clamp(Math.round(v));
    meterFill.style.width = `${meterValue}%`;
    meterTips.textContent = `${meterValue}%`;
    meterTrack.setAttribute('aria-valuenow', String(meterValue));
    chargeStatus.textContent = getChargeStatusText(meterValue);

    const offset = RING_CIRCUMFERENCE * (1 - meterValue / 100);
    chargeRingProgress.style.strokeDashoffset = String(offset);
  };

  // --- AUDIO ---
  function createAndPlayAudio() {
    if (audioEl) return audioEl;
    if (!CONFIG.audioSrc) return null;

    audioEl = new Audio(CONFIG.audioSrc);
    audioEl.loop = true;
    audioEl.volume = 0;
    audioEl.preload = 'auto';
    audioEl.play().catch(() => {
      isMuted = true;
      soundToggle.classList.add('muted');
      soundLabel.textContent = 'Sound Off';
    });

    gsap.to(audioEl, {
      volume: 0.5,
      duration: CONFIG.audioFadeIn,
      ease: 'sine.inOut',
    });
    return audioEl;
  }

  function toggleAudio() {
    if (!audioEl) return;
    isMuted = !isMuted;
    audioEl.muted = isMuted;
    if (!isMuted && audioEl.paused) {
      audioEl.play().catch(() => {});
    }
    soundToggle.classList.toggle('muted', isMuted);
    soundLabel.textContent = isMuted ? 'Sound Off' : 'Sound On';
  }

  // --- START ---
  function startExperience() {
    if (isPlaying) return;
    isPlaying = true;
    haptic(20);

    gsap.to(startOverlay, {
      opacity: 0,
      duration: 0.45,
      pointerEvents: 'none',
      onComplete: () => {
        startOverlay.classList.add('hidden');
      },
    });

    gsap.to('.initial-blur', {
      filter: 'blur(0px)',
      scale: 1,
      duration: 1.3,
      ease: 'power2.inOut',
      onComplete: () => {
        document.querySelectorAll('.initial-blur').forEach((el) => {
          el.classList.remove('initial-blur');
          el.style.filter = '';
          el.style.transform = '';
        });
      },
    });

    topHud.classList.remove('hidden');
    if (!CONFIG.audioSrc) {
      soundToggle.classList.add('hidden');
    } else {
      createAndPlayAudio();
    }

    if (CONFIG.meterAutoDecay > 0) {
      decayInterval = setInterval(() => {
        if (scene1.classList.contains('active') && meterValue > 0 && meterValue < 100 && !holdInterval) {
          setMeter(meterValue - CONFIG.meterAutoDecay);
        }
      }, 1000);
    }

    gsap.from('#scene1 .big-card', { y: 24, opacity: 0, duration: 0.6, ease: 'expo.out' });
  }

  // --- METER ---
  function stopHoldCharge() {
    if (holdInterval) {
      clearInterval(holdInterval);
      holdInterval = null;
    }
  }

  function meterTap() {
    if (meterValue >= 100) return;
    haptic(10);
    setMeter(meterValue + CONFIG.meterIncrementOnTap);

    gsap.fromTo(chargeHeart, { scale: 0.88 }, { scale: 1.1, duration: 0.15, yoyo: true, repeat: 1, ease: 'power1.out' });
    gsap.fromTo(meterWrap, { scale: 0.99 }, { scale: 1, duration: 0.14, ease: 'power1.out' });

    if (meterValue >= 100) {
      stopHoldCharge();
      setMeter(100);
      haptic([25, 40, 35]);
      chargeHint.textContent = 'Envelope unlocked! Preparing your surprise…';
      gsap.to(meterWrap, { scale: 1.03, duration: 0.25, yoyo: true, repeat: 1, ease: 'power1.inOut' });
      later(() => showEnvelope(), CONFIG.envelopeAppearDelay * 1000);
    }
  }

  // --- ENVELOPE ---
  function showEnvelope() {
    scene1.classList.remove('active');
    scene2.classList.add('active');
    gsap.fromTo(
      envelope,
      { y: -32, scale: 0.9, opacity: 0 },
      { y: 0, scale: 1, opacity: 1, duration: 0.7, ease: 'elastic.out(1, 0.6)' }
    );
    gsap.to('.env-seal', {
      scale: 1.09,
      yoyo: true,
      repeat: -1,
      duration: 1.35,
      ease: 'sine.inOut',
    });
  }

  function openEnvelope() {
    if (envelopeOpened) return;
    envelopeOpened = true;
    haptic(25);

    gsap.to('.env-seal', { scale: 0, opacity: 0, duration: 0.25, ease: 'power2.in' });
    gsap.to('.env-top', {
      rotateX: -175,
      transformPerspective: 950,
      duration: 0.72,
      transformOrigin: 'top center',
      ease: 'power3.inOut',
    });
    gsap.to('.env-letter-peek', {
      y: -26,
      duration: 0.55,
      delay: 0.25,
      ease: 'power2.out',
    });
    gsap.to(envelope, {
      y: -18,
      duration: 0.45,
      delay: 0.5,
      opacity: 0,
      scale: 0.95,
      onComplete: () => {
        scene2.classList.remove('active');
        scene3.classList.add('active');
        emitDeck();
      },
    });
  }

  // --- CARDS (TAP OR SWIPE + UNDO) ---
  function updateDeckControls() {
    const remaining = deckEl.children.length;
    const current = Math.min(totalCards, totalCards - remaining + 1);
    deckCounter.textContent = `${current} / ${totalCards}`;
    undoCardBtn.disabled = dismissedCards.length === 0;
  }

  function restackRemainingCards() {
    const remaining = Array.from(deckEl.children);
    const count = remaining.length;
    remaining.forEach((cardEl, idx) => {
      const depthFromTop = count - 1 - idx;
      const targetScale = 1 - depthFromTop * 0.035;
      const targetY = depthFromTop * 6;
      const targetRot = depthFromTop === 0 ? 0 : (idx % 2 === 0 ? -1 : 1) * (2 + depthFromTop * 1.1);
      gsap.to(cardEl, {
        scale: targetScale,
        y: targetY,
        x: 0,
        rotation: targetRot,
        duration: 0.35,
        ease: 'power2.out',
      });
    });
  }

  function buildCardElement(card, stackIndex, depthFromTop) {
    const el = document.createElement('div');
    el.className = 'card-item glass-card';
    el.style.zIndex = String(20 + stackIndex);
    const hue = 330 - depthFromTop * 12;
    el.style.background = `linear-gradient(170deg, rgba(255,255,255,0.13), rgba(255,255,255,0.04)), linear-gradient(170deg, hsl(${hue} 78% 55% / 0.24), hsl(${hue} 68% 34% / 0.18))`;
    el.style.border = '1px solid rgba(255,255,255,0.22)';
    el.style.backdropFilter = 'blur(12px) saturate(130%)';
    el.style.webkitBackdropFilter = 'blur(12px) saturate(130%)';

    const imageWrap = document.createElement('div');
    imageWrap.className = 'card-image-box';
    const image = document.createElement('img');
    image.src = card.image;
    image.alt = card.title || 'Memory';
    image.onerror = () => {
      image.style.display = 'none';
    };
    imageWrap.append(image);
    el.append(imageWrap);

    const hasTitle = Boolean(card.title && card.title.trim());
    const hasBody = Boolean(card.body && card.body.trim());

    if (hasTitle || hasBody) {
      const meta = document.createElement('div');
      meta.className = 'card-meta';
      if (hasTitle) {
        const titleEl = document.createElement('div');
        titleEl.className = 'title';
        titleEl.textContent = card.title;
        meta.append(titleEl);
      }
      if (hasBody) {
        const bodyEl = document.createElement('div');
        bodyEl.className = 'body';
        bodyEl.textContent = card.body;
        meta.append(bodyEl);
      }
      el.append(meta);
    }

    el._cardData = card;
    return el;
  }

  function emitDeck() {
    cardsStack = [...CONFIG.cards].slice(0, CONFIG.maxCardsShown).reverse();
    dismissedCards = [];
    totalCards = cardsStack.length;
    deckEl.replaceChildren();
    updateDeckControls();

    cardsStack.forEach((card, index) => {
      const depthFromTop = totalCards - 1 - index;
      const targetScale = 1 - depthFromTop * 0.035;
      const targetY = depthFromTop * 6;
      const targetRot = depthFromTop === 0 ? 0 : (index % 2 === 0 ? -1 : 1) * (2 + depthFromTop * 1.1);

      const el = buildCardElement(card, index, depthFromTop);
      deckEl.appendChild(el);

      gsap.fromTo(
        el,
        { y: -55, opacity: 0, scale: 0.88, rotation: 0 },
        {
          y: targetY,
          opacity: 1,
          scale: targetScale,
          rotation: targetRot,
          duration: 0.62,
          delay: depthFromTop * CONFIG.cardFlyOutStagger,
          ease: 'back.out(1.2)',
        }
      );
    });

    enableTopCard();
  }

  function dismissTopCard(el, direction = 1) {
    if (el._dismissed) return;
    el._dismissed = true;
    el.style.pointerEvents = 'none';
    haptic(14);
    dismissedCards.push(el._cardData);

    gsap.to(el, {
      rotationY: direction * -105,
      rotationZ: direction * 14,
      transformPerspective: 1000,
      x: direction * 280,
      y: -45,
      opacity: 0,
      duration: 0.52,
      ease: 'power3.in',
      onComplete: () => {
        el.remove();
        if (deckEl.children.length > 0) {
          updateDeckControls();
          restackRemainingCards();
          enableTopCard();
        } else {
          playFinaleScene();
        }
      },
    });
  }

  function undoLastCard() {
    if (dismissedCards.length === 0 || !scene3.classList.contains('active')) return;
    const prevCard = dismissedCards.pop();
    const newIndex = deckEl.children.length;
    const el = buildCardElement(prevCard, newIndex, 0);
    deckEl.appendChild(el);

    updateDeckControls();
    restackRemainingCards();
    gsap.fromTo(
      el,
      { x: 240, y: -40, opacity: 0, rotationZ: 12, scale: 0.94 },
      { x: 0, y: 0, opacity: 1, rotationZ: 0, scale: 1, duration: 0.45, ease: 'back.out(1.2)' }
    );
    enableTopCard();
  }

  function enableTopCard() {
    const children = deckEl.children;
    if (!children || children.length === 0) return;
    const top = children[children.length - 1];
    if (top._bound) return;
    top._bound = true;

    let startX = 0;
    let deltaX = 0;
    let dragging = false;

    top.addEventListener(
      'pointerdown',
      (e) => {
        if (top._dismissed) return;
        dragging = true;
        startX = e.clientX;
        deltaX = 0;
        top.setPointerCapture?.(e.pointerId);
      },
      { signal: listeners.signal }
    );

    top.addEventListener(
      'pointermove',
      (e) => {
        if (!dragging || top._dismissed) return;
        deltaX = e.clientX - startX;
        gsap.set(top, { x: deltaX, rotationZ: deltaX * 0.05 });
      },
      { signal: listeners.signal }
    );

    const endGesture = () => {
      if (!dragging || top._dismissed) return;
      dragging = false;
      if (Math.abs(deltaX) > 55) {
        dismissTopCard(top, deltaX > 0 ? 1 : -1);
      } else if (Math.abs(deltaX) < 12) {
        dismissTopCard(top, 1);
      } else {
        gsap.to(top, { x: 0, rotationZ: 0, duration: 0.3, ease: 'back.out(1.5)' });
      }
    };

    top.addEventListener('pointerup', endGesture, { signal: listeners.signal });
    top.addEventListener('pointercancel', endGesture, { signal: listeners.signal });
  }

  // --- GIF & FINALE ---
  function playFinaleScene() {
    scene3.classList.remove('active');
    scene4.classList.add('active');

    finalGif.removeAttribute('src');
    finalGif.src = CONFIG.finalImageSrc;
    finalGif.onerror = () => {
      finalGif.alt = '🧸💖';
    };
    gsap.from('.video-card', { y: 18, duration: 0.65, ease: 'power2.out', clearProps: 'transform' });

    burstInterval = setInterval(() => {
      if (!document.hidden) spawnEmojiBurst(10);
    }, 450);

    later(() => {
      triggerFinale();
    }, 4500);
  }

  function triggerFinale() {
    if (burstInterval) clearInterval(burstInterval);

    // Set the starting brightness explicitly so the closing blur starts in full color.
    gsap.fromTo(
      '#scene',
      { filter: 'blur(0px) brightness(1)' },
      { filter: 'blur(20px) brightness(1.12)', duration: 2.4, ease: 'power2.inOut' }
    );

    finalText.textContent = CONFIG.finalMessage;
    finalOverlay.classList.add('visible');
    finalOverlay.setAttribute('aria-hidden', 'false');
    gsap.to(finalOverlay, { opacity: 1, duration: 1.5, delay: 0.35 });

    gsap.fromTo(
      finalText,
      { scale: 0.86, opacity: 0 },
      { scale: 1, opacity: 1, duration: 1.25, delay: 0.65, ease: 'elastic.out(1, 0.55)' }
    );
    gsap.fromTo(
      replayBtn,
      { y: 12, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.8, delay: 1.35, ease: 'power2.out' }
    );
  }

  function spawnEmojiBurst(forceCount = null) {
    const emojis = ['💋', '❤️', '💖', '✨', '💕', '😍', '😘', '🧸'];
    const count = forceCount || 45;

    for (let i = 0; i < count; i++) {
      const el = document.createElement('div');
      el.textContent = emojis[Math.floor(Math.random() * emojis.length)];
      el.className = 'emoji-particle';
      document.body.appendChild(el);
      particles.add(el);

      const xStart = window.innerWidth / 2;
      const yStart = window.innerHeight / 2;
      const angle = Math.random() * Math.PI * 2;
      const velocity = 130 + Math.random() * 340;
      const xEnd = xStart + Math.cos(angle) * velocity;
      const yEnd = yStart + Math.sin(angle) * velocity;

      gsap.set(el, { x: xStart, y: yStart, scale: 0.5, opacity: 1 });
      gsap.to(el, {
        x: xEnd,
        y: yEnd,
        rotation: Math.random() * 360,
        scale: 1 + Math.random() * 1.3,
        opacity: 0,
        duration: 1.4 + Math.random() * 0.8,
        ease: 'power2.out',
        onComplete: () => {
          el.remove();
          particles.delete(el);
        },
      });
    }
  }

  function spawnTapBurst(x, y) {
    const emojis = ['💋', '💖', '✨', '💕', '🌸'];
    const count = 6;

    for (let i = 0; i < count; i++) {
      const el = document.createElement('div');
      el.textContent = emojis[Math.floor(Math.random() * emojis.length)];
      el.className = 'emoji-particle';
      el.style.fontSize = '21px';
      document.body.appendChild(el);
      particles.add(el);

      const angle = Math.random() * Math.PI * 2;
      const velocity = 42 + Math.random() * 120;
      const xEnd = x + Math.cos(angle) * velocity;
      const yEnd = y + Math.sin(angle) * velocity;

      gsap.set(el, { x, y, scale: 0.25, opacity: 1 });
      gsap.to(el, {
        x: xEnd,
        y: yEnd,
        rotation: Math.random() * 180,
        scale: 0.55 + Math.random() * 0.75,
        opacity: 0,
        duration: 0.72 + Math.random() * 0.55,
        ease: 'power2.out',
        onComplete: () => {
          el.remove();
          particles.delete(el);
        },
      });
    }
  }

  // --- EVENTS ---
  startBtn.addEventListener('click', startExperience, { once: true, signal: listeners.signal });
  soundToggle.addEventListener('click', toggleAudio, { signal: listeners.signal });

  content.addEventListener(
    'pointerdown',
    (e) => {
      if (!isPlaying) return;
      const isControlBtn = Boolean(e.target.closest('.btn, .sound-toggle'));
      if (!isControlBtn) {
        addCanvasRipple(e.clientX, e.clientY);
        spawnTapBurst(e.clientX, e.clientY);
      }
      if (scene1.classList.contains('active') && !isControlBtn) {
        meterTap();
        stopHoldCharge();
        holdInterval = setInterval(() => {
          if (scene1.classList.contains('active') && meterValue < 100) {
            meterTap();
          } else {
            stopHoldCharge();
          }
        }, 145);
      }
    },
    { signal: listeners.signal }
  );

  window.addEventListener('pointerup', stopHoldCharge, { signal: listeners.signal });
  window.addEventListener('pointercancel', stopHoldCharge, { signal: listeners.signal });

  envelope.addEventListener('click', openEnvelope, { once: true, signal: listeners.signal });
  envelope.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openEnvelope();
      }
    },
    { signal: listeners.signal }
  );

  undoCardBtn.addEventListener('click', undoLastCard, { signal: listeners.signal });
  resetBtn.addEventListener('click', restart, { signal: listeners.signal });
  replayBtn.addEventListener('click', restart, { signal: listeners.signal });
  setMeter(0);

  return () => {
    listeners.abort();
    cancelAnimationFrame(rafId);
    timers.forEach(clearTimeout);
    clearInterval(burstInterval);
    clearInterval(decayInterval);
    stopHoldCharge();
    animations.forEach((animation) => animation.kill());
    particles.forEach((element) => element.remove());
    if (audioEl) {
      audioEl.pause();
      audioEl.removeAttribute('src');
      audioEl.load();
    }
    content.innerHTML = template;
  };
}

document.addEventListener('DOMContentLoaded', () => {
  let dispose;
  const restart = () => {
    dispose?.();
    dispose = initializeGift(GIFT_DATA, restart);
  };
  restart();
  initializePinLock(GIFT_DATA);
});
