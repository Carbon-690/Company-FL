'use strict';
const gift = GIFT_DATA;
const $ = (selector) => document.querySelector(selector);
const all = (selector) => [...document.querySelectorAll(selector)];
const stage = $('#stage');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const setText = (selector, value) => all(selector).forEach((node) => (node.textContent = value));
const audio = eveningAudio($('#sound'), gift.music);
const effects = eveningEffects(reduced, audio);
const balloons = $('#balloons');
const openGift = $('#open');
const pull = $('#pull');
const cake = $('#cake');
const candleGroup = $('#candles');
const advance = $('#advance');
const back = $('#back');
const statusText = $('#status');

document.title += ' · Happy Birthday, ' + gift.recipientName + '!';
$('.mail-art').innerHTML = invitation.render();
$('.charm').innerHTML = decor.charm;
cake.innerHTML = patisserie.render();
$('#dust').innerHTML = decor.stars(57);
$('#lights').innerHTML = decor.lights(0) + decor.lights(1);
balloons.innerHTML = Array.from(
  { length: 4 },
  (_, i) =>
    `<button class="balloon" aria-label="Pop balloon ${i + 1}" style="--delay:-${i * 1.71}s">${decor.balloon(i)}</button>`
).join('');
all('nav button').forEach((node) => (node.innerHTML = decor.arrow));
all('.action').forEach((node) => node.insertAdjacentHTML('beforeend', decor.arrow));
function birthdayGreeting(age) {
  const ordinal = { one:'st', two:'nd', few:'rd', other:'th' };
  const suffix = age && ordinal[new Intl.PluralRules('en', { type:'ordinal' }).select(Number(age))];
  const greeting = age ? 'Happy ' + age + suffix + ' birthday,' : 'Happy birthday,';
  $('.greeting').firstChild.textContent = greeting;
  setText('#final h2 > span', greeting);
}
birthdayGreeting(gift.age);
setText('.name', gift.recipientName);
setText('.sender', gift.senderName);
setText('.date', gift.date);
setText('.message', gift.letter);
setText('.closing', gift.closingNote);
document.body.classList.toggle('long-name', gift.recipientName.length > 10);
openGift.setAttribute('aria-label', 'Open your birthday surprise from ' + gift.senderName);

const order = ['mail', 'dark', 'party', 'wish', 'cut', 'memories', 'letter', 'final'];
const timers = new Set();
let scene = 'mail',
  busy = false,
  cut = false;
const out = new Set();
function after(delay, fn) {
  const timer = setTimeout(
    () => {
      timers.delete(timer);
      fn();
    },
    reduced.matches ? 0 : delay
  );
  timers.add(timer);
}
function show(name, initial = false) {
  timers.forEach(clearTimeout);
  timers.clear();
  busy = false;
  const previous = scene;
  scene = name;
  const atTable = ['party', 'wish', 'cut'].includes(name);
  const active = atTable ? $('#party') : $('#' + name);
  for (const section of stage.children) section.hidden = section !== active;
  const dark = atTable || name === 'dark' || name === 'final';
  document.body.dataset.scene = name;
  document.body.classList.toggle('night', dark);
  document.body.classList.toggle('lit', atTable);
  document.body.classList.remove('lit-up', 'granted');
  document.querySelector('meta[name=theme-color]').content = dark ? '#140e13' : '#f5e7d5';
  effects.reset(name === 'final');
  back.hidden = scene === 'mail';
  openGift.classList.remove('opening');
  pull.style.removeProperty('--offset');
  pull.classList.remove('tugging');
  cake.style.removeProperty('--slice');
  $('#memories').classList.remove('delivering');
  balloons.inert = !(scene === 'party' || scene === 'cut');
  all('.popped').forEach((node) => node.classList.remove('popped'));
  if (name === 'mail' && !initial) audio.reset();
  if (name === 'dark' || name === 'memories') audio.endBirthday();
  if (name === 'dark' && previous === 'mail' && !reduced.matches) {
    pull.animate([{ translate: '0 -90%' }, { translate: '0 3%', offset: 0.8 }, { translate: '0 0' }], {
      duration: 950,
      easing: 'cubic-bezier(.35,0,.18,1)',
    });
  }
  if (atTable) updateCake();
  $('#party').classList.toggle('revealed', scene === 'party' && previous === 'dark');
  if (scene === 'party' && previous === 'dark') {
    if (out.size < wicks.length) audio.play('birthday');
    after(80, () => {
      effects.scatter(innerWidth * 0.13, innerHeight * 0.48, 54);
      effects.scatter(innerWidth * 0.87, innerHeight * 0.48, 54);
    });
  }
  if (scene === 'memories') displayPhotos();
  if (scene === 'final') {
    const spark = $('#spark');
    spark.classList.remove('discovered');
    after(4350, () => {
      if (reduced.matches || spark.classList.contains('discovered')) return;
      effects.launch(innerWidth * 0.83, innerHeight * 0.2, { soft: true });
    });
  }
  window.scrollTo(0, 0);
  if (!initial) {
    stage.focus({ preventScroll: true });
    statusText.textContent = active.querySelector('h1,h2:not([hidden])')?.innerText || '';
  }
}
back.onclick = () => {
  audio.cancel();
  if (scene !== 'mail') show(order[order.indexOf(scene) - 1]);
};

openGift.onclick = $('#openMail').onclick = () => {
  if (busy) return;
  busy = true;
  audio.start();
  openGift.classList.add('opening');
  after(160, () => audio.play('seal'));
  if (!reduced.matches) {
    after(680, () => audio.play('paper'));
    after(1280, () => audio.play('photo'));
  }
  after(2670, () => show('dark'));
};
function turnOn() {
  if (busy || scene !== 'dark') return;
  busy = true;
  audio.play('switch');
  pull.style.setProperty('--offset', '34px');
  document.body.classList.add('lit', 'lit-up');
  after(140, () => pull.style.removeProperty('--offset'));
  after(850, () => show('party'));
}
pull.onclick = turnOn;
draggable(pull, {
  start: () => pull.classList.add('tugging'),
  move: (_, dy) => pull.style.setProperty('--offset', Math.min(90, Math.max(0, dy)) + 'px'),
  end: (_, dy, cancel) => {
    pull.classList.remove('tugging');
    pull.style.removeProperty('--offset');
    if (!cancel && dy > 28) turnOn();
  },
});

balloons.addEventListener('click', (e) => {
  const item = e.target.closest('.balloon');
  if (!item || item.classList.contains('popped')) return;
  const r = item.getBoundingClientRect();
  audio.play('pop');
  effects.scatter(r.left + r.width / 2, r.top + r.height * 0.46);
  item.classList.add('popped');
  after(3900, () => {
    item.classList.remove('popped');
    if (!reduced.matches && !balloons.inert)
      item.animate(
        [
          { transform: 'translateY(60vh)', opacity: 0 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 1600, easing: 'cubic-bezier(.14,.76,.3,1)' }
      );
  });
});

// Hit targets sit above the SVG. Compute positions from the exact wick locations.
const wicks = all('#cake .candle');
patisserie.candles.forEach(([x, y], i) => {
  const button = document.createElement('button');
  button.setAttribute('aria-label', 'Blow out candle ' + (i + 1));
  button.style.left = (x - 14) / 0.72 + '%';
  button.style.top = (y - 1.8) / 0.272 + '%';
  button.onclick = () => blow(i);
  candleGroup.append(button);
});
function updateCake() {
  const wishing = scene === 'wish';
  const slicing = scene === 'cut';
  const done = out.size === wicks.length;
  $('.greeting').hidden = scene !== 'party';
  $('.when').hidden = !gift.date || scene !== 'party';
  $('.wishing').hidden = !wishing;
  $('.cutting').hidden = !slicing;
  cake.disabled = wishing || (slicing && cut);
  cake.classList.toggle('cut', slicing && cut);
  cake.setAttribute(
    'aria-label',
    slicing ? (cut ? 'Cake cut' : 'Swipe down or tap to cut the cake') : 'Make a wish'
  );
  candleGroup.hidden = !wishing || done;
  wicks.forEach((wick, i) => {
    wick.classList.toggle('out', out.has(i));
    candleGroup.children[i].disabled = out.has(i);
  });
  const hint = $('#cakeHint');
  hint.hidden = !((wishing && !done) || (slicing && !cut));
  hint.textContent = wishing ? 'Tap or swipe across the flames' : 'Swipe down to cut the cake';
  advance.hidden = !hint.hidden || busy;
  advance.innerHTML = (slicing ? 'Our memories' : wishing ? 'Cut the cake' : 'Make a wish') + decor.arrow;
}
advance.onclick = () => {
  if (busy) return;
  if (scene === 'party') show('wish');
  else if (scene === 'wish') show('cut');
  else if (scene === 'cut') {
    audio.play('paper');
    show('memories');
  }
};
let lastBreath = -1000;
function blow(i) {
  if (scene !== 'wish' || busy || out.has(i)) return;
  out.add(i);
  const now = performance.now();
  if (now - lastBreath > 300) {
    audio.play('breath');
    lastBreath = now;
  }
  audio.play('wick');
  const done = out.size === wicks.length;
  busy = done;
  const focusNext = candleGroup.matches(':focus-within');
  updateCake();
  statusText.textContent = done ? 'Candles out.' : wicks.length - out.size + ' candles left';
  if (!done) {
    if (focusNext) candleGroup.querySelector(':enabled')?.focus({ preventScroll: true });
    return;
  }
  document.body.classList.add('granted');
  audio.play('celebrate');
  after(1840, () => show('cut'));
}
let lastX;
draggable(candleGroup, {
  start: (e) => (lastX = e.clientX),
  move: (dx, dy, e) => {
    if (Math.abs(dx) < Math.abs(dy)) return;
    const r = cake.getBoundingClientRect();
    patisserie.candles.forEach(([percent], i) => {
      const x = r.left + (percent * r.width) / 100;
      if (
        x >= Math.min(lastX, e.clientX) - r.width * 0.06 &&
        x <= Math.max(lastX, e.clientX) + r.width * 0.06
      )
        blow(i);
    });
    lastX = e.clientX;
  },
});
function slice() {
  if (busy || cut || scene !== 'cut') return;
  busy = cut = true;
  audio.play('slice');
  updateCake();
  after(1400, () => {
    busy = false;
    updateCake();
    statusText.textContent = 'The first slice is yours. Our memories are next.';
  });
}
cake.onclick = () => {
  if (scene === 'party') show('wish');
  else slice();
};
draggable(cake, {
  move: (_, dy) => {
    if (scene === 'cut' && !cut)
      cake.style.setProperty('--slice', Math.min(1, Math.max(0, dy / (cake.clientHeight * 0.49))));
  },
  end: (_, dy, cancel) => {
    if (!cancel && dy > cake.clientHeight * 0.22) slice();
    cake.style.removeProperty('--slice');
  },
});

// Pointer capture keeps a swipe working even outside the object. A drag should
// never also trigger the tap action when the finger is lifted.
function draggable(zone, { start, move, end, tap }) {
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
    if (tap && !moved && first.pointerType === 'touch' && e.type === 'pointerup') {
      tap(first.target);
      return;
    }
    end?.(e.clientX - first.clientX, e.clientY - first.clientY, e.type === 'pointercancel', moved);
  }
  // On mobile a fast second touch after a swipe can lose its synthetic click.
  // Handle a print tap on release and suppress only its duplicate compatibility click.
  if (tap)
    zone.addEventListener(
      'touchend',
      (e) => {
        if (!moved && e.cancelable && e.target.closest('.print')) e.preventDefault();
      },
      { passive: false }
    );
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
// Prints sit in a fan. Keep the original, uncropped shot available in the viewer.
const photos = $('#photos');
const viewer = $('#viewer');
const memories = gift.memories.slice(0, MAX_MEMORIES);
const count = memories.length;
let selected = 0;
const wrap = (i) => (i + count) % count;
const memoryLabel = (index) => memories[index].caption || `Memory ${index + 1} of ${count}`;
const prints = memories.map(({ photo, caption }, index) => {
  const print = document.createElement('button');
  print.className = 'print';
  const image = document.createElement('img');
  image.draggable = false;
  image.alt = '';
  image.src = photo;
  const note = document.createElement('span');
  note.className = 'print-caption';
  note.textContent = caption;
  if (caption.length > 24) note.classList.add('long-caption');
  print.append(image, note);
  print.insertAdjacentHTML('beforeend', `
    <svg class="print-expand" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 5H5v4m10-4h4v4M5 15v4h4m10-4v4h-4"/>
    </svg>
  `);
  print.onclick = () => {
    if (busy || viewer.open) return;
    if (selected === index) {
      viewPhoto(index);
      viewer.showModal();
    } else displayPhotos(index);
  };
  photos.append(print);
  return print;
});
if (count > 1) photos.setAttribute('aria-describedby', 'photo-instructions');
else $('#photo-instructions').hidden = true;
$('#viewer nav').hidden = count < 2;
function displayPhotos(index = selected) {
  if (!count) return;
  const onPrint = photos.contains(document.activeElement) && !viewer.open;
  const next = wrap(index);
  if (selected !== next) {
    audio.play('photo');
    if (!viewer.open) $('#photo-status').textContent = `Photo ${next + 1} of ${count}`;
  }
  selected = next;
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
      (position === 'front' ? 'Enlarge photo. ' : 'Show photo. ') + memoryLabel(i)
    );
  });
  if (onPrint) prints[selected].focus({ preventScroll: true });
}
function viewPhoto(index) {
  displayPhotos(index);
  const { photo, caption } = memories[selected];
  $('#large').src = photo;
  $('#large').alt = memoryLabel(selected);
  $('#caption').textContent = caption;
  $('#number').textContent = `${selected + 1} / ${count}`;
}
$('#prev').onclick = () => viewPhoto(selected - 1);
$('#next').onclick = () => viewPhoto(selected + 1);
$('#close').onclick = () => viewer.close();
viewer.onclick = (e) => {
  if (e.target === viewer) viewer.close();
};
viewer.onclose = () => prints[selected].focus({ preventScroll: true });
document.addEventListener('keydown', (e) => {
  if (count < 2 || scene !== 'memories' || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  e.preventDefault();
  const change = viewer.open ? viewPhoto : displayPhotos;
  change(selected + (e.key === 'ArrowRight' ? 1 : -1));
});
for (const zone of [photos, viewer]) {
  draggable(zone, {
    tap: zone === photos ? (target) => target.closest('.print')?.click() : undefined,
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
      if (count < 2 || cancel || Math.abs(dx) < 34 || Math.abs(dy) >= Math.abs(dx)) return;
      const change = viewer.open ? viewPhoto : displayPhotos;
      change(selected + (dx < 0 ? 1 : -1));
    },
  });
}

$('#read').onclick = () => {
  if (busy) return;
  busy = true;
  audio.play('paper');
  $('#memories').classList.add('delivering');
  after(500, () => {
    show('letter');
    audio.play('paper');
  });
};
$('#last').onclick = () => show('final');
$('#final').addEventListener('click', (e) => {
  if (scene !== 'final' || e.target.closest('#replay')) return;
  $('#spark').classList.add('discovered');
  effects.launch(
    e.detail ? e.clientX : innerWidth / 2,
    e.detail && e.clientY < innerHeight * 0.72 ? e.clientY : innerHeight * 0.22
  );
});
$('#replay').onclick = () => {
  out.clear();
  cut = false;
  selected = 0;
  show('mail');
};
show('mail', true);
