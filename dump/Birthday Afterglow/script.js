'use strict';
const gift = GIFT_DATA;
const $ = (selector) => document.querySelector(selector);
const all = (selector) => [...document.querySelectorAll(selector)];
const stage = $('#stage');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const setText = (selector, value) => all(selector).forEach((node) => (node.textContent = value));
document.title = 'Happy Birthday, ' + gift.recipientName + '!';
setText('.name', gift.recipientName);
setText('.sender', gift.senderName);
setText('.date', gift.date);
$('.when').hidden = !gift.date;
setText('.message', gift.letter);
setText('.closing', gift.closingNote);
document.body.classList.toggle('long-name', gift.recipientName.length > 10);
const images = {
  '#bunting': decor.pennants(0) + decor.pennants(1),
  '#lights': decor.lights(0) + decor.lights(1),
  '#ribbons': decor.scraps(),
  '.peek': decor.star('mail'),
  '.charm': decor.star('pull'),
  '.cake-friend': decor.star('party', true),
  '.stamp': decor.star('note'),
  '.party-star': decor.star('spark', true),
  '.seal': decor.seal(),
  '.envelope .curl': decor.curl,
  '.sky-hint .curl': decor.curl,
  '.rays': decor.rays,
  '.flourish': decor.flourish,
  '#cake': decor.cake()
};
for (const [selector, svg] of Object.entries(images)) $(selector).innerHTML = svg;
all('nav button').forEach((node) => (node.innerHTML = decor.arrow));
$('#last').insertAdjacentHTML('beforeend', decor.arrow);
// Leave space for the message without masking a full screen of moving pixels.
$('#stars').innerHTML = Array.from({ length: 100 }, (_, i) => {
  const x = (i * 38.197 + 3) % 100,
    y = (i * i * 15.21 + 7) % 99;
  const middle = y > 15 && y < 84;
  if (middle && x > 25 && x < 75) return '';
  const wide = middle && x > 8 && x < 92;
  return `<i class="${wide ? 'wide' : ''}" style="left:${x}%;top:${y}%;animation-delay:-${i * 0.46}s"></i>`;
}).join('');
const balloons = $('#balloons');
balloons.innerHTML = [1, 2, 0, 4, 1, 3]
  .map(
    (color, i) =>
      `<button class="balloon" aria-label="Pop balloon ${i + 1}" style="--delay:-${i * 1.71}s">${decor.balloon(i, color)}</button>`
  )
  .join('');

// Music and sound effects share a single mute switch.
const sound = $('#sound');
const music = new Audio();
music.loop = true;
music.volume = 0.53;
if (gift.music) music.src = gift.music;
else sound.hidden = true;
let playing = false;
let soundChosen = false;
let context;
function setMusic(on) {
  playing = on && !!gift.music;
  sound.setAttribute('aria-pressed', String(playing));
  sound.title = playing ? 'Pause music' : 'Play music';
  sound.setAttribute('aria-label', sound.title);
  if (!playing || document.hidden) {
    music.pause();
    context?.suspend().catch(() => {});
    return;
  }
  music.play().catch((err) => {
    if (err.name !== 'AbortError') setMusic(false);
  });
  // The offline music player still works if Web Audio is unavailable.
  if (window.AudioContext) {
    try {
      context ??= new AudioContext();
      context.resume().catch(() => {});
    } catch {
      context = null;
    }
  }
}
sound.onclick = () => {
  soundChosen = true;
  setMusic(!playing);
};
document.addEventListener('visibilitychange', () => setMusic(playing));
window.addEventListener('pagehide', () => music.pause());
window.addEventListener('pageshow', () => setMusic(playing));

function chime(...notes) {
  if (!playing || !context || document.hidden) return;
  notes.forEach((freq, i) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const at = context.currentTime + i * 0.095;
    oscillator.frequency.value = freq;
    gain.gain.setValueAtTime(0.001, at);
    gain.gain.exponentialRampToValueAtTime(0.064, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.48);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(at);
    oscillator.stop(at + 0.5);
  });
}

