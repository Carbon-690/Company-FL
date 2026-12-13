(() => {
  const $ = (s) => document.querySelector(s),
    all = (s) => Array.from(document.querySelectorAll(s));
  const data = window.sameSky,
    { play, burst, wake, reduce } = lake;
  const sections = all('main section');
  const labels = [
    'Come closer',
    'The things I miss',
    'Our photographs',
    'If you were here',
    'My letter',
    'The same sky',
  ];
  let part = 0,
    timers = [],
    shown = 0,
    index = 0,
    reading = false,
    hugs = 0,
    end = false;
  const later = (fn, t) => timers.push(setTimeout(fn, reduce.matches ? 0 : t));
  function el(parent, tagName, text, cls) {
    const node = document.createElement(tagName);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    parent.append(node);
    return node;
  }
  function paragraphs(node, lines) {
    node.replaceChildren();
    lines.forEach((s) => el(node, 'p', s));
  }
  function shower(node, kind = 'star') {
    const r = node.getBoundingClientRect();
    burst(r.left + r.width * 0.5, r.top + r.height * 0.45, 19, kind);
  }
  function focusScene(node) {
    scrollTo(0, 0);
    node.tabIndex = -1;
    node.focus({ preventScroll: true });
  }
  function go(target) {
    timers.forEach(clearTimeout);
    timers = [];
    const old = part;
    part = target;
    const dark = target >= 3;
    sections.forEach((node, i) => (node.hidden = i !== target));
    document.body.dataset.part = String(target);
    document.body.classList.toggle('dark', dark);
    $('meta[name=theme-color]').content = dark ? '#180e33' : '#ffdfd1';
    $('#brand').hidden = target !== 0;
    $('#steps').hidden = target === 0;
    $('#back').hidden = target === 0;
    $('#chapters').setAttribute(
      'aria-label',
      labels[target] + ', ' + (target + 1) + ' of 6. Choose a moment',
    );
    all('#steps span').forEach(
      (step, i) => (step.className = i === part ? 'current' : i < part ? 'past' : ''),
    );
    all('#goto button').forEach((node, i) => node.setAttribute('aria-current', String(i === target)));
    if (target === 3) embrace(true);
    else if (old !== target && target !== 0) play(target === 2 ? 'slide' : 'start');
    if (target === 1) showTexts();
    if (target === 4) {
      $('#mail').classList.remove('opening');
      showLetter();
    }
    if (target === 5) {
      $('#goodnight').hidden = !end;
      $('#promise').hidden = end;
    }
    if (target === 0) $('#intro .pair').classList.remove('close');
    if (old !== target) focusScene(sections[target]);
  }
  function back() {
    if (part === 5 && end) {
      end = false;
      go(5);
    } else if (part === 4 && reading) {
      reading = false;
      go(4);
    } else if (part > 0) go(part - 1);
  }
  function reset() {
    shown = 0;
    index = 0;
    reading = false;
    hugs = 0;
    end = false;
    $('#hugScene').hidden = true;
    $('#hugScene .pair').classList.remove('close');
    $('#hug span').textContent = 'Send a hug';
    all('.print').forEach((node) => node.classList.remove('turned'));
    selectPhoto(0);
    go(0);
    lake.reset();
  }
  document.title = 'Under the Same Sky · For ' + data.to;
  all('[data-key]').forEach((n) => (n.textContent = data[n.dataset.key]));
  paragraphs($('#letter'), data.letter);
  paragraphs($('#promises'), data.promises);
  $('#back').onclick = back;
  $('#again').onclick = reset;
  all('[data-next]').forEach((n) => (n.onclick = () => go(part + 1)));
  labels.forEach((label, i) => {
    const b = el($('#goto'), 'button');
    el(b, 'b', '0' + (i + 1));
    el(b, 'span', label);
    b.onclick = () => {
      $('#menu').close();
      go(i);
    };
    el($('#steps'), 'span');
  });
  $('#chapters').onclick = () => $('#menu').showModal();
  all('dialog').forEach((node) =>
    node.addEventListener('click', (e) => {
      if (e.target !== node) return;
      const r = node.getBoundingClientRect();
      if (e.clientX < r.x || e.clientX > r.right || e.clientY < r.y || e.clientY > r.bottom) node.close();
    }),
  );
  addEventListener('scroll', () => document.body.classList.toggle('scrolled', scrollY > 8), {
    passive: true,
  });
  $('#intro .pair').onclick = function () {
    const together = this.classList.toggle('close');
    play('chirp');
    if (together) later(() => shower(this, 'heart'), 430);
  };
  // Messages remain visible when the recipient comes back.
  const bubbles = data.messages.map(([time, line]) => {
    const node = el($('#messages'), 'div', null, 'bubble');
    el(node, 'span', line);
    el(node, 'small', time + ' pm');
    return node;
  });
  function updateTexts() {
    bubbles.forEach((b, i) => {
      b.classList.toggle('visible', i < shown);
      b.setAttribute('aria-hidden', String(i >= shown));
    });
    const done = shown === bubbles.length;
    $('#honestly').style.opacity = done ? 1 : 0;
    $('#honestly').setAttribute('aria-hidden', String(!done));
    $('#read').textContent = done ? 'See our photos' : 'Read all';
  }
  function showTexts() {
    if (reduce.matches) shown = bubbles.length;
    updateTexts();
    for (let i = shown; i < bubbles.length; i++)
      later(
        () => {
          if (i >= shown) {
            shown = i + 1;
            updateTexts();
            play('text', i);
          }
        },
        350 + (i - shown) * 1120,
      );
  }
  $('#read').onclick = () => {
    if (shown === bubbles.length) go(2);
    else {
      shown = bubbles.length;
      updateTexts();
      play('text', 3);
    }
  };
  // A real front and back for each print. Drag to move, tap to read.
  const prints = data.photos.map((m, i) => {
    const print = el($('#stack'), 'button', null, 'print');
    const sheet = el(print, 'span', null, 'sheet');
    const front = el(sheet, 'span', null, 'front');
    const img = el(front, 'img');
    img.src = m.src;
    img.alt = m.alt;
    img.draggable = false;
    el(front, 'b', m.title);
    el(front, 'small', 'Tap to turn over');
    const reverse = el(sheet, 'span', null, 'reverse');
    el(reverse, 'span', m.note);
    reverse.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><use href="#love"/></svg>');
    print.onclick = () => {
      play('slide');
      if (i === index) print.classList.toggle('turned');
      selectPhoto(i);
    };
    return print;
  });
  function selectPhoto(i) {
    const count = prints.length;
    index = (i + count) % count;
    prints.forEach((p, j) => {
      p.classList.toggle('selected', j === index);
      p.classList.toggle('before', j === (index + count - 1) % count);
      p.classList.toggle('after', j === (index + 1) % count);
      p.setAttribute('aria-pressed', String(p.classList.contains('turned')));
      p.setAttribute(
        'aria-label',
        data.photos[j].title +
          (j !== index
            ? ', bring forward'
            : p.classList.contains('turned')
              ? '. ' + data.photos[j].note + ' Tap to see the photo.'
              : '. ' + data.photos[j].alt + '. Tap to read the note.'),
      );
    });
    $('#counter').textContent = index + 1 + ' / ' + count;
  }
  function photoMove(delta) {
    wake();
    play('slide');
    if (index === prints.length - 1 && delta === 1) {
      go(3);
      return;
    }
    selectPhoto(index + delta);
  }
  $('#prevPhoto').onclick = () => {
    play('slide');
    selectPhoto(index - 1);
  };
  $('#nextPhoto').onclick = () => {
    play('slide');
    selectPhoto(index + 1);
  };
  let gesture = null,
    blockClick = false;
  function drag(node, move, done) {
    node.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      blockClick = false;
      gesture = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    node.addEventListener('pointermove', (e) => {
      if (!gesture || gesture.id !== e.pointerId) return;
      const dx = e.clientX - gesture.x,
        dy = e.clientY - gesture.y;
      if (!gesture.active && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
        gesture.active = true;
        node.setPointerCapture(e.pointerId);
      }
      if (gesture.active) move(dx);
    });
    const release = (e) => {
      if (!gesture || gesture.id !== e.pointerId) return;
      if (gesture.active) {
        blockClick = true;
        done(e.type === 'pointercancel' ? 0 : e.clientX - gesture.x);
        setTimeout(() => (blockClick = false), 320);
      }
      gesture = null;
    };
    node.addEventListener('pointerup', release);
    node.addEventListener('pointercancel', release);
    node.addEventListener(
      'click',
      (e) => {
        if (blockClick && e.detail) {
          e.stopImmediatePropagation();
          e.preventDefault();
          blockClick = false;
        }
      },
      true,
    );
  }
  drag(
    $('#stack'),
    (x) => {
      if (!reduce.matches) prints[index].style.translate = x * 0.86 + 'px 0';
    },
    (x) => {
      const p = prints[index];
      p.style.translate = '';
      if (Math.abs(x) > 48) photoMove(x > 0 ? -1 : 1);
    },
  );
  // One sheet keeps the four drawings in sync, even in the offline copy.
  // The chapter timer queue cancels pending poses and beats on navigation.
  const couple = $('#couple');
  function embrace(arriving) {
    if (!arriving && couple.dataset.pose) return;
    const contact = () => {
      play('heartbeat');
      const r = couple.getBoundingClientRect();
      for (const x of [0.012, 0.988]) burst(r.left + x * r.width, r.top + r.height * 0.6, 6);
    };
    if (reduce.matches) {
      delete couple.dataset.pose;
      if (!arriving) {
        couple.dataset.pose = 'squeeze';
        // Hold a still pose for feedback, even with motion disabled.
        timers.push(setTimeout(() => { delete couple.dataset.pose; }, 650));
      }
      contact();
      return;
    }
    const lean = arriving ? 740 : 340;
    couple.dataset.pose = 'look';
    later(() => {
      couple.dataset.pose = 'lean';
      play('cloth');
    }, lean);
    later(() => {
      couple.dataset.pose = 'nestle';
      contact();
    }, lean + 160);
    later(() => { couple.dataset.pose = 'squeeze'; }, lean + 370);
    later(() => { delete couple.dataset.pose; }, lean + 1020);
  }
  couple.onclick = () => embrace(false);

  function showLetter() {
    $('#unopened').hidden = reading;
    $('#opened').hidden = !reading;
  }
  function unseal() {
    if ($('#mail').classList.contains('opening')) return;
    play('seal');
    $('#mail').classList.add('opening');
    later(() => {
      const start = $('.insert').getBoundingClientRect();
      reading = true;
      showLetter();
      const paper = $('#paper');
      focusScene(paper);
      if (reduce.matches) return;
      const finish = paper.getBoundingClientRect();
      const transform =
        'translate(' +
        (start.x - finish.x) +
        'px,' +
        (start.y - finish.y) +
        'px) scale(' +
        start.width / finish.width +
        ',' +
        start.height / finish.height +
        ')';
      paper.animate([{ transform }, { transform: 'none' }], {
        duration: 630,
        easing: 'cubic-bezier(.24,.84,.25,1)',
      });
      all('#paper > *').forEach((content) =>
        content.animate([{ opacity: 0 }, { opacity: 1 }], { delay: 100, duration: 440, fill: 'backwards' }),
      );
    }, 1120);
  }
  $('#mail').onclick = $('#breakSeal').onclick = unseal;
  $('#hug').onclick = () => {
    const pair = $('#hugScene .pair');
    if (pair.dataset.busy === 'true') return;
    hugs++;
    play('hug');
    $('#hugScene').hidden = false;
    pair.classList.remove('close');
    $('#hugNote').textContent = '';
    $('#hug span').textContent = 'Hug again';
    $('#hug').scrollIntoView({ block: 'nearest', behavior: reduce.matches ? 'instant' : 'smooth' });
    pair.dataset.busy = 'true';
    setTimeout(
      () => {
        delete pair.dataset.busy;
        if (part !== 4 || !reading || !hugs) return;
        pair.classList.add('close');
        later(() => {
          shower(pair, 'heart');
          $('#hugNote').textContent = hugs > 1 ? 'A little closer still.' : 'One hug across the lake.';
        }, 410);
      },
      reduce.matches ? 0 : hugs === 1 ? 130 : 440,
    );
  };
  // Trace both lobes, ending where they first met.
  const points = [
    [150, 164],
    [100, 127],
    [54, 84],
    [48, 46],
    [79, 19],
    [118, 22],
    [150, 55],
    [182, 22],
    [221, 19],
    [252, 46],
    [246, 84],
    [200, 127],
  ];
  const ns = 'http://www.w3.org/2000/svg';
  function constellation() {
    const sky = $('#stars');
    sky.replaceChildren();
    const line = document.createElementNS(ns, 'path');
    line.setAttribute('d', 'M' + points.join('L') + 'Z');
    line.setAttribute('pathLength', '1');
    sky.append(line);
    points.forEach(([x, y], i) => {
      const s = document.createElementNS(ns, 'use'),
        r = i % 3 === 0 ? 14 : 9;
      s.setAttribute('href', '#sparkle');
      for (const [key, val] of Object.entries({ x: x - r, y: y - r, width: r * 2, height: r * 2 }))
        s.setAttribute(key, val);
      s.style.animationDelay = i * 0.175 + 's,' + (i * 0.175 + 0.5) + 's';
      sky.append(s);
    });
  }
  $('#look').onclick = () => {
    end = true;
    play('stars');
    $('#promise').hidden = true;
    $('#goodnight').hidden = false;
    constellation();
    focusScene($('#goodnight'));
    later(() => shower($('#constellation')), 2000);
  };
  function secret() {
    play('chirp');
    $('#secret').showModal();
  }
  $('#moon').onclick = $('#goodnight .pair').onclick = $('#constellation').onclick = secret;
  document.addEventListener('keydown', (e) => {
    if ($('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape') back();
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      wake();
      const dx = e.key === 'ArrowLeft' ? -1 : 1;
      if (part === 2) photoMove(dx);
      else if (dx < 0) back();
      else if (part === 4 && !reading) unseal();
      else if (part < 5) go(part + 1);
      else if (!end) $('#look').click();
    }
  });
  reset();
})();
