import { adaptPromisesGift } from './config.js';
import { loadRecipientGift } from './gift-loader.js';

function initializeGift(CONFIG) {
  const content = document.getElementById('gift-content');
  const template = content.innerHTML;
  const listeners = new AbortController();
  const timers = new Set();
  const particles = new Set();
  const later = (callback, delay) => {
    const timer = setTimeout(() => { timers.delete(timer); if (!listeners.signal.aborted) callback(); }, delay);
    timers.add(timer);
  };
  const play = audio => { audio.play()?.catch(() => {}); };
  const catSound = new Audio('asset/cat.mp3');
  const cat = document.getElementById('tap-target');
  const cardStack = document.getElementById('card-stack');
  let taps = 0;
  let tossCounter = 0;
  let envelopeOpened = false;
  let catX = window.innerWidth / 2;
  let catY = window.innerHeight / 2;

  document.title = `Promises for ${CONFIG.name}`;
  document.getElementById('dynamic-name').textContent = CONFIG.name;
  // Last DOM child has the highest z-index. Reverse insertion keeps Promise #1
  // and photo #1 on top while the API/content arrays remain in natural order.
  [...CONFIG.promises].reverse().forEach((promise, index) => {
    const card = document.createElement('div');
    card.className = 'flip-card';
    card.style.zIndex = String(index + 1);
    const inner = document.createElement('div');
    inner.className = 'flip-card-inner';
    const front = document.createElement('div');
    front.className = 'flip-card-front';
    const heading = document.createElement('h2');
    heading.textContent = promise.heading;
    front.append(heading);
    const back = document.createElement('div');
    back.className = 'flip-card-back';
    const image = document.createElement('img');
    image.className = 'meme-img';
    image.src = promise.image;
    image.alt = promise.heading;
    image.referrerPolicy = 'no-referrer';
    const message = document.createElement('p');
    message.textContent = promise.text;
    back.append(image, message);
    inner.append(front, back);
    card.append(inner);
    card.addEventListener('click', () => tossCard(card), { signal: listeners.signal });
    cardStack.append(card);
  });

  function particle(symbol, className, x, y) {
    const element = document.createElement('div');
    element.textContent = symbol;
    element.className = className;
    if (x != null) { element.style.left = `${x - 15}px`; element.style.top = `${y - 15}px`; }
    document.body.append(element);
    particles.add(element);
    later(() => { element.remove(); particles.delete(element); }, 1000);
    return element;
  }

  function createEmoji(event) {
    if (event.target?.closest?.('#tap-target, .envelope-wrapper, .flip-card')) return;
    const emojis = ['💖', '✨', '🐾', '🫶', '💕'];
    particle(emojis[Math.floor(Math.random() * emojis.length)], 'floating-emoji', event.clientX, event.clientY);
  }

  function fillMeter() {
    if (taps >= 15) return;
    catSound.currentTime = 0;
    play(catSound);
    taps++;
    document.getElementById('progress-bar').style.width = `${(taps / 15) * 100}%`;
    if (taps === 15) {
      later(() => {
        document.getElementById('game-screen').classList.add('hidden');
        document.getElementById('final-screen').classList.remove('hidden');
      }, 300);
      return;
    }
    const angle = Math.random() * 2 * Math.PI;
    catX = Math.max(60, Math.min(window.innerWidth - 60, catX + Math.cos(angle) * 70));
    catY = Math.max(60, Math.min(window.innerHeight - 60, catY + Math.sin(angle) * 70));
    cat.style.left = `${catX}px`;
    cat.style.top = `${catY}px`;
    cat.style.transform = `translate(-50%, -50%) scale(${1 + taps * 0.05}) rotate(${Math.random() * 40 - 20}deg)`;
  }

  function openEnvelope() {
    if (envelopeOpened) return;
    envelopeOpened = true;
    const wrapper = document.getElementById('the-envelope');
    const cards = Array.from(cardStack.children);
    document.querySelector('.envelope').classList.add('open');
    const symbols = ['✨', '🌟', '💖', '🎉'];
    for (let index = 0; index < 40; index++) later(() => {
      const sprinkle = particle(symbols[Math.floor(Math.random() * symbols.length)], 'sprinkle');
      sprinkle.style.setProperty('--tx', `${(Math.random() - 0.5) * 600}px`);
      sprinkle.style.setProperty('--ty', `${(Math.random() - 0.5) * 600}px`);
    }, index * 15);
    later(() => {
      cards.forEach(card => { card.style.opacity = '1'; card.style.transform = `translateY(-120px) scale(1) rotate(${Math.random() * 4 - 2}deg)`; });
      later(() => {
        wrapper.style.opacity = '0';
        wrapper.style.pointerEvents = 'none';
        cards.forEach(card => { card.style.pointerEvents = 'auto'; card.style.transform = `translateY(0px) scale(1) rotate(${Math.random() * 4 - 2}deg)`; });
        document.getElementById('final-title').textContent = 'Promises I made ❤️';
        document.getElementById('final-subtitle').textContent = 'Tap the top card to flip it...';
      }, 900);
    }, 600);
  }

  function tossCard(card) {
    if (card.classList.contains('is-tossed')) return;
    if (!card.classList.contains('is-flipped')) { card.classList.add('is-flipped'); return; }
    card.classList.add('is-tossed');
    tossCounter++;
    card.style.zIndex = '0';
    card.style.transform = `translateX(${tossCounter % 2 ? -45 : 45}px) translateY(${180 + tossCounter * 30}px) scale(.9) rotate(${tossCounter % 2 ? -8 : 8}deg)`;
    document.body.style.overflowY = 'auto';
    document.body.style.paddingBottom = '300px';
    if (tossCounter === CONFIG.promises.length) {
      document.getElementById('final-subtitle').textContent = 'I love you. Scroll down to read them all! 👇';
      for (let index = 0; index < 30; index++) later(() => createEmoji({ clientX: Math.random() * window.innerWidth, clientY: Math.random() * window.innerHeight + 100 }), index * 50);
    }
  }

  cat.addEventListener('click', fillMeter, { signal: listeners.signal });
  document.getElementById('the-envelope').addEventListener('click', openEnvelope, { signal: listeners.signal });
  content.addEventListener('click', createEmoji, { signal: listeners.signal });

  return () => {
    listeners.abort();
    timers.forEach(clearTimeout);
    particles.forEach(element => element.remove());
    catSound.pause();
    catSound.removeAttribute('src');
    catSound.load();
    // Only static template markup is restored; no personal content is retained.
    content.innerHTML = template;
    document.body.style.overflowY = '';
    document.body.style.paddingBottom = '';
  };
}

loadRecipientGift({
  templateKey: 'promises-i-made', templateVersion: 2,
  hydrate: (payload, mediaUrl) => initializeGift(adaptPromisesGift(payload, mediaUrl)),
});