function createBalloonPop(audioContext) {
  const { sampleRate } = audioContext;
  const duration = 0.13;
  const buffer = audioContext.createBuffer(1, Math.ceil(sampleRate * duration), sampleRate);
  const samples = buffer.getChannelData(0);
  const smoothing = 1 - Math.exp((-2 * Math.PI * 1900) / sampleRate);
  let softenedNoise = 0;
  let phase = 0;
  let peak = 0;

  // A sharp tear, the rubber snapping back, and the short rush of air.
  for (let i = 0; i < samples.length; i++) {
    const time = i / sampleRate;
    const noise = Math.random() * 2 - 1;
    softenedNoise += smoothing * (noise - softenedNoise);
    const snap = (noise - softenedNoise) * Math.exp(-time / 0.0045);
    const pitch = 155 + 285 * Math.exp(-time / 0.012);
    phase += (2 * Math.PI * pitch) / sampleRate;
    const rubber = Math.sin(phase) * Math.exp(-time / 0.012);
    const air = softenedNoise * Math.exp(-time / 0.024);
    const fade = Math.min(1, time / 0.00065, (duration - time) / 0.012);
    samples[i] = (0.58 * snap + 0.35 * rubber + 0.22 * air) * fade;
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  // Set a consistent peak so the pop sits comfortably over the soundtrack.
  const level = 0.31 / peak;
  for (let i = 0; i < samples.length; i++) samples[i] *= level;
  return buffer;
}

let balloonPop;
function playBalloonPop() {
  if (!playing || !context || document.hidden) return;
  balloonPop ??= createBalloonPop(context);
  const source = context.createBufferSource();
  source.buffer = balloonPop;
  source.playbackRate.value = 0.94 + Math.random() * 0.12;
  source.connect(context.destination);
  source.start();
}

const effects = $('#effects');
function scatter(x, y, count, firework = false) {
  if (reduced.matches) return;
  const spread = Math.min(innerWidth * 0.5, 410);
  for (let i = 0; i < count; i++) {
    const bit = document.createElement('i');
    bit.className = firework ? 'firework' : 'confetti';
    bit.style.color = firework
      ? ['#fe99b1', '#ffe692', '#bbfced', '#fff9ed'][Math.floor(x) % 4]
      : decor.palette[i % 5];
    bit.style.backgroundColor = 'currentColor';
    bit.style.left = x + 'px';
    bit.style.top = y + 'px';
    const angle = (i * 2 * Math.PI) / count;
    const r = (0.2 + Math.random() * 0.36) * spread;
    const dx = firework ? Math.cos(angle) * r : (Math.random() * 2 - 1) * spread;
    const dy = firework ? Math.sin(angle) * r : -35 - Math.random() * spread * 0.7;
    const fall = firework ? 45 : Math.random() * 250 + 210;
    effects.append(bit);
    bit.animate(
      [
        { transform: 'scale(.2)', opacity: 1 },
        { transform: `translate(${dx * 0.74}px,${dy}px) rotate(160deg)`, offset: 0.37, opacity: 1 },
        { transform: `translate(${dx}px,${dy + fall}px) rotate(${430 + i * 7}deg)`, opacity: 0 }
      ],
      { duration: (firework ? 820 : 1150) + Math.random() * 510, easing: 'cubic-bezier(.15,.55,.62,1)' }
    ).onfinish = () => bit.remove();
  }
}
function burst(element, count = 28) {
  const r = element.getBoundingClientRect();
  scatter(r.left + r.width / 2, r.top + r.height / 2, count);
}
balloons.addEventListener('click', (e) => {
  const balloon = e.target.closest('.balloon');
  if (!balloon || balloon.classList.contains('popped')) return;
  if (!soundChosen && !playing) setMusic(true);
  playBalloonPop();
  burst(balloon, 17);
  balloon.classList.add('popped');
  setTimeout(() => {
    balloon.classList.remove('popped');
    if (!reduced.matches && !balloons.inert)
      balloon.animate(
        [
          { translate: '0 64vh', opacity: 0 },
          { translate: '0 0', opacity: 1 }
        ],
        { duration: 1100, easing: 'cubic-bezier(.18,.82,.31,1.12)' }
      );
  }, 3100);
});

// A new scene cancels pending reveals, including if Back is used mid-gesture.
const order = ['mail', 'dark', 'party', 'wish', 'memories', 'letter', 'final'];
const back = $('#back');
const openGift = $('#open');
openGift.setAttribute('aria-label', 'Open your birthday surprise from ' + gift.senderName);
const pull = $('#pull');
const cake = $('#cake');
const candleGroup = $('#candles');
const nextWish = $('#wishAgain');
let scene = 'mail',
  busy = false,
  cut = false;
const out = new Set();
const timers = new Set();
function after(ms, fn) {
  const id = setTimeout(
    () => {
      timers.delete(id);
      fn();
    },
    reduced.matches ? 0 : ms
  );
  timers.add(id);
}
function show(name, initial = false) {
  timers.forEach(clearTimeout);
  timers.clear();
  busy = false;
  const previous = scene;
  scene = name;
  const section = name === 'wish' ? 'party' : name;
  const active = $('#' + section);
  for (const child of stage.children) child.hidden = child !== active;
  document.body.dataset.scene = scene;
  document.body.classList.toggle('lit', !['mail', 'dark'].includes(scene));
  document.body.classList.remove('lit-up', 'granted');
  document.querySelector('meta[name=theme-color]').content =
    {
      dark: '#181431',
      wish: '#2f1645',
      memories: '#eee3ff',
      letter: '#ffe3e4',
      final: '#28193f'
    }[scene] || '#ffeadf';
  back.hidden = scene === 'mail';
  openGift.classList.remove('opening');
  pull.style.removeProperty('--offset');
  pull.classList.remove('tugging');
  effects.replaceChildren();
  $('#memories').classList.remove('delivering');
  balloons.inert = ['dark', 'wish', 'memories', 'letter'].includes(scene);
  if (scene === 'mail' && !initial) {
    // Keep an explicit mute on replay.
    soundChosen = soundChosen && !playing;
    setMusic(false);
    music.currentTime = 0;
  }
  if (section === 'party') updateCake();
  if (scene === 'party' && previous === 'dark') {
    after(180, () => {
      scatter(innerWidth * 0.21, innerHeight * 0.44, 40);
      scatter(innerWidth * 0.79, innerHeight * 0.44, 40);
      chime(523, 659, 784, 1047);
    });
  }
  if (scene === 'memories') displayPhotos();
  if (scene === 'final') {
    $('#spark').classList.remove('discovered');
    chime(659, 784, 988, 1318);
    after(190, () => scatter(innerWidth * 0.18, innerHeight * 0.28, 30, true));
    after(525, () => scatter(innerWidth * 0.79, innerHeight * 0.18, 30, true));
    after(1020, () => scatter(innerWidth * 0.84, innerHeight * 0.56, 30, true));
  }
  window.scrollTo(0, 0);
  if (!initial) {
    stage.focus({ preventScroll: true });
    const heading = active.querySelector('h1,:not([hidden]) > h2');
    $('#status').textContent = heading?.innerText || '';
    if (!reduced.matches && section !== 'party' && scene !== 'mail')
      active.animate(
        [
          { opacity: 0, transform: 'translateY(18px)' },
          { opacity: 1, transform: 'none' }
        ],
        { duration: 550, easing: 'ease-out' }
      );
  }
}
back.onclick = () => {
  if (scene !== 'mail') show(order[order.indexOf(scene) - 1]);
};
openGift.onclick = () => {
  if (busy) return;
  busy = true;
  if (!soundChosen) setMusic(true);
  chime(523, 659, 784);
  openGift.classList.add('opening');
  after(580, () => burst($('.packet'), 36));
  after(1900, () => show('dark'));
};

// Pointer capture keeps a swipe working even outside the object. A drag should
// never also trigger the tap action when the finger is lifted.
function draggable(zone, { start, move, end }) {
  let origin,
    moved = false;
  zone.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0 || busy) return;
    moved = false;
    origin = e;
    (e.target.closest('button') || zone).setPointerCapture(e.pointerId);
    start?.(e);
  });
  zone.addEventListener('pointermove', (e) => {
    if (!origin || origin.pointerId !== e.pointerId || busy) return;
    const x = e.clientX - origin.clientX,
      y = e.clientY - origin.clientY;
    if (Math.hypot(x, y) > 7) moved = true;
    if (moved) move(x, y, e, origin);
  });
  function finish(e) {
    if (!origin || origin.pointerId !== e.pointerId) return;
    const first = origin;
    origin = null;
    end?.(e.clientX - first.clientX, e.clientY - first.clientY, e.type === 'pointercancel', moved);
  }
  zone.addEventListener('pointerup', finish);
  zone.addEventListener('pointercancel', finish);
  zone.addEventListener(
    'click',
    (e) => {
      if (moved && e.detail !== 0) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      moved = false;
    },
    true
  );
}

