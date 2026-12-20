'use strict';

document.body.classList.toggle('long-name', Math.max(gift.recipientName.length, gift.senderName.length) > 12);

document.title = chapterNames.cover + ' · Happy Birthday, ' + gift.recipientName + '!';
$('.desk').innerHTML = deskArt();
const viewer = $('#viewer');
function viewPhoto() {
  const single = current === 'pocket';
  const item = single ? gift.keepsake : gift.memories[story.photo];
  $('#large').src = single ? item.image : item.photo;
  $('#large').alt = item.alt || item.caption;
  $('#caption').textContent = item.caption;
  const nav = $('nav', viewer);
  nav.hidden = single;
  if (!single) {
    $('#prev').disabled = story.photo === 0;
    const next = $('#next');
    next.setAttribute('aria-label', lastPhoto() ? 'Turn to the notes' : 'Next photo');
    next.classList.toggle('to-notes', lastPhoto());
    $('#number').textContent = photoPosition();
  }
  if (!viewer.open) {
    viewer.showModal();
    playPaper();
  }
  animate(
    $('figure', viewer),
    [
      { transform: 'scale(.91) rotate(-3deg)', opacity: 0.4 },
      { transform: 'none', opacity: 1 }
    ],
    300
  );
}
$('#close').onclick = () => viewer.close();
$('#prev').onclick = () => changePhoto(-1);
$('#next').onclick = () => changePhoto(1);
viewer.onclick = (e) => {
  if (e.target === viewer) viewer.close();
};
viewer.onclose = () => {
  if (!turn && (current === 'photos' || current === 'pocket')) playPaper();
};
dragSurface(viewer, () =>
  current === 'photos'
    ? {
        finish(dx, cancel) {
          if (!cancel && Math.abs(dx) > 32) changePhoto(-Math.sign(dx));
        }
      }
    : null
);

// Buttons, keyboard and both photo views share one position. Leave the last
// caption on screen until the reader takes another forward step.
function changePhoto(step) {
  const index = story.photo + step;
  if (!step || index < 0 || turn || current !== 'photos') return;
  if (index >= gift.memories.length) {
    if (viewer.open) viewer.close();
    go(1);
    return;
  }
  const stack = onPage('.stack');
  const active = $('.card', stack);
  const old = !viewer.open && !reduced.matches ? active.cloneNode(true) : null;
  const saved = old && getComputedStyle(active).transform;
  active.style.transform = '';
  story.photo = index;
  const { photo, caption } = gift.memories[index];
  // Keep the touched print mounted through touchend and preserve keyboard focus.
  const image = $('img', active);
  image.src = photo;
  image.alt = caption;
  $('.print span', active).textContent = caption;
  active.setAttribute('aria-label', 'Enlarge ' + photoLabel());
  for (const card of $$('.card', stack)) if (card !== active) card.remove();
  active.insertAdjacentHTML('afterend', nextPrints());
  $$('.lineup button', spread).forEach((el, i) => el.setAttribute('aria-pressed', String(i === index)));
  playPaper();
  if (viewer.open) viewPhoto();
  else announce(photoLabel());
  if (!old) return;
  const dir = -Math.sign(step);
  animate(
    active,
    [{ transform: `rotate(${-dir * 7}deg) scale(.94)` }, { transform: 'rotate(-4deg)' }],
    420
  );
  old.disabled = true;
  old.classList.add('leaving');
  old.setAttribute('aria-hidden', 'true');
  stack.append(old);
  animate(
    old,
    [
      { transform: saved, opacity: 1 },
      { transform: `translate(${dir * 67}%,-7%) rotate(${dir * 18}deg)`, opacity: 1, offset: 0.58 },
      { transform: `translate(${dir * 94}%,9%) rotate(${dir * 31}deg) scale(.9)`, opacity: 0 }
    ],
    415,
    { easing: 'ease-in-out' }
  ).then(() => old.remove());
}
function photoGesture(card) {
  const leaf = leafGesture();
  let turning = false;
  return {
    start(dx) {
      turning = dx < 0 && lastPhoto();
      if (turning) return leaf.start(dx);
    },
    move(dx) {
      if (turning) return leaf.move(dx);
      if (!reduced.matches) {
        if (story.photo === 0 && dx > 0) dx = Math.min(16, dx * 0.14);
        card.style.transform = `translateX(${dx}px) rotate(${dx * 0.065 - 4}deg)`;
      }
    },
    finish(dx, cancel, speed) {
      if (turning) return leaf.finish(dx, cancel, speed);
      if (!cancel && Math.abs(dx) > 42 && (dx < 0 || story.photo > 0)) changePhoto(-Math.sign(dx));
      else {
        const from = card.style.transform;
        card.style.transform = '';
        animate(card, [{ transform: from }, { transform: 'rotate(-4deg)' }], 215);
      }
    }
  };
}

