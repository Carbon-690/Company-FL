import { adaptWarmGift } from './config.js';
import { loadRecipientGift } from './gift-loader.js';

function initializeGift(CONFIG, restart) {
  // The bundled classic script executes before this module. Fail closed if the
  // animation runtime is unavailable instead of exposing a half-started scene.
  if (!window.gsap) throw new Error('Animation unavailable');
  const content = document.getElementById('gift-content');
  const template = content.innerHTML;
  const listeners = new AbortController();
  const timers = new Set();
  const animations = new Set();
  const particles = new Set();
  const later = (callback, delay) => {
    const timer = setTimeout(() => { timers.delete(timer); if (!listeners.signal.aborted) callback(); }, delay);
    timers.add(timer);
  };
  const gsap = Object.fromEntries(['to', 'from', 'fromTo', 'set'].map(method => [method, (...args) => {
    const animation = window.gsap[method](...args);
    animations.add(animation);
    return animation;
  }]));
  document.title = 'Warm of Kiss';
  // --- DOM REFS ---
  const startOverlay = document.getElementById("startOverlay");
  const startBtn = document.getElementById("startBtn");
  const scene1 = document.getElementById("scene1");
  const scene2 = document.getElementById("scene2");
  const scene3 = document.getElementById("scene3");
  const scene4 = document.getElementById("scene4"); // Finale Scene
  const finalGif = document.getElementById("finalGif"); // Image Element
  const finalOverlay = document.getElementById("finalOverlay");
  const finalText = document.getElementById("finalText");

  const meterFill = document.getElementById("meterFill");
  const meterTips = document.getElementById("meterTips");
  const meterWrap = document.getElementById("meterWrap");
  const envelope = document.getElementById("envelope");
  const deckEl = document.getElementById("deck");
  const resetBtn = document.getElementById("resetBtn");

  // --- STATE ---
  let meterValue = 0; 
  let audioEl = null;
  let isPlaying = false;
  let cardsStack = [];
  let envelopeOpened = false;
  let burstInterval = null; // Variable to hold the continuous burst timer

  // --- HELPERS ---
  const clamp = (v, a=0, b=100) => Math.max(a, Math.min(b, v));

  const setMeter = (v) => {
    meterValue = clamp(Math.round(v));
    meterFill.style.width = meterValue + "%";
    meterTips.textContent = meterValue + "%";
    gsap.to(meterFill, { boxShadow: `0 10px 30px rgba(255,45,149,${Math.min(0.25, meterValue/400)})`, duration: 0.2 });
  };

  // --- AUDIO ---
  function createAndPlayAudio() {
    if (audioEl) return audioEl;
    audioEl = new Audio(CONFIG.audioSrc);
    audioEl.loop = true;
    audioEl.volume = 0; 
    audioEl.preload = "auto";
    audioEl.play().catch(()=>{ console.log("Audio autoplay blocked until interaction"); });
    
    // Fade in to 50% volume
    gsap.to(audioEl, { volume: 0.5, duration: CONFIG.audioFadeIn, ease: "sine.inOut" });
    return audioEl;
  }

  // --- START ---
  function startExperience() {
    if (isPlaying) return;
    gsap.to(startOverlay, { opacity: 0, duration: 0.45, pointerEvents: "none", onComplete: () => {
      startOverlay.classList.add("hidden");
    }});

    // REMOVE BLUR smoothly
    gsap.to(".initial-blur", { 
        filter: "blur(0px)", scale: 1, duration: 1.5, ease: "power2.inOut", 
        onComplete: () => {
            document.querySelectorAll(".initial-blur").forEach(el => {
                el.classList.remove("initial-blur");
                el.style.filter = ""; el.style.transform = ""; 
            });
        }
    });

    createAndPlayAudio();
    isPlaying = true;
    gsap.from(".big-card", { y: 30, opacity: 0, duration: 0.6, ease: "expo.out" });
  }

  // --- METER ---
  function meterTap() {
    if (meterValue >= 100) return;
    setMeter(meterValue + CONFIG.meterIncrementOnTap);
    gsap.fromTo(meterWrap, { scale: 0.995 }, { scale: 1, duration: 0.12, ease: "power1.out" });

    if (meterValue >= 100) {
      setMeter(100);
      gsap.to(meterWrap, { scale: 1.02, duration: 0.25, yoyo: true, repeat: 1, ease: "power1.inOut" });
      later(() => showEnvelope(), CONFIG.envelopeAppearDelay * 1000);
    }
  }

  // --- ENVELOPE ---
  function showEnvelope() {
    scene1.classList.remove("active");
    scene2.classList.add("active");
    gsap.fromTo(envelope, { y: -40, scale: 0.9, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.7, ease: "elastic.out(1,0.6)" });
    gsap.to(".env-seal", { scale: 1.06, yoyo: true, repeat: -1, duration: 1.6, ease: "sine.inOut", opacity: 0.98 });
  }

  function openEnvelope() {
    if (envelopeOpened) return;
    envelopeOpened = true;
    gsap.to(".env-top", { rotateX: -160, duration: 0.8, transformOrigin: "top center", ease: "power3.inOut" });
    gsap.to(envelope, { y: -18, duration: 0.45, delay: 0.4, opacity: 0, scale: 0.96, onComplete: () => {
      scene2.classList.remove("active");
      scene3.classList.add("active");
      emitDeck();
    }});
  }

  // --- CARDS ---
  function emitDeck() {
    cardsStack = [...CONFIG.cards].slice(0, CONFIG.maxCardsShown).reverse();
    deckEl.replaceChildren();
    
    cardsStack.forEach((card, index) => {
      const el = document.createElement("div");
      el.className = "card-item glass-card";
      el.style.zIndex = 20 + index;
      const hue = 320 - (index * 18);
      el.style.background = `linear-gradient(180deg, rgba(255,255,255,0.02), rgba(255,255,255,0.01)), linear-gradient(180deg,hsl(${hue} 80% 55% / 0.12), hsl(${hue} 70% 40% / 0.08))`;
      el.style.border = "1px solid rgba(255,255,255,0.08)";
      el.style.backdropFilter = "blur(8px) saturate(120%)";
      el.style.left = `${(Math.random() * 8) - 4}px`;
      el.style.top = `${(Math.random() * 8) - 4}px`;
      el.style.transform = `rotate(${(Math.random()*10)-5}deg) scale(${1 - index * 0.02})`;

      // All card content uses DOM properties after the full payload validates.
      const imageWrap = document.createElement('div');
      imageWrap.style.cssText = 'flex:1;width:100%;overflow:hidden;border-radius:12px;margin-bottom:10px;box-shadow:0 4px 10px rgba(0,0,0,.1)';
      const image = document.createElement('img');
      image.src = card.image;
      image.alt = card.title || 'Memory';
      image.referrerPolicy = 'no-referrer';
      image.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block';
      imageWrap.append(image);
      const body = document.createElement('div');
      body.className = 'body';
      body.style.cssText = 'font-size:14px;text-align:center';
      body.textContent = card.body;
      el.append(imageWrap, body);
      deckEl.appendChild(el);
    });

    gsap.fromTo(Array.from(deckEl.children), { y: -80, opacity: 0, scale: 0.92 }, { y: 0, opacity: 1, scale: 1, duration: 0.7, stagger: CONFIG.cardFlyOutStagger, ease: "back.out(1.2)" });
    enableTopCard();
  }

  function enableTopCard() {
    const children = deckEl.children;
    if (!children || children.length === 0) return;
    const top = children[children.length - 1];
    top.style.cursor = "pointer";
    top.addEventListener("click", onTopCardClick, { signal: listeners.signal });
  }

  function onTopCardClick(ev) {
    ev.stopPropagation(); 
    const el = ev.currentTarget;
    el.removeEventListener("click", onTopCardClick);

    spawnTapBurst(ev.clientX, ev.clientY);

    gsap.to(el, { rotationY: -120, x: 300, y: -60, opacity: 0, duration: 0.6, ease: "power3.in" , onComplete: () => {
      el.remove();
      if (deckEl.children.length > 0) {
        enableTopCard();
      } else {
        playFinaleScene();
      }
    }});
  }

  // --- GIF & FINALE ---
  function playFinaleScene() {
    scene3.classList.remove("active");
    scene4.classList.add("active");
    
    finalGif.src = CONFIG.finalImageSrc;
    gsap.from(".video-card", { scale: 0.8, opacity: 0, duration: 0.8, ease: "back.out(1)" });

    // --- CONTINUOUS BURST LOGIC ---
    // Start bursting emojis every 400ms immediately
    burstInterval = setInterval(() => {
        spawnEmojiBurst(12); // Spawn 12 emojis per burst
    }, 400);

    // Wait 5 seconds -> Stop bursts, Blur & Show Message
    later(() => {
        triggerFinale();
    }, 5000);
  }

  function triggerFinale() {
    // STOP the continuous burst
    if(burstInterval) clearInterval(burstInterval);

    // 1. Blur AND Brighten background
    gsap.to("#scene", { filter: "blur(20px) brightness(1.2)", duration: 3, ease: "power2.inOut" });
    gsap.to(".breath-bg", { filter: "blur(30px) brightness(1.8) saturate(1.2)", duration: 3 });

    // 2. Show Final Message
    finalText.textContent = CONFIG.finalMessage;
    gsap.to(finalOverlay, { opacity: 1, duration: 2, delay: 0.5 });
    
    // Scale up text
    gsap.fromTo(finalText, { scale: 0.8, opacity: 0 }, { scale: 1, opacity: 1, duration: 1.5, delay: 0.8, ease: "elastic.out(1, 0.5)" });
  }

  // Updated spawn function with optional count
  function spawnEmojiBurst(forceCount = null) {
    const emojis = ["💋", "❤️", "💖", "✨", "💕", "😍", "😘", "🧸"];
    // Use forced count (for continuous) or default (for big bursts)
    const count = forceCount || 60; 

    for(let i=0; i<count; i++) {
        const el = document.createElement("div");
        el.textContent = emojis[Math.floor(Math.random() * emojis.length)];
        el.className = "emoji-particle";
        document.body.appendChild(el);
        particles.add(el);

        const xStart = window.innerWidth / 2;
        const yStart = window.innerHeight / 2;
        const angle = Math.random() * Math.PI * 2;
        const velocity = 150 + Math.random() * 400; 
        const xEnd = xStart + Math.cos(angle) * velocity;
        const yEnd = yStart + Math.sin(angle) * velocity;

        gsap.set(el, { x: xStart, y: yStart, scale: 0.5, opacity: 1 });
        gsap.to(el, { 
            x: xEnd, y: yEnd, rotation: (Math.random() * 360),
            scale: 1 + Math.random() * 1.5, opacity: 0, duration: 1.5 + Math.random(), 
            ease: "power2.out", onComplete: () => { el.remove(); particles.delete(el); } 
        });
    }
  }

  // --- TAP BURST EFFECT ---
  function spawnTapBurst(x, y) {
    const emojis = ["💋", "💖", "✨", "💕", "🌸"];
    const count = 8; 

    for(let i=0; i<count; i++) {
        const el = document.createElement("div");
        el.textContent = emojis[Math.floor(Math.random() * emojis.length)];
        el.className = "emoji-particle";
        el.style.fontSize = "24px"; 
        el.style.left = "0px";
        el.style.top = "0px";
        document.body.appendChild(el);
        particles.add(el);

        const angle = Math.random() * Math.PI * 2;
        const velocity = 50 + Math.random() * 150; 
        const xEnd = x + Math.cos(angle) * velocity;
        const yEnd = y + Math.sin(angle) * velocity;

        gsap.set(el, { x: x, y: y, scale: 0.2, opacity: 1 });
        gsap.to(el, { 
            x: xEnd, y: yEnd, rotation: (Math.random() * 180),
            scale: 0.5 + Math.random(), opacity: 0, duration: 0.8 + Math.random(), 
            ease: "power2.out", onComplete: () => { el.remove(); particles.delete(el); } 
        });
    }
  }

  // --- EVENTS ---
  startBtn.addEventListener("click", startExperience, { once: true, signal: listeners.signal });

  content.addEventListener("pointerdown", (e) => {
    spawnTapBurst(e.clientX, e.clientY);
    if (!isPlaying) return;
    if (scene1.classList.contains("active")) {
        if (e.target.tagName.toLowerCase() !== "button") {
            meterTap();
        }
    }
  }, { signal: listeners.signal });

  envelope.addEventListener('click', openEnvelope, { once: true, signal: listeners.signal });
  resetBtn.addEventListener('click', restart, { signal: listeners.signal });
  setMeter(0);

  return () => {
    listeners.abort();
    timers.forEach(clearTimeout);
    clearInterval(burstInterval);
    animations.forEach(animation => animation.kill());
    particles.forEach(element => element.remove());
    if (audioEl) {
      audioEl.pause();
      audioEl.removeAttribute('src');
      audioEl.load();
    }
    // This snapshot is static template markup captured before private cards exist.
    content.innerHTML = template;
  };
}

loadRecipientGift({
  templateKey: 'warm-of-kiss', templateVersion: 2,
  hydrate: (payload, mediaUrl) => {
    const config = adaptWarmGift(payload, mediaUrl);
    let dispose;
    const restart = () => {
      dispose?.();
      dispose = initializeGift(config, restart);
    };
    restart();
    return () => dispose?.();
  },
});