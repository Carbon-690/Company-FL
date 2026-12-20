'use strict';

const ease = 'cubic-bezier(.2,.72,.24,1)';
function animate(node, frames, duration, options = {}) {
  if (reduced.matches || !node) return Promise.resolve();
  return node.animate(frames, { duration, easing: ease, ...options }).finished.catch(() => {});
}
const center = (node) => {
  const r = node.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
};
async function flight(from, target, markup, size = 45, duration = 600) {
  if (reduced.matches) return;
  const dx = target.x - from.x,
    dy = target.y - from.y;
  const piece = document.createElement('div');
  piece.className = 'flying';
  piece.style.cssText = `left:${from.x - size / 2}px;top:${from.y - size / 2}px;width:${size}px`;
  piece.innerHTML = markup;
  $('#effects').append(piece);
  await animate(
    piece,
    [
      { transform: 'scale(1)' },
      {
        transform: `translate(${dx * 0.48}px,${dy * 0.5 - 70}px) scale(1.18) rotate(-16deg)`,
        offset: 0.48
      },
      { transform: `translate(${dx}px,${dy}px) scale(.46) rotate(14deg)` }
    ],
    duration,
    { easing: 'cubic-bezier(.35,.02,.35,1)' }
  );
  piece.remove();
}
function burst(at, count = 26, stars = false) {
  if (reduced.matches) return;
  if (compactEffects.matches) count = Math.min(count, 18);
  const pieces = document.createDocumentFragment();
  const colours = stars
    ? ['#ffda72', '#fff3be', '#f8b9cf']
    : ['#e84c45', '#ffbf31', '#f198a8', '#639bb8', '#ef8c39', '#91bda2'];
  for (let i = 0; i < count; i++) {
    const piece = document.createElement('i');
    const angle = Math.random() * Math.PI * 2;
    const radius =
      (0.25 + Math.random() * 0.75) * Math.min(240, innerWidth * 0.48) * (count < 15 ? 0.45 : 1);
    const dx = Math.cos(angle) * radius,
      dy = Math.sin(angle) * radius;
    piece.className = stars ? 'glint' : 'confetti';
    piece.style.cssText = `left:${at.x}px;top:${at.y}px;background:${colours[i % colours.length]}`;
    pieces.append(piece);
    animate(
      piece,
      [
        { opacity: 0, transform: 'scale(.2)' },
        { opacity: 1, offset: 0.12 },
        {
          transform: `translate(${dx * 0.8}px,${dy * 0.7 - (stars ? 0 : 80)}px) rotate(176deg) rotateX(135deg)`,
          offset: 0.43
        },
        {
          opacity: 0,
          transform: `translate(${dx}px,${dy + (stars ? 24 : 170)}px) rotate(483deg) rotateX(340deg) scale(.5)`
        }
      ],
      780 + Math.random() * 800,
      { easing: 'ease-out' }
    ).then(() => piece.remove());
  }
  $('#effects').append(pieces);
}
function smoothStep(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}
// Each wisp follows the same curve. Sample it once, then vary only its
// drift and lift while the smoke curls into the heart.
const wispCurve = Array.from({ length: 41 }, (_, i) => {
  const t = i / 40;
  const arc = Math.max(0, (t - 0.31) / 0.69);
  const angle = Math.PI * (1 - arc);
  return {
    t,
    width: (3 + 12 * t) * Math.sin(t * Math.PI * 0.74),
    stem: Math.min(1, t / 0.31),
    x: 16 * Math.sin(angle) ** 3,
    y: 13 * Math.cos(angle) - 5 * Math.cos(2 * angle) - 2 * Math.cos(3 * angle) - Math.cos(4 * angle)
  };
});
function drawSmoke(canvas, now) {
  const ctx = canvas.getContext('2d');
  const still = reduced.matches || (story.wished && story.wishStarted === null);
  const time = still ? 0 : now / 1000;
  const age = !story.wished ? 0 : still ? 2.5 : Math.max(0, now - story.wishStarted) / 1000;
  const gather = smoothStep(age / 1.25);
  const glow = smoothStep((age - 0.7) / 0.68);
  const release = smoothStep((age - 1.15) / 0.86);
  const lift = 9 * smoothStep((age - 1.25) / 1.25);
  ctx.setTransform(canvas.width / 300, 0, 0, canvas.height / 225, 0, 0);
  ctx.clearRect(0, 0, 300, 225);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  function halo(x, y, radius, color) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, color);
    light.addColorStop(1, '#ffb57900');
    ctx.fillStyle = light;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  if (glow) halo(150, 98 - lift, 89, `rgba(255,146,127,${0.35 * glow})`);
  const lastOut = story.out.size === 3 ? Math.max(...story.out.values()) : null;
  const room = lastOut === null ? 0 : still ? 1 : smoothStep((now - lastOut) / 950);
  for (const [id, outAt] of story.out) {
    const side = id - 1;
    // The 300 × 225 drawing area sits above the cake, aligned with the
    // three candle centres at 27.5%, 50% and 72.5% of its width.
    const wickX = 150 + side * 67.5;
    const wickY = side ? 190 : 175;
    const growth = still ? 1 : smoothStep((now - outAt) / 780);
    const height = (54 + 65 * room) * growth;
    halo(wickX, wickY, 9, '#ffb57961');
    if (!side && release === 1) continue;
    const mist = ctx.createLinearGradient(0, wickY, 0, wickY - Math.max(1, height));
    mist.addColorStop(0, '#ffedcc35');
    mist.addColorStop(0.31, '#fef5e921');
    mist.addColorStop(1, '#fef5e900');
    const edge = ctx.createLinearGradient(0, wickY, 0, 130 - lift);
    edge.addColorStop(0, '#ffcea800');
    edge.addColorStop(0.65, `rgba(255,206,168,${0.3 * (1 - release)})`);
    edge.addColorStop(1, '#fff4da');

    // Offset a handful of translucent strands along a common rolling current.
    // The upper end gathers last, so the curls trace the lobes from below.
    for (let strand = -2; strand <= 2; strand++) {
      const drift = strand / 2;
      ctx.beginPath();
      for (const point of wispCurve) {
        const { t, width } = point;
        const phase = t * 10 - time * 2.2 + id * 3.7;
        const curl = Math.sin(phase + drift * 0.7) + 0.52 * Math.sin(phase * 1.65 + time);
        let x = wickX + width * (curl + drift * 0.87) * growth;
        let y = wickY - t * height + t * growth * 6 * Math.cos(phase + drift);
        if (age > 0) {
          const delay = side ? t * 0.52 : t * 0.16;
          const blend = smoothStep((age - delay) / 0.88);
          const stem = side ? point.stem : t;
          const radius = 3.2 + drift * 0.36 + 0.16 * Math.sin(phase + drift);
          const heartX = 150 + side * radius * point.x;
          const heartY = 96 - lift - radius * (side ? point.y : wispCurve[0].y);
          const bend = Math.sin(stem * Math.PI) * (drift * 6 + curl * 5);
          const goalX = wickX + (heartX - wickX) * smoothStep(stem) + bend;
          const goalY = wickY + (heartY - wickY) * stem;
          x += (goalX - x) * blend;
          y += (goalY - y) * blend;
        }
        ctx.lineTo(x, y);
      }
      // Taper into the night sky, then let the edges of the heart catch light.
      if (release < 1) {
        ctx.strokeStyle = mist;
        ctx.globalAlpha = (1 - release) * (1 - gather * 0.47) * growth;
        ctx.lineWidth = 4.2 + Math.abs(strand) * 0.7;
        ctx.stroke();
      }
      if (!side || !age) continue;
      ctx.strokeStyle = edge;
      if (strand === 0) {
        ctx.globalAlpha = gather * 0.42;
        ctx.lineWidth = 10;
        ctx.stroke();
      }
      ctx.globalAlpha = gather * (0.56 - Math.abs(strand) * 0.23);
      ctx.lineWidth = 3.6 + Math.abs(strand);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  if (!glow) return;
  // Small motes appear along the warm edges as the heart lifts free.
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4;
    const distance = 48 + (i * 19) % 26;
    const x = 150 + Math.cos(a) * distance;
    const y = 96 + Math.sin(a) * distance * 0.76 - lift;
    const size = 0.65 + 0.42 * Math.sin(i + age * 5);
    ctx.globalAlpha = Math.min(1, glow * size);
    ctx.fillStyle = '#ffe6b8';
    ctx.beginPath();
    ctx.arc(x, y, size * 1.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// One pointer can operate an object or turn a leaf, never both. Wait for
// horizontal intent before capturing so the page still scrolls on small phones.
function dragSurface(surface, getGesture) {
  let drag;
  let dragged = false;
  let lastSwipe = -Infinity;
  // Ignore only a synthetic click from the drag itself. A new touch always
  // starts a fresh gesture, even if it arrives immediately after the swipe.
  surface.addEventListener(
    'click',
    (e) => {
      if (!dragged || !e.detail) return;
      dragged = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true
  );
  surface.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    dragged = false;
    drag = null;
    const gesture = getGesture(e.target);
    const tap =
      e.pointerType === 'touch' && e.timeStamp - lastSwipe < 500
        ? e.target.closest('button:enabled')
        : null;
    if (gesture || tap)
      drag = { ...gesture, tap, id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp };
    if (!gesture && tap) drag.start = () => false;
  });
  surface.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    const d = drag.vertical ? dy : dx;
    if (!drag.active) {
      if (Math.hypot(dx, dy) < 7) return;
      if (Math.abs(d) < Math.abs(drag.vertical ? dx : dy) || drag.start?.(d) === false) {
        drag = null;
        return;
      }
      surface.setPointerCapture(e.pointerId);
      drag.active = true;
    }
    drag.move?.(d);
  });
  function finish(e) {
    // Moving implicit touch capture from a child to the book also fires a bubbling loss.
    if (e.type === 'lostpointercapture' && e.target !== surface) return;
    if (!drag || drag.id !== e.pointerId) return;
    const state = drag;
    drag = null;
    if (!state.active) {
      // A browser can consume the first click after a flick to halt inertia.
      // Treat a new stationary touch as a tap, while allowing native keyboard clicks.
      if (
        state.tap?.isConnected &&
        e.type === 'pointerup' &&
        Math.hypot(e.clientX - state.x, e.clientY - state.y) < 7
      ) {
        dragged = true;
        state.tap.click();
      }
      return;
    }
    const d = state.vertical ? e.clientY - state.y : e.clientX - state.x;
    const cancelled = e.type !== 'pointerup';
    state.finish(d, cancelled, Math.abs(d) / Math.max(1, e.timeStamp - state.time));
    dragged = !cancelled;
    if (!cancelled && e.pointerType === 'touch') lastSwipe = e.timeStamp;
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    surface.addEventListener(type, finish);
}

let turn = null;
function pose(key) {
  return key === 'cover' ? { x: wide.matches ? -25 : 0, r: -3 } : { x: 0, r: 0 };
}
function positionBook(a, b = a, t = 0) {
  const from = pose(a),
    to = pose(b);
  const pullback = wide.matches ? 1 - 0.046 * Math.sin(Math.PI * t) : 1;
  book.style.transform = `translateX(${from.x + (to.x - from.x) * t}%) rotate(${from.r + (to.r - from.r) * t}deg) scale(${pullback})`;
}
function announce(message) {
  $('#announcement').textContent = message;
}
function ambient(key) {
  document.body.classList.toggle('nightfall', key === 'wish');
  document.querySelector('meta[name="theme-color"]').content = key === 'wish' ? '#222c47' : '#e2e6d8';
}
function activate(key, node, focus = true) {
  current = key;
  spread = node;
  node.inert = false;
  // Leave the incoming faces mounted to preserve their animation timelines.
  for (const old of [...book.children]) if (old !== node) old.remove();
  if (!node.isConnected) book.append(node);
  book.dataset.page = key;
  positionBook(key);
  ambient(key);
  if (focus) {
    window.scrollTo(0, 0);
    book.focus({ preventScroll: true });
    announce(chapterNames[key]);
  }
  node.classList.add('active');
  refreshSmoke();
}
// The front of a turning sheet is the old right page. Its reverse is the
// new left page. Both rotate around the same crease in the middle of the book.
function beginTurn(direction, destination) {
  if (turn || busy || viewer.open) return false;
  if (direction === 1 && !canTurn() && !destination) return false;
  const keys = chapters();
  const key = destination ?? keys[keys.indexOf(current) + direction];
  if (!key) return false;
  const incoming = makeSpread(key);
  incoming.inert = true;
  spread.inert = true;
  book.append(incoming);
  const forward = direction > 0;
  const start = forward ? spread : incoming;
  const end = forward ? incoming : spread;
  const front = $('.right', start);
  const reverse = $('.left', end);
  const near = $('.left', start);
  const far = $('.right', end);
  if (near) near.style.zIndex = '1';
  far.style.zIndex = '1';
  front.style.zIndex = '4';
  if (reverse) reverse.style.zIndex = '4';
  book.classList.add('turning');
  // Only the shade changes its lighting. Keep those updates off the sheet
  // so the browser can reuse the styles of all the photos and decorations.
  turn = {
    incoming, key, direction, front, reverse, progress: 0,
    frontShade: $('.shade', front),
    reverseShade: reverse && $('.shade', reverse),
    nearShade: near && $('.shade', near),
    farShade: $('.shade', far)
  };
  renderTurn(0);
  return true;
}
function renderTurn(t) {
  const { front, reverse, frontShade, reverseShade, nearShade, farShade, direction, key } = turn;
  turn.progress = t;
  const f = direction === 1 ? t : 1 - t;
  const bend = Math.sin(Math.PI * f);
  const angle = (wide.matches ? 180 : 112) * f;
  const fold = (node, shade, degrees, visible) => {
    if (!node) return;
    node.style.visibility = visible ? 'visible' : 'hidden';
    node.style.transform = `perspective(3200px) rotateY(${degrees}deg) skewY(${-1.2 * bend}deg)`;
    shade.style.opacity = bend * 0.61;
    shade.style.setProperty('--glint', `${50 - 100 * Math.abs(Math.cos((degrees * Math.PI) / 180))}%`);
  };
  fold(front, frontShade, -angle, angle <= 90);
  fold(reverse, reverseShade, 180 - angle, angle > 90);
  farShade.style.opacity = (1 - f) * bend * 0.75;
  if (nearShade) nearShade.style.opacity = f * bend * 0.75;
  if (wide.matches || current === 'cover' || key === 'cover') positionBook(current, key, t);
}
function settleTurn(commit) {
  if (!turn || turn.running) return;
  const active = turn;
  const start = turn.progress;
  const range = (commit ? 1 : 0) - start;
  const duration = reduced.matches
    ? 0
    : (commit ? (wide.matches ? 850 : 655) : 410) * Math.sqrt(Math.abs(range));
  active.running = true;
  if (commit) {
    if (current === 'cover' && !soundChosen) setSound(true);
    playPaper(pageTurn);
    ambient(turn.key);
  }
  const started = performance.now();
  function frame(now) {
    if (turn !== active) return;
    const p = duration ? Math.max(0, Math.min(1, (now - started) / duration)) : 1;
    const t = start > 0 ? 1 - (1 - p) ** 3 : p * p * (3 - 2 * p);
    if (p < 1) {
      renderTurn(start + range * t);
      requestAnimationFrame(frame);
      return;
    }
    const node = commit ? turn.incoming : spread;
    const key = commit ? turn.key : current;
    turn = null;
    book.classList.remove('turning');
    for (const page of $$('.sheet', node)) page.removeAttribute('style');
    for (const shade of $$('.shade', node)) shade.removeAttribute('style');
    if (commit && key === 'cover') {
      soundChosen = soundChosen && !playing;
      setSound(false);
      audio.currentTime = 0;
    }
    activate(key, node, commit);
    if (commit && key === 'wish' && !story.wished) playEffect('lights');
  }
  frame(started);
}
function go(d, destination) {
  if (beginTurn(d, destination)) settleTurn(true);
}
function leafGesture() {
  let dir, width;
  return {
    start(dx) {
      dir = dx < 0 ? 1 : -1;
      width = onPage('.right').offsetWidth;
      return beginTurn(dir);
    },
    move(dx) {
      if (turn && !turn.running) renderTurn(Math.min(1, Math.max(0, (-dir * dx) / (width * 1.17))));
    },
    finish(dx, cancel, v) {
      settleTurn(!cancel && -dx * dir > Math.min(width * 0.26, v > 0.4 ? 28 : 105));
    }
  };
}

// During the reveal, clip three views of the real letter at its creases.
// The outer thirds hinge away from the centre and then rest as one readable page.
async function unfoldLetter(letter, from) {
  if (reduced.matches) return;
  const to = center(letter);
  const folded = document.createElement('div');
  folded.className = 'folds';
  folded.setAttribute('aria-hidden', 'true');
  folded.style.cssText = `width:${letter.offsetWidth}px;height:${letter.offsetHeight}px;top:${letter.offsetTop}px`;
  const folds = [];
  for (let i = 0; i < 3; i++) {
    const band = document.createElement('div');
    band.className = 'fold';
    const paper = letter.cloneNode(true);
    paper.style.top = `${-i * 100}%`;
    const face = document.createElement('div');
    face.className = 'written';
    face.append(paper);
    band.append(face);
    folded.append(band);
    folds.push(band);
  }
  letter.parentNode.append(folded);
  letter.style.visibility = 'hidden';
  const hinge = (node, angle, delay) =>
    animate(
      node,
      [
        { transform: `rotateX(${angle}deg)` },
        { transform: `rotateX(${-0.05 * angle}deg)`, offset: 0.83 },
        { transform: 'rotateX(0)' }
      ],
      665,
      { delay, fill: 'backwards', easing: 'cubic-bezier(.42,.1,.22,1)' }
    );
  await Promise.all([
    animate(
      folded,
      [
        { transform: `translate(${from.x - to.x}px,${from.y - to.y}px) rotate(-6deg) scale(.85)` },
        { transform: 'rotate(0deg)' }
      ],
      780
    ),
    hinge(folds[0], -174, 0),
    hinge(folds[2], 174, 118)
  ]);
  folded.remove();
  letter.style.visibility = '';
}