let busy = false;
async function sequence(run) {
  const here = spread;
  busy = true;
  try {
    await run(here);
  } finally {
    if (here === spread) busy = false;
  }
}
async function untie(here) {
  if (story.unwrapped) return;
  playEffect('ribbon');
  const box = onPage('.box');
  const origin = center(box);
  story.unwrapped = true;
  box.disabled = true;
  const wrap = onPage('.present-wrap');
  wrap.classList.add('untying');
  onPage('.controls').replaceChildren();
  await animate(
    $('.bow b', box),
    [{ scale: 1 }, { scale: 1.17, rotate: '-12deg' }, { scale: 0, rotate: '15deg' }],
    310
  );
  if (here !== spread) return;
  playPaper();
  playEffect('unwrap');
  wrap.classList.add('open');
  burst(origin, 42);
  await animate(
    onPage('.package-photo'),
    [
      { transform: 'translateY(38%) scale(.49)', opacity: 0 },
      { transform: 'translateY(15%) scale(.73)', opacity: 1, offset: 0.34 },
      { transform: 'translateY(-7%) rotate(-7deg) scale(1.04)', offset: 0.7 },
      { transform: 'rotate(-4deg)' }
    ],
    835,
    { easing: 'cubic-bezier(.37,.04,.2,1)' }
  );
  if (here !== spread) return;
  wrap.classList.remove('untying');
  onPage('.controls').innerHTML = action(nextLabel());
  announce(gift.portraitCaption);
}
function openNote(button, id) {
  const from = center(button);
  playPaper();
  story.read.add(id);
  story.note = id;
  $$('.mailbox button', spread).forEach((el, i) => el.setAttribute('aria-pressed', String(id === i)));
  button.classList.add('read');
  button.setAttribute('aria-label', noteLabel(id));
  const display = onPage('.display-note');
  display.innerHTML = reason();
  const note = $('.reason', display);
  const to = center(note);
  animate(
    note,
    [
      {
        transform: `translate(${from.x - to.x}px,${from.y - to.y}px) scale(.18) rotate(-14deg)`,
        opacity: 0
      },
      { opacity: 1, offset: 0.2 },
      { transform: 'translateY(-8%) rotate(4deg) scale(1.02)', offset: 0.74 },
      { transform: 'rotate(-3deg)' }
    ],
    580,
    { easing: 'cubic-bezier(.27,.2,.28,1)' }
  );
  announce(gift.reasons[id]);
}
function setWishScene(node) {
  const done = story.out.size === 3;
  node.classList.toggle('blown', done);
  if (done && wide.matches) {
    $('.wish-title', node).innerHTML = story.wished
      ? 'I’ll keep my<br><em>fingers crossed.</em>'
      : `One little wish,<br><em>${recipient}</em>`;
  }
  const controls = $('.controls', node);
  if (story.wishStarted !== null) {
    controls.innerHTML = wide.matches ? '' : '<span class="wish-reply">I’ll keep my fingers crossed.</span>';
  } else if (story.wished) {
    controls.innerHTML = action(heartsDone() ? 'Your letter' : 'Catch my hearts');
  } else if (done) {
    controls.innerHTML = action(spark + 'Make a Wish' + spark, 'send');
  }
}
function blow(candle, newBreath = true) {
  const id = Number(candle.dataset.id);
  if (story.out.has(id)) return;
  if (newBreath) playEffect('puff');
  story.out.set(id, performance.now());
  candle.disabled = true;
  $$('.constellation i', spread)[id]?.classList.add('lit');
  setWishScene(spread);
  refreshSmoke();
  if (story.out.size === 3) {
    announce('All three candles are out. Make a Wish.');
    onPage('[data-act="send"]').focus({ preventScroll: true });
  } else {
    announce(story.out.size + ' of 3 candles out.');
  }
}
function sendWish() {
  if (story.wished || story.out.size < 3) return;
  story.wished = true;
  story.wishStarted = performance.now();
  playEffect('wish');
  setWishScene(spread);
  announce('Your candle smoke is forming a little heart.');
  refreshSmoke();
}