function turnOn() {
  if (busy || scene !== 'dark') return;
  busy = true;
  chime(392, 523, 659, 784);
  pull.style.setProperty('--offset', '36px');
  document.body.classList.add('lit', 'lit-up');
  after(130, () => pull.style.removeProperty('--offset'));
  after(820, () => show('party'));
}
pull.onclick = turnOn;
draggable(pull, {
  start: () => pull.classList.add('tugging'),
  move: (_, dy) => pull.style.setProperty('--offset', Math.min(92, Math.max(0, dy)) + 'px'),
  end: (_, dy, cancel) => {
    pull.classList.remove('tugging');
    pull.style.removeProperty('--offset');
    if (!cancel && dy > 28) turnOn();
  }
});

const fire = all('#cake .fire');
decor.candleX.forEach((x, i) => {
  const btn = document.createElement('button');
  btn.setAttribute('aria-label', `Blow out candle ${i + 1}`);
  btn.style.left = ((x + (i < 2 ? -1 : 1) * decor.shift) / 460) * 100 + '%';
  btn.style.top = i === 0 || i === 3 ? '12%' : '7%';
  btn.onclick = () => blow(i);
  candleGroup.append(btn);
});

function updateCake() {
  const wishing = scene === 'wish';
  const done = out.size === fire.length;
  $('.greeting').hidden = wishing;
  $('.wishing').hidden = !wishing;
  $('.wishing h2').textContent = done ? 'Wish sent!' : 'Make a wish';
  $('.wishing p').textContent = done ? 'I hope it comes true.' : 'Keep it a secret.';
  cake.disabled = cut;
  cake.classList.toggle('cut', cut);
  cake.setAttribute('aria-label', cut ? 'Cake cut' : 'Swipe down or tap to cut the cake');
  candleGroup.hidden = !wishing || done;
  fire.forEach((flame, i) => {
    flame.parentElement.classList.toggle('out', out.has(i));
    candleGroup.children[i].disabled = out.has(i);
  });
  const hint = $('#cakeHint');
  hint.hidden = wishing ? done : cut;
  hint.textContent = wishing ? 'Tap the flames or swipe across' : 'Swipe down or tap to cut the cake';
  nextWish.hidden = (wishing ? !done : !cut) || busy;
  nextWish.textContent = wishing ? 'Our memories' : 'Make a wish';
}
function slice() {
  if (busy || cut || scene !== 'party') return;
  busy = true;
  cut = true;
  updateCake();
  burst(cake);
  chime(659, 784, 988);
  after(1150, () => show('wish'));
}
cake.onclick = slice;
draggable(cake, {
  move: (_, dy) =>
    cake.style.setProperty('--slice', Math.min(1, Math.max(0, dy / (cake.clientHeight * 0.52)))),
  end: (_, dy, cancel) => {
    cake.style.removeProperty('--slice');
    if (!cancel && dy > cake.clientHeight * 0.25) slice();
  }
});
nextWish.onclick = () => show(scene === 'party' ? 'wish' : 'memories');

