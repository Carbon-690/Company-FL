if (window.sameSky) (() => {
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
    end = false,
    holding = false;
  const couple = $('#couple');
  const album = $('#album');
  const later = (fn, t, realTime = false) => {
    const timer = setTimeout(() => {
      timers = timers.filter((id) => id !== timer);
      fn();
    }, reduce.matches && !realTime ? 0 : t);
    timers.push(timer);
  };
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
  // Turn the portrait into a loose print, then deal the three memories behind it.
  function liftPrint(source) {
    const rect = source.getBoundingClientRect();
    const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
    const style = getComputedStyle(source);
    const front = source.cloneNode(true);
    front.removeAttribute('id');
    front.removeAttribute('data-next');
    front.inert = true;
    front.setAttribute('aria-hidden', 'true');
    front.classList.add('turning-print');
    Object.assign(front.style, {
      left: x - source.offsetWidth / 2 + 'px', top: y - source.offsetHeight / 2 + 'px',
      width: source.offsetWidth + 'px', height: source.offsetHeight + 'px', padding: style.padding
    });
    return { front, x, y, part, transform: style.transform };
  }
  function turnPrint(from, to) {
    const finish = to.getBoundingClientRect();
    const dx = (from.x - finish.x - finish.width / 2) * .5;
    const dy = (from.y - finish.y - finish.height / 2) * .5;
    const direction = Math.sign(from.part - part);
    const { front } = from;
    document.body.append(front);
    const fold = front.animate([
      { transform: from.transform },
      { transform: 'perspective(1050px) translate(' + -dx + 'px,' + -dy + 'px) rotateY(' + 90 * direction + 'deg)' }
    ], { duration: 265, easing: 'ease-in' });
    fold.onfinish = () => front.remove();
    to.animate([
      { transform: 'perspective(1050px) translate(' + dx + 'px,' + dy + 'px) rotateY(' + -90 * direction + 'deg)' },
      { transform: getComputedStyle(to).transform }
    ], { delay: 259, duration: 430, fill: 'backwards', easing: 'cubic-bezier(.25,.7,.27,1)' });
    if (part === 2) {
      all('.print:not(.selected)').forEach((card) => {
        card.animate([
          { transform: 'rotate(-2deg) scale(.94)', opacity: 0 },
          { transform: 'rotate(-2deg) scale(.94)', opacity: 1, offset: .2 },
          { transform: getComputedStyle(card).transform, opacity: 1 }
        ], { duration: 570, delay: 280, fill: 'backwards', easing: 'ease-out' });
      });
    }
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
    const origins = ['#together', '#keepsake', '.print.selected'];
    const carry = !reduce.matches && old <= 2 && target <= 2 && Math.abs(old - target) === 1;
    const source = carry && $(origins[old]);
    const previous = source && liftPrint(source);
    $('.turning-print')?.remove();
    sections[old].getAnimations({ subtree: true }).forEach((animation) => {
      if (!animation.animationName && !animation.transitionProperty) animation.cancel();
    });
    releaseHug();
    delete couple.dataset.pose;
    $('#mail').classList.remove('opening');
    $('#mail').style.removeProperty('--lift');
    part = target;
    const dark = target >= 3;
    // Let the prints settle over the first moments of dusk, without leaving them interactive.
    const nightfall = old === 2 && target === 3 && !reduce.matches;
    document.body.classList.toggle('nightfall', nightfall);
    album.inert = nightfall;
    sections.forEach((node, i) => (node.hidden = i !== target && !(nightfall && node === album)));
    if (nightfall) {
      play('gather');
      later(() => { album.hidden = true; }, 760);
    }
    document.body.dataset.part = String(target);
    document.body.classList.toggle('dark', dark);
    $('meta[name=theme-color]').content = dark ? '#201c2b' : '#fcf8f2';
    $('#menuButton').hidden = target !== 0;
    $('#steps').hidden = target === 0;
    $('#back').hidden = target === 0;
    lake.night(dark);
    $('#chapters').setAttribute(
      'aria-label',
      labels[target] + ', ' + (target + 1) + ' of 6. Choose a moment',
    );
    all('#steps span').forEach(
      (step, i) => (step.className = i === part ? 'current' : i < part ? 'past' : ''),
    );
    all('#goto button').forEach((node, i) => node.setAttribute('aria-current', String(i === target)));
    if (target === 0) blink();
    if (target === 1) showTexts();
    if (target === 2 && old !== 2) selectPhoto(index);
    if (target === 4) showLetter();
    if (target === 5) {
      $('#goodnight').hidden = !end;
      $('#promise').hidden = end;
    }
    if (old !== target || target >= 4) focusScene(sections[target]);
    if (previous) turnPrint(previous, $(origins[target]));
    if (target === 3) embrace(true, nightfall ? 580 : 0);
    else if (old !== target && target !== 0) {
      play(previous || target === 4 ? 'slide' : 'start');
    }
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
    $('#hugNote').textContent = '';
    $('#hugScene .pair').classList.remove('close');
    $('#hug span').textContent = 'Hug back';
    selectPhoto(0);
    go(0);
    lake.reset();
  }
  document.title += ' · For ' + data.to;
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
  $('#menuButton').onclick = $('#chapters').onclick = () => $('#menu').showModal();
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
  // The two sets of inked lids close separately, as the couple exchange a glance.
  function blink() {
    if (document.hidden || reduce.matches || part !== 0) return;
    const pause = 3300 + Math.random() * 2700;
    const eyelids = Math.random() > 0.5 ? '.his' : '.hers';
    later(() => {
      if (document.hidden || reduce.matches) return;
      $(eyelids).animate([{ opacity: 0 }, { opacity: 1, offset: 0.25 },
        { opacity: 1, offset: 0.66 }, { opacity: 0 }], { duration: 155 });
      blink();
    }, pause);
  }
  // Messages remain visible when the recipient comes back.
  const bubbles = data.messages.map(([time, line]) => {
    const node = el($('#messages'), 'div', null, 'bubble');
    el(node, 'span', line);
    el(node, 'small', /[ap]m$/i.test(time) ? time : time + ' pm');
    return node;
  });
  function updateTexts() {
    bubbles.forEach((b, i) => {
      b.classList.toggle('visible', i < shown);
      b.setAttribute('aria-hidden', String(i >= shown));
    });
    const done = shown === bubbles.length;
    $('#read span').textContent = done ? 'See our photos' : 'Read all';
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
        490 + (i - shown) * 1060,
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
  // Each memory starts face up. Tap once to read, then tap the note to move on.
  const stack = $('#stack');
  const prints = data.photos.map((m, i) => {
    const print = el(stack, 'button', null, 'print');
    const sheet = el(print, 'span', null, 'sheet');
    const front = el(sheet, 'span', null, 'front');
    const img = el(front, 'img');
    img.src = m.src;
    img.alt = m.alt;
    img.draggable = false;
    el(front, 'b', m.title, m.title.length > 17 ? 'long' : '');
    el(front, 'small', 'Tap to flip · Swipe to browse');
    const reverse = el(sheet, 'span', null, 'reverse');
    el(reverse, 'span', m.note);
    reverse.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><use href="#love"/></svg>');
    el(reverse, 'small', i === data.photos.length - 1 ? 'Tap to continue' : 'Tap for the next photo');
    print.onclick = () => {
      if (i === index && print.classList.contains('turned')) return photoMove(1);
      play('slide');
      selectPhoto(i, i === index);
    };
    return print;
  });
  function selectPhoto(i, readNote = false) {
    const count = prints.length;
    const last = index;
    index = (i + count) % count;
    prints.forEach((p, j) => {
      const turned = j === index && readNote;
      if (last !== index) p.classList.toggle('departing', j === last);
      p.classList.toggle('turned', turned);
      p.classList.toggle('selected', j === index);
      p.classList.toggle('before', j === (index + count - 1) % count);
      p.classList.toggle('after', j === (index + 1) % count);
      p.tabIndex = j === index ? 0 : -1;
      const { title, note, alt } = data.photos[j];
      const next = j === count - 1 ? 'Continue to the hug.' : 'Show the next photo.';
      const action = j !== index ? 'Bring forward.' : turned ? note + ' ' + next : alt + '. Read the note.';
      p.setAttribute('aria-label', title + ', ' + (j + 1) + ' of ' + count + '. ' + action);
    });
    if (readNote) prints[index].querySelector('.reverse span').scrollTop = 0;
    if (stack.contains(document.activeElement)) prints[index].focus({ preventScroll: true });
  }
  function photoMove(delta) {
    wake();
    if (index === prints.length - 1 && delta === 1) {
      go(3);
      return;
    }
    play('slide');
    selectPhoto(index + delta);
  }

  // Capture deliberate movement on the control, leaving ordinary taps intact.
  function drag(node, axis, move, done) {
    let gesture, suppressClick = false;
    node.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      suppressClick = false;
      gesture = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    node.addEventListener('pointermove', (e) => {
      if (!gesture || gesture.id !== e.pointerId) return;
      const dx = e.clientX - gesture.x, dy = e.clientY - gesture.y;
      const distance = axis === 'x' ? dx : -dy;
      const other = axis === 'x' ? dy : dx;
      if (!gesture.active && Math.abs(distance) > 8 && Math.abs(distance) > Math.abs(other)) {
        gesture.active = true;
        node.setPointerCapture(e.pointerId);
      }
      if (gesture.active) move(distance);
    });
    const release = (e) => {
      if (!gesture || gesture.id !== e.pointerId) return;
      if (gesture.active) {
        suppressClick = true;
        const distance = axis === 'x' ? e.clientX - gesture.x : gesture.y - e.clientY;
        done(e.type === 'pointercancel' ? 0 : distance);
      }
      gesture = null;
    };
    node.addEventListener('pointerup', release);
    node.addEventListener('pointercancel', release);
    node.addEventListener('click', (e) => {
      if (suppressClick && e.detail) {
        suppressClick = false;
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    }, true);
  }
  drag(stack, 'x', (x) => {
    if (reduce.matches) return;
    stack.classList.add('dragging');
    prints[index].style.translate = x * 0.91 + 'px 0';
    prints[index].style.rotate = x * 0.032 + 'deg';
  }, (x) => {
    stack.classList.remove('dragging');
    prints[index].style.translate = '';
    prints[index].style.rotate = '';
    if (Math.abs(x) > 42) photoMove(x > 0 ? -1 : 1);
  });

  // Early release still finishes the hug. A sustained press keeps the arms closed.
  let nextBeat;
  function releaseHug() {
    holding = false;
    clearTimeout(nextBeat);
    if (couple.classList.contains('linger')) {
      couple.classList.remove('linger');
      delete couple.dataset.pose;
    }
  }
  function settle() {
    if (!holding) {
      delete couple.dataset.pose;
      return;
    }
    couple.classList.add('linger');
    play('heartbeat');
    nextBeat = setTimeout(settle, 1080);
  }
  function embrace(arriving, delay = 0) {
    if (couple.dataset.pose) return;
    const contact = () => {
      play('heartbeat');
      const r = couple.getBoundingClientRect();
      for (const x of [0.07, 0.93]) burst(r.left + x * r.width, r.top + r.height * 0.61);
    };
    if (reduce.matches) {
      if (!arriving) {
        couple.dataset.pose = 'squeeze';
        later(settle, 650, true);
      }
      contact();
      return;
    }
    const lean = arriving ? 640 + delay : 240;
    couple.dataset.pose = 'look';
    later(() => {
      couple.dataset.pose = 'lean';
      play('cloth');
    }, lean);
    later(() => {
      couple.dataset.pose = 'nestle';
      contact();
    }, lean + 175);
    later(() => { couple.dataset.pose = 'squeeze'; }, lean + 375);
    later(settle, lean + 1120);
  }
  couple.onpointerdown = (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    wake();
    holding = true;
    couple.setPointerCapture(event.pointerId);
    embrace(false);
  };
  couple.onpointerup = couple.onpointercancel = couple.onlostpointercapture = releaseHug;
  couple.onkeydown = (event) => {
    if (event.code !== 'Space') return;
    event.preventDefault();
    if (event.repeat) return;
    holding = true;
    wake();
    embrace(false);
  };
  couple.onkeyup = couple.onblur = releaseHug;
  couple.onclick = (event) => {
    if (!event.detail) embrace(false);
  };
  window.addEventListener('blur', releaseHug);

  function showLetter() {
    $('#unopened').hidden = reading;
    $('#opened').hidden = !reading;
    const pair = $('#hugScene .pair');
    pair.classList.remove('landing');
    pair.classList.toggle('close', hugs > 0);
    if (hugs) $('#hugNote').textContent = hugs > 1 ? 'Even closer now.' : 'Together at last.';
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
  const mail = $('#mail');
  mail.onclick = $('#breakSeal').onclick = unseal;
  drag(mail, 'y', (dy) => {
    if (!reduce.matches && !mail.classList.contains('opening'))
      mail.style.setProperty('--lift', Math.max(0, Math.min(1, dy / 85)));
  }, (dy) => {
    if (dy >= 32) {
      wake();
      unseal();
    } else mail.style.removeProperty('--lift');
  });
  $('#hugScene').onclick = $('#hug').onclick = () => {
    const pair = $('#hugScene .pair');
    if (pair.classList.contains('landing')) return;
    hugs++;
    play('hug');
    pair.classList.remove('close');
    pair.classList.add('landing');
    $('#hug span').textContent = 'Hug again';
    $('#hugNote').textContent = '';
    later(() => {
      pair.classList.add('close');
      later(() => {
        const r = pair.getBoundingClientRect();
        burst(r.left + r.width / 2, r.top + r.height * 0.43);
        $('#hugNote').textContent = hugs > 1 ? 'Even closer now.' : 'Together at last.';
        pair.classList.remove('landing');
        play('chirp');
      }, 530);
    }, hugs === 1 ? 30 : 510);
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
      s.setAttribute('href', '#star');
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
  };
  // A brush across the constellation lights each star and plucks its note.
  const constellationButton = $('#constellation');
  let lastStar = -1, touchStart;
  constellationButton.onpointerdown = (event) => {
    touchStart = [event.clientX, event.clientY];
    wake();
  };
  constellationButton.onpointermove = (event) => {
    if (!event.isPrimary) return;
    const rect = $('#stars').getBoundingClientRect();
    const x = (event.clientX - rect.left) * 300 / rect.width;
    const y = (event.clientY - rect.top) * 184 / rect.height;
    const hit = points.findIndex(([a, b]) => Math.hypot(x - a, y - b) < 22);
    if (hit < 0 || hit === lastStar) return;
    lastStar = hit;
    play('string', hit);
    if (reduce.matches) return;
    const star = $('#stars').querySelectorAll('use')[hit];
    star.animate([{ scale: 1 }, { scale: 1.8, opacity: 1 }, { scale: 1 }], { duration: 420 });
  };
  constellationButton.onpointerleave = () => { lastStar = -1; };
  function secret() {
    play('chirp');
    $('#secret').showModal();
  }
  $('#moon').onclick = $('#ps').onclick = secret;
  constellationButton.onclick = (event) => {
    if (event.detail && touchStart &&
        Math.hypot(event.clientX - touchStart[0], event.clientY - touchStart[1]) > 12) return;
    secret();
  };
  document.addEventListener('keydown', (e) => {
    if ($('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape') back();
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      wake();
      const dx = e.key === 'ArrowLeft' ? -1 : 1;
      if (part === 2 && (index > 0 || dx > 0)) photoMove(dx);
      else if (dx < 0) back();
      else if (part === 1 && shown < bubbles.length) $('#read').click();
      else if (part === 4 && !reading) unseal();
      else if (part < 5) go(part + 1);
      else if (!end) $('#look').click();
    }
  });
  reset();
})();