// A single clock follows the book across page turns and orientation changes.
let smokeFrame;
let lastSmokeDraw = 0;
function refreshSmoke(frameTime) {
  cancelAnimationFrame(smokeFrame);
  if (current !== 'wish') {
    story.wishStarted = null;
    return;
  }
  if (turn || !story.out.size) return;
  const now = frameTime ?? performance.now();
  const makingWish = story.wishStarted !== null;
  const elapsed = makingWish ? now - story.wishStarted : 0;
  // The slow, continuous drift needs fewer updates than the brief heart reveal.
  // Leave a small tolerance for fractional display refresh intervals.
  const interval = makingWish ? 16 : 32;
  if (frameTime === undefined || (!reduced.matches && now - lastSmokeDraw >= interval)) {
    drawSmoke(onPage('.smoke'), now);
    lastSmokeDraw = now;
  }
  if (makingWish && elapsed >= (reduced.matches ? 1300 : 2650)) {
    go(1, 'letter');
    return;
  }
  if (makingWish || (!reduced.matches && !story.wished)) {
    smokeFrame = requestAnimationFrame(refreshSmoke);
  }
}
reduced.addEventListener('change', () => refreshSmoke());
async function catchHeart(button, id) {
  if (story.hearts.has(id)) return;
  const from = center(button);
  const stamp = $$('.stamps i', spread)[id];
  playEffect('heart', story.hearts.size);
  story.hearts.add(id);
  button.disabled = true;
  const here = spread;
  const last = heartsDone();
  if (last) busy = true;
  await flight(from, center(stamp), heart, button.offsetWidth * 0.85, 485);
  if (here !== spread) return;
  stamp.classList.add('filled');
  burst(center(stamp), 8);
  onPage('.stamps').setAttribute('aria-label', story.hearts.size + ' of 5 caught');
  announce(story.hearts.size + ' of 5 caught.');
  if (!last) return;
  const area = onPage('.balloons');
  await animate(
    $('.content', area),
    [{ opacity: 1 }, { opacity: 0, transform: 'translateY(-10%)' }],
    360
  );
  if (here !== spread) return;
  area.classList.replace('balloons', wide.matches ? 'post' : 'sealed');
  const content = $('.content', area);
  content.innerHTML = wide.matches ? postscript() : sealed();
  if (wide.matches) {
    onPage('.seal').disabled = false;
    onPage('.controls').innerHTML = action('Break the seal', 'unseal');
  }
  animate(
    content,
    [
      { transform: 'translateY(9%) scale(.9)', opacity: 0 },
      { transform: 'none', opacity: 1 }
    ],
    510
  );
  busy = false;
  announce('All five hearts collected. Your letter is ready to open.');
}
async function unseal(here) {
  if (!heartsDone() || story.unsealed) return;
  playPaper();
  story.unsealed = true;
  const env = onPage('.seal');
  env.classList.add('read');
  onPage('.sealed').classList.add('breaking');
  await animate(
    $('.env-paper', env),
    [{ transform: 'translateY(0)' }, { transform: 'translateY(-48%) scale(1.08) rotate(-4deg)' }],
    580,
    { delay: 220, fill: 'forwards' }
  );
  if (here !== spread) return;
  const page = onPage('.sealed');
  const contents = $('.content', page);
  const from = center($('.env-paper', env));
  page.classList.replace('sealed', 'message');
  page.classList.remove('breaking');
  contents.innerHTML = letter();
  playPaper();
  await unfoldLetter($('.letter', page), from);
  if (here !== spread) return;
  announce('Dear ' + gift.recipientName + ', ' + gift.letter);
}
async function pull(here) {
  if (story.revealed) return viewPhoto();
  playPaper();
  story.revealed = true;
  const card = onPage('.souvenir');
  const before = card.getBoundingClientRect();
  card.style.transform = '';
  onPage('.tuck').classList.add('revealed');
  onPage('.pocket').disabled = true;
  onPage('.controls').innerHTML = action('Read again', 'replay', replay);
  card.setAttribute('aria-label', 'Enlarge keepsake');
  const after = card.getBoundingClientRect();
  animate(
    card,
    [
      {
        transform: `translate(${before.x - after.x}px,${before.y - after.y}px) scale(${before.width / after.width}) rotate(4deg)`
      },
      { transform: 'translateY(-16%) rotate(-8deg) scale(.95)', offset: 0.47 },
      { transform: 'rotate(-3deg)' }
    ],
    1070,
    { easing: 'ease-in-out' }
  );
  await animate(
    $('.keepsake', card),
    [
      { transform: 'rotateY(0)' },
      { transform: 'rotateY(0)', offset: 0.3 },
      { transform: 'rotateY(-190deg)', offset: 0.88 },
      { transform: 'rotateY(-180deg)' }
    ],
    1100,
    { easing: 'ease-in-out' }
  );
  if (here !== spread) return;
  playEffect('keepsake');
  burst(center(card), 24, true);
  announce(gift.keepsake.caption + ' ' + gift.closingNote);
}
function turnBack() {
  if (current !== 'cover') go(-1);
}
book.addEventListener('click', (e) => {
  const button = e.target.closest('[data-act]');
  if (!button || button.disabled || turn || busy) return;
  const id = Number(button.dataset.id);
  switch (button.dataset.act) {
    case 'next':
      go(1);
      break;
    case 'back':
      turnBack();
      break;
    case 'untie':
      sequence(untie);
      break;
    case 'photo':
      viewPhoto();
      break;
    case 'pick':
      changePhoto(id - story.photo);
      break;
    case 'note':
      openNote(button, id);
      break;
    case 'blow':
      blow(button);
      break;
    case 'send':
      sendWish();
      break;
    case 'catch':
      catchHeart(button, id);
      break;
    case 'unseal':
      sequence(unseal);
      break;
    case 'pull':
      sequence(pull);
      break;
    case 'replay':
      story = newStory();
      go(-1, 'cover');
      break;
  }
});
dragSurface(book, (target) => {
  if (turn || busy) return null;
  const card = target.closest('.card');
  if (card) return photoGesture(card);
  const box = target.closest('.box:enabled');
  if (box) {
    return {
      move(dx) {
        if (reduced.matches) return;
        box.style.setProperty('--pull', Math.min(1, Math.abs(dx) / 86));
        box.style.setProperty('--direction', Math.sign(dx));
      },
      finish(dx, cancel) {
        if (!cancel && Math.abs(dx) > 32 && box.isConnected) sequence(untie);
        else box.removeAttribute('style');
      }
    };
  }
  if (target.closest('.cake') && story.out.size < 3) {
    return {
      start() {
        this.flames = $$('.candle:enabled', spread).map(candle => ({
          candle,
          rect: candle.getBoundingClientRect()
        }));
        this.x0 = this.x;
      },
      move(dx) {
        if (current !== 'wish') return;
        for (const { candle, rect } of this.flames) {
          if (
            !candle.disabled &&
            Math.max(this.x0, this.x + dx) >= rect.left &&
            Math.min(this.x0, this.x + dx) <= rect.right
          ) {
            // One continuous sweep is one breath, however slowly it moves.
            blow(candle, !this.puffed);
            this.puffed = true;
          }
        }
        this.x0 = this.x + dx;
      },
      finish() {}
    };
  }
  if (target.closest('.souvenir, .pocket') && !story.revealed) {
    const item = onPage('.souvenir');
    return {
      vertical: true,
      move(dy) {
        if (!reduced.matches)
          item.style.transform = `translateY(${Math.max(-item.offsetHeight * 0.5, Math.min(0, dy))}px) rotate(4deg)`;
      },
      finish(dy, cancel) {
        if (!cancel && dy < -32 && item.isConnected) sequence(pull);
        else item.style.transform = '';
      }
    };
  }
  if (target.closest('button') && current !== 'cover') return null;
  return leafGesture();
});
document.addEventListener('keydown', (e) => {
  if (turn || busy || e.altKey || e.metaKey || e.ctrlKey) return;
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  const step = e.key === 'ArrowLeft' ? -1 : 1;
  if (current === 'photos') {
    e.preventDefault();
    changePhoto(step);
  } else if (!viewer.open) go(step);
});
wide.addEventListener('change', () => {
  turn = null;
  busy = false;
  book.classList.remove('turning');
  // The opening note shares a spread with the present in landscape.
  // Remember the single page only until this particular spread is turned.
  const singlePage = spread.dataset.singlePage || current;
  const key = wide.matches && singlePage === 'intro' ? 'present' : singlePage;
  const node = makeSpread(key);
  if (key !== singlePage) node.dataset.singlePage = singlePage;
  activate(key, node, false);
});

// Printed pieces lift off the cloth by different amounts as the eye moves.
if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
  let pending;
  window.addEventListener('pointermove', (e) => {
    if (reduced.matches || pending || turn) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      const root = document.documentElement.style;
      root.setProperty('--mx', (e.clientX / innerWidth - 0.5).toFixed(3));
      root.setProperty('--my', (e.clientY / innerHeight - 0.5).toFixed(3));
    });
  });
}
activate('cover', makeSpread('cover'), false);
spread.classList.add('debut');