function blow(i) {
  if (scene !== 'wish' || busy || out.has(i)) return;
  out.add(i);
  chime([523, 659, 784, 1047][i]);
  const done = out.size === fire.length;
  busy = done;
  updateCake();
  $('#status').textContent = done ? 'Wish sent!' : `${fire.length - out.size} candles left`;
  if (!done) {
    if (candleGroup.matches(':focus-within') || document.activeElement === document.body) {
      candleGroup.querySelector(':enabled')?.focus({ preventScroll: true });
    }
    return;
  }
  document.body.classList.add('granted');
  const box = $('.cake-friend').getBoundingClientRect();
  scatter(box.left + box.width / 2, box.top, 28, true);
  after(1750, () => show('memories'));
}
let lastX;
draggable(candleGroup, {
  start: (e) => {
    lastX = e.clientX;
  },
  move: (dx, dy, e) => {
    if (Math.abs(dx) < Math.abs(dy)) return;
    const r = candleGroup.getBoundingClientRect();
    for (const [i, btn] of [...candleGroup.children].entries()) {
      const x = r.left + btn.offsetLeft;
      if (
        x >= Math.min(lastX, e.clientX) - r.width * 0.065 &&
        x <= Math.max(lastX, e.clientX) + r.width * 0.065
      )
        blow(i);
    }
    lastX = e.clientX;
  }
});

// Prints sit in a fan. Keep the original, uncropped shot available in the viewer.
const photos = $('#photos');
const viewer = $('#viewer');
const count = gift.memories.length;
let selected = 0;
const wrap = (i) => (i + count) % count;
const prints = gift.memories.map(({ photo, caption }, index) => {
  const print = document.createElement('button');
  print.className = 'print';
  const image = document.createElement('img');
  image.draggable = false;
  image.alt = '';
  image.src = photo;
  const note = document.createElement('span');
  note.textContent = caption;
  if (caption.length > 24) note.className = 'long-caption';
  print.append(image, note);
  print.onclick = () => {
    if (selected === index) {
      viewPhoto(index);
      viewer.showModal();
    } else displayPhotos(index);
  };
  photos.append(print);
  return print;
});
$('#browse').hidden = count < 2;
$('#viewer nav').hidden = count < 2;
function displayPhotos(index = selected) {
  const onPrint = photos.contains(document.activeElement) && !viewer.open;
  selected = wrap(index);
  prints.forEach((print, i) => {
    const position =
      i === selected
        ? 'front'
        : i === wrap(selected + 1)
          ? 'right'
          : i === wrap(selected - 1)
            ? 'left'
            : 'back';
    print.dataset.position = position;
    print.inert = position === 'back';
    print.tabIndex = position === 'front' ? 0 : -1;
    print.setAttribute(
      'aria-label',
      (position === 'front' ? 'Enlarge photo. ' : 'Show photo. ') + gift.memories[i].caption
    );
  });
  if (onPrint) prints[selected].focus({ preventScroll: true });
  $('#position').textContent = `${selected + 1} / ${count}`;
}
function viewPhoto(index) {
  displayPhotos(index);
  const { photo, caption } = gift.memories[selected];
  $('#large').src = photo;
  $('#large').alt = caption;
  $('#caption').textContent = caption;
  $('#number').textContent = $('#position').textContent;
}
$('#older').onclick = () => displayPhotos(selected - 1);
$('#newer').onclick = () => displayPhotos(selected + 1);
$('#prev').onclick = () => viewPhoto(selected - 1);
$('#next').onclick = () => viewPhoto(selected + 1);
$('#close').onclick = () => viewer.close();
viewer.onclick = (e) => {
  if (e.target === viewer) viewer.close();
};
viewer.onclose = () => prints[selected].focus({ preventScroll: true });
document.addEventListener('keydown', (e) => {
  if (scene !== 'memories' || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  e.preventDefault();
  const change = viewer.open ? viewPhoto : displayPhotos;
  change(selected + (e.key === 'ArrowRight' ? 1 : -1));
});
for (const zone of [photos, viewer]) {
  draggable(zone, {
    move: (dx, dy) => {
      if (zone === photos && count > 1 && Math.abs(dx) > Math.abs(dy)) {
        const distance = Math.max(-150, Math.min(150, dx));
        zone.classList.add('dragging');
        zone.style.setProperty('--drag', distance + 'px');
        zone.style.setProperty('--roll', distance * 0.065 + 'deg');
      }
    },
    end: (dx, dy, cancel) => {
      zone.classList.remove('dragging');
      zone.style.removeProperty('--drag');
      zone.style.removeProperty('--roll');
      if (cancel || Math.abs(dx) < 34 || Math.abs(dy) >= Math.abs(dx)) return;
      const change = viewer.open ? viewPhoto : displayPhotos;
      change(selected + (dx < 0 ? 1 : -1));
    }
  });
}
$('#read').onclick = () => {
  if (busy) return;
  busy = true;
  chime(659, 784);
  $('#memories').classList.add('delivering');
  after(480, () => show('letter'));
};
$('#last').onclick = () => show('final');
$('#replay').onclick = () => {
  out.clear();
  cut = false;
  selected = 0;
  all('.popped').forEach((node) => node.classList.remove('popped'));
  show('mail');
};
document.addEventListener('click', (e) => {
  if (scene !== 'final' || e.target.closest('#replay,header,#last,#balloons')) return;
  $('#spark').classList.add('discovered');
  if (reduced.matches) {
    $('.party-star').classList.toggle('wink');
    return;
  }
  scatter(e.detail ? e.clientX : innerWidth / 2, e.detail ? e.clientY : innerHeight / 4, 35, true);
  chime(784, 1047);
});
show('mail', true);
