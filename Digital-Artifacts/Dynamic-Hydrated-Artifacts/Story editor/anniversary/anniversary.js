'use strict';

window.createAnniversaryPreview = function ({ $, all, field, put, action, render, story, changed, sampleFields, clearFieldError }) {
  const year = !!story.annual;
  const form = $('form');
  const page = name => $('[data-page=' + name + ']');
  const names = page('names'), words = page('messages'), photos = page('photos'), letter = page('letter');
  const label = name => field(name).closest('label');
  const hint = (parent, text) => put(parent, 'p', text, 'placement-hint');
  const heading = (parent, title, text) => {
    const h = $('h1', parent);
    h.innerHTML = title;
    h.after(hint(parent, text));
  };
  const sample = (area, text) => {
    const option = $('.sample-option', area);
    option.lastChild.textContent = text;
    return option;
  };
  const has = input => !!input.value.trim();
  const complete = input => (!input.required || has(input)) && input.validity.valid;
  const defaults = { names: 'cover', messages: year ? 'tiles' : 'origin', photos: 'print', song: 'record', letter: 'letter' };
  let section, target, current, cards = [], song, index = 0;
  const positions = { stat: 0, promises: 0, reasons: 0 };
  const groups = [];
  const scenes = {
    to: 'cover', from: 'cover', year: 'cover', days: 'calendar', date: 'cover',
    artist: 'record', track: 'record', plays: 'record',
    stat_values: 'tiles', promises: 'promises',
    opening: 'origin', beginning: 'origin', reasons: 'petal', month: 'print',
    title: year ? 'note' : 'print', postscript: 'surprise', letter: 'letter',
    closing: 'invite', invitation: 'invite', inscription: 'bookmark',
  };
  const destination = input => scenes[input?.name?.replace(/\d+$/, '')] || defaults[section];

  heading(names, year ? 'Your year <i>together</i>' : 'Address the <i>envelope</i>', year
    ? 'Your names go on the parcel, the letter and the card they can save.'
    : 'Your names and anniversary date also appear on the letter and the bookmark.');
  if (year) $('h1', words).innerHTML = 'Your year <i>in numbers</i>';
  else heading(words, 'A rose <i>for them</i>', 'Your first line slips out of the envelope and opens the story beside the rose.');
  heading(photos, year ? 'Five favourite <i>days</i>' : 'Your <i>memories</i>', year
    ? 'Photo 1 gets its own flip card. A sixth photo is optional and hides inside your letter.'
    : 'The first photo peeks out beside the rose. Tap a box to add a photo.');
  heading(letter, 'Your <i>letter</i>', year
    ? 'We add “Dear” with their name and sign the letter with yours.'
    : 'We add “My dearest” with their name and sign “All my love,” with yours.');
  $('[data-go=messages]').lastChild.textContent = year ? 'Your year' : 'Story';
  field('from').enterKeyHint = 'next';
  field('letter').rows = 6;
  names.append(sample(names, year ? 'Fill blank details with examples' : 'Fill blank names and date with examples'));
  sample(words, year ? 'Use examples for blank counts and promises' : 'Fill blank story and petals with examples');
  sample(photos, year ? 'Fill blank photo details with examples' : 'Fill blank captions with examples');
  sample(letter, year ? 'Fill the blank letter with an example' : 'Fill blank letter, invitation and bookmark with examples');
  $('#preview span').textContent = 'Play gift';
  $('#preview').setAttribute('aria-label', 'Play gift from start');
  $('#photo-tools').after(hint(photos, 'Photos are cropped to squares. Replacing a photo keeps its writing.'));
  const placement = put(photos, 'p', '', 'print-role');
  $('#photo-fields').before(placement);

  // Keep the original inputs in the form, including hidden items. Validation,
  // saved drafts and the sample checkbox all keep the same names and order.
  function sequence(panel, key, title, items, explanation) {
    const summary = $('summary', panel);
    const progress = put(summary, 'span', '', 'progress');
    hint(panel, explanation);
    const choices = put(panel, 'div', '', 'positions ' + key);
    choices.setAttribute('role', 'group');
    choices.setAttribute('aria-label', title + ' selection');
    const slots = items.map((fields, i) => {
      const item = put(panel, 'div', '', 'item');
      fields.forEach(input => item.append(input.parentElement));
      const button = action(choices, String(i+1), () => {
        clearFieldError();
        select(i);
        const input = fields.find(el => !has(el)) || fields[0];
        current = input;
        target = destination(input);
        render();
        item.scrollIntoView({block:'nearest'});
      });
      return {fields, button, item};
    });
    const suggest = action(panel, '', () => {
      const slot = slots[positions[key]];
      for (const input of slot.fields) {
        if (has(input)) continue;
        input.value = input.dataset.example;
        sampleFields.add(input.name);
      }
      current = slot.fields.at(-1);
      target = destination(current);
      changed();
    }, 'use-example');
    function update() {
      let total = 0;
      slots.forEach(({fields, button}, i) => {
        const done = fields.every(complete);
        if (done) total++;
        button.classList.toggle('done', done);
        button.setAttribute('aria-label', title + ' ' + (i+1) + (done ? ', complete' : ''));
      });
      progress.textContent = total + ' / ' + slots.length;
      suggest.disabled = slots[positions[key]].fields.every(has);
      suggest.textContent = suggest.disabled ? title + ' ' + (positions[key]+1) + ' complete'
        : 'Use example for ' + title.toLowerCase() + ' ' + (positions[key]+1);
    }
    function select(i) {
      positions[key] = i;
      slots.forEach(({item, button}, j) => {
        item.hidden = i !== j;
        button.setAttribute('aria-pressed', String(i === j));
      });
      update();
    }
    select(0);
    panel.addEventListener('toggle', () => {
      if (!panel.open || words.hidden || !summary.matches(':focus')) return;
      current = slots[positions[key]].fields[0];
      target = destination(current);
      render();
    });
    groups.push({slots, select, update});
  }

  if (year) {
    label('year').firstChild.textContent = 'Year';
    label('days').firstChild.textContent = 'Days together that year';
    const dates = put(names, 'div', '', 'dates');
    label('year').before(dates);
    dates.append(label('year'), label('days'));
    // Keep this scalar in the original writing payload while editing it with
    // its print. Album rebuilds replace only the five memory input groups.
    $('#photo-fields').after(label('postscript'));
    $('details', letter).remove();
  } else {
    sequence(field('reasons0').closest('details'), 'reasons', 'Petal',
      all('[name^=reasons]', words).map(input => [input]), 'Write one reason per petal. They can pick them in any order.');
    label('inscription').before(hint(letter, 'Only the names, date and inscription appear on the saved bookmark.'));
  }

  const pane = $('#moment');
  const tools = put(pane, 'div', '', 'scene-tools');
  const choices = put(tools, 'select');
  choices.setAttribute('aria-label', 'Preview scene');
  choices.id = 'placement';
  choices.onchange = () => { target = choices.value; render(); };
  let inspect = false;
  const play = action(tools, 'Play here', () => {
    inspect = true;
    try { $('#preview').click(); } finally { inspect = false; }
  });
  play.id = 'inspect';
  play.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><use href="#right"/></svg>');
  const stage = put(pane, 'div', '', 'still');
  const live = put(stage, 'iframe');
  live.title = 'Live ' + (year ? 'year' : 'anniversary') + ' scene';
  live.tabIndex = -1;
  live.inert = true;
  const status = put(pane, 'p', '', 'scene-status');
  status.setAttribute('role', 'status');
  const review = $('#review');
  const banner = put(review, 'p', '', 'draft-label');
  $('#review .toolbar').after(banner);
  const blankPhotos = Array.from({length:story.minimum}, (_, i) => 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="360"><rect width="360" height="360" fill="#f5ded0"/>' +
    '<circle cx="263" cy="88" r="35" fill="#fff9eb"/><path d="M0 302L116 174L189 249L260 201L360 296V360H0" fill="#d7a799"/>' +
    '<text x="180" y="132" font-size="32" text-anchor="middle" fill="#783e40" font-family="sans-serif">Photo ' + (i+1) + '</text></svg>'));
  function data() {
    const read = name => has(field(name)) ? field(name).value :
      {to:'[Their name]', from:'[Your name]', letter:'[Your letter]'}[name];
    // A partially filled year still previews each memory in its chosen position.
    const placed = year ? [] : cards;
    if (year) for (const card of cards) placed[card.slot] = card;
    const draft = story.preview(placed, song, read);
    if (year) {
      blankPhotos.forEach((photo,i) => { if (!placed[i]) draft.photos[i] = photo; });
    } else if (!cards.length) draft.memories[0].picture = blankPhotos[0];
    return draft;
  }
  function options() {
    const print = 'Photo ' + ((year ? index : cards[index]?.slot ?? index) + 1);
    if (!year) {
      if (section === 'names') return {cover:'Envelope', letter:'Open letter', bookmark:'Bookmark'};
      if (section === 'messages') return {origin:'Pressed rose', pullout:'Envelope insert', petal:'Petal ' + (positions.reasons+1)};
      if (section === 'photos') return {print, zoom:'Enlarged print', ...(!index && {origin:'First glimpse'})};
      return {letter:'Open letter', sealed:'Folded letter', invite:'Date invitation', bookmark:'Bookmark'};
    }
    if (section === 'names') return {cover:'Parcel', calendar:'Calendar', card:'Saved card'};
    if (section === 'song') return {record:'Record player', card:'Saved card'};
    if (section === 'messages') {
      const unit = label('stat_values' + positions.stat).firstChild.textContent;
      const tiles = unit === 'Times we said “I love you”' ? '“I love you” count' : unit;
      return {intro:'Opening note', calendar:'Calendar', tiles,
        highlight:'Story behind it', promises:'Promise ' + (positions.promises+1)};
    }
    if (section === 'photos') return index === 5 ? {surprise:'Secret photo', card:'Saved card'} :
      {print, note:'Photo note', ...(!index && {front:'Favourite photo', back:'Flip side'}),
        card:'Saved card', ...(index > 0 && {picked:'If they pick ' + (index+1)})};
    return {letter:'Open letter', sealed:'Sealed letter', ...(cards.some(c => c.slot === 5) && {surprise:'Secret photo'}), card:'Saved card'};
  }
  const state = () => ({target, section, index, ...positions, field:current?.name, caret:current?.selectionStart});
  const draftLabel = () => {
    const invalid = year && (story.check(section) || story.check('names') || story.check('song'));
    if (invalid && invalid[0].value) return 'Draft · ' + invalid[1] + ' Showing an example.';
    return (year ? cards.filter(c => c.slot < 5).length : cards.length) < story.minimum || all('[name]:required', form).some(el => !complete(el))
      ? 'Draft · Empty fields show examples.' : '';
  };
  let paintId, restore, lastFocus, started = false;
  function paint() {
    cancelAnimationFrame(paintId);
    paintId = requestAnimationFrame(() => {
      if (!target || cards.some(card => !card.url)) return;
      live.contentWindow?.renderPlacement?.(data(), state());
    });
  }
  live.onload = paint;
  // The keyboard can resize just the strip while the caret stays still.
  new ResizeObserver(paint).observe(stage);
  for (const event of ['keyup', 'select', 'click']) form.addEventListener(event, e => {
    if (e.target === current && current.tagName === 'TEXTAREA') paint();
  });
  return {
    data,
    reset() {
      positions.stat = positions.promises = 0;
      groups.forEach(group => group.select(0));
      current = null;
      section = target = null;
    },
    enter(name) {
      section = name;
      lastFocus = null;
      target = defaults[name];
      current = null;
    },
    photo(i) {
      if (year) i = cards[i]?.slot ?? 0;
      if (year) label('postscript').hidden = i !== 5 || field('postscript').disabled;
      if (section !== 'photos') return;
      current = null;
      target = i === 5 ? 'surprise' : 'print';
    },
    focus(input) {
      if (input.matches('input,textarea,select,button,summary')) lastFocus = input;
      if (!input.name && !input.closest('.soundtrack')) return;
      current = input;
      if (year && section === 'messages') {
        const number = input.name.match(/^(stat_values|promises)(\d+)$/);
        if (number) positions[number[1] === 'stat_values' ? 'stat' : 'promises'] = Number(number[2]);
      }
      target = input.closest('.soundtrack') ? 'record' : destination(input);
      render();
    },
    reveal(input) {
      for (const group of groups) {
        const i = group.slots.findIndex(slot => slot.fields.includes(input));
        if (i >= 0) group.select(i);
      }
    },
    missing(input) {
      if (year && input.name.startsWith('stat_values')) return 'Enter a number or use the examples.';
      if (year && input.name.startsWith('promises')) return 'Write a promise or use the examples.';
      const name = input.closest('label')?.firstChild.textContent.trim();
      return input.name === 'letter' ? 'Write your letter or use the example.' :
        input.tagName === 'SELECT' ? 'Choose the month for photo ' + (index+1) + '.' :
        name ? 'Complete “' + name + '” or use the example.' : '';
    },
    render(name, items, selected, track) {
      cards = items;
      index = year ? items[selected]?.slot ?? 0 : selected;
      song = track;
      if (!section || section === 'secure') return;
      if (section === 'messages') groups.forEach(group => group.update());
      if (section === 'photos') {
        const count = cards.filter(c => c.slot < 5).length;
        $('#photo-count').textContent = year ? count + ' of 5 memories' +
          (count < 5 ? ' · Add ' + (5-count) + ' more to continue' : '') +
          (cards.some(c => c.slot === 5) ? ' · Secret photo added' : '') : cards.length + ' of 4 photos added' +
          (cards.length ? '' : ' · Add 1 to continue');
        placement.textContent = !cards.length || index === 5 ? '' : year ?
          (!index ? 'Also on the flip card and saved card.' : 'They can choose this print for their saved card.')
          : !index ? 'Also glimpsed on the first page.' : '';
      }
      const list = Object.entries(options());
      if (!list.some(([id]) => id === target)) target = list[0][0];
      if (list.length !== choices.length || list.some(([id, text], i) => choices[i].value !== id || choices[i].label !== text)) {
        choices.replaceChildren(...list.map(([id, text]) => new Option(text, id)));
      }
      choices.value = target;
      play.setAttribute('aria-label', 'Play here · ' + choices.selectedOptions[0].label);
      const loading = items.some(item => !item.url);
      stage.hidden = play.disabled = loading;
      const pairing = target === 'picked' ? 'If they choose photo ' + (index+1) + ', it pairs with photo 1.'
        : target === 'card' ? 'Photos 1 and ' + (cards.some(c => c.slot === 5) ? '6' : '2') + ' unless they choose another print.' : '';
      status.textContent = loading ? 'Loading your photos…' : [draftLabel(), pairing].filter(Boolean).join(' ');
      status.hidden = !status.textContent;
      if (loading) return;
      if (!started) {
        started = true;
        live.storyData = data();
        live.src = 'still.html';
      } else paint();
    },
    review(frame) {
      const rect = lastFocus?.getBoundingClientRect();
      const area = form.getBoundingClientRect();
      const visible = rect?.height && rect.bottom > Math.max(area.top, 0) && rect.top < Math.min(area.bottom, innerHeight);
      const focus = visible ? lastFocus : document.activeElement;
      restore = { focus, target, current, y:window.scrollY, top:form.scrollTop };
      frame.anniversaryStart = inspect ? state() : null;
      banner.textContent = [draftLabel(), inspect && target === 'picked' ? 'Example selection · They choose their own print.' : ''].filter(Boolean).join(' ');
      banner.hidden = !banner.textContent;
    },
    returnToForm() {
      if (!restore) return;
      const {focus, top, y} = restore;
      if (focus?.isConnected && focus.getClientRects().length) focus.focus({preventScroll:true});
      current = restore.current;
      target = restore.target;
      form.scrollTop = top;
      window.scrollTo(0, y);
      render();
    },
  };
};

// Slot numbers are editor-only. The optional letter photo always stays last.
window.createAnniversaryPhotoBoxes = function ({ $, all, action, put, addPhoto, move, limit, annual }) {
  const strip = $('#album');
  const columns = annual ? 3 : 4;
  const slots = Array.from({length:limit}, (_,i) => i);
  const occupied = cards => cards.map(c => c.slot);
  const sort = (cards, selected) => {
    cards.sort((a,b) => a.slot - b.slot);
    return cards.indexOf(selected);
  };
  const tiles = () => all('button', strip);
  let drag;
  function finish(commit = false) {
    if (!drag) return;
    const { tile, from, to, id, moving } = drag;
    drag = null;
    if (tile.hasPointerCapture(id)) tile.releasePointerCapture(id);
    tile.style.removeProperty('transform');
    tile.classList.remove('lifted');
    const target = tiles()[to];
    target?.classList.remove('drop-here');
    if (!commit || !moving || from === to || !target) return;
    const filled = all('.custom', strip);
    const i = filled.indexOf(tile), j = filled.indexOf(target);
    if (i >= 0) move(i, j < 0 ? i : j, j < 0 ? to : undefined);
  }
  strip.addEventListener('pointerdown', e => {
    const tile = e.target.closest('.custom');
    if (!e.isPrimary || e.button !== 0 || !tile || tile.classList.contains('secret')) return;
    const from = tiles().indexOf(tile);
    drag = { tile, from, to:from, id:e.pointerId, x:e.clientX, y:e.clientY };
    tile.setPointerCapture(e.pointerId);
  });
  strip.addEventListener('pointermove', e => {
    if (e.pointerId !== drag?.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moving) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
      if (!annual && Math.abs(dx) < Math.abs(dy)) return finish();
      drag.moving = true;
      drag.tile.classList.add('lifted');
    }
    const boxes = tiles();
    const step = boxes[1].offsetLeft - boxes[0].offsetLeft;
    const rowStep = annual ? boxes[columns].offsetTop - boxes[0].offsetTop : 0;
    const col = drag.from % columns, row = Math.floor(drag.from / columns);
    const x = Math.max(-col * step, Math.min(dx, (columns - 1 - col) * step));
    const y = Math.max(-row * rowStep, Math.min(dy, annual ? (1-row)*rowStep : 0));
    drag.tile.style.transform = 'translate(' + x + 'px,' + (y-4) + 'px) rotate(-2deg)';
    boxes[drag.to].classList.remove('drop-here');
    const to = drag.from + Math.round(x / step) + (annual ? columns * Math.round(y / rowStep) : 0);
    drag.to = annual && to === 5 ? drag.from : to;
    if (drag.to !== drag.from) boxes[drag.to].classList.add('drop-here');
  });
  strip.addEventListener('pointerup', e => { if (e.pointerId === drag?.id) finish(true); });
  strip.addEventListener('lostpointercapture', e => { if (e.pointerId === drag?.id) finish(); });
  strip.addEventListener('keydown', e => { if (e.key === 'Escape') finish(); });
  window.addEventListener('resize', () => finish());

  return {
    restore(cards, saved) {
      const positions = Array.from(saved || '', Number);
      const valid = positions.length === cards.length && positions.every((v,i) =>
        slots.includes(v) && (!i || positions[i-1] < v));
      cards.forEach((card,i) => card.slot = valid ? positions[i] : i);
    },
    insert(cards, first, target) {
      const used = occupied(cards);
      const free = slots.filter(i => !used.includes(i));
      const added = cards[first];
      cards.slice(first).forEach((card,i) => card.slot = target ?? free[i]);
      return sort(cards, added);
    },
    move(cards, from, to, emptySlot) {
      const moving = cards[from];
      if (emptySlot !== undefined) moving.slot = emptySlot;
      else {
        const positions = occupied(cards);
        cards.splice(to, 0, ...cards.splice(from, 1));
        cards.forEach((card,i) => card.slot = positions[i]);
      }
      $('#order-status').textContent = 'Moved to photo ' + (moving.slot + 1);
      return sort(cards, moving);
    },
    render(cards) {
      finish();
      const filled = tiles();
      slots.forEach(slot => {
        const i = cards.findIndex(card => card.slot === slot);
        const number = String(slot + 1);
        if (i >= 0) {
          const button = filled[i];
          button.setAttribute('aria-label', 'Photo ' + number);
          $('span', button).textContent = number;
          strip.append(button);
          return;
        }
        const button = action(strip, '', () => addPhoto(null, slot), 'photo-thumb empty');
        button.setAttribute('aria-label', 'Add photo ' + number);
        button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
        put(button, 'span', number);
      });
      if (annual) {
        const secret = strip.lastElementChild;
        secret.classList.add('secret');
        secret.setAttribute('aria-label', cards.some(c => c.slot === 5) ? 'Secret photo 6' : 'Add photo 6');
        put(secret, 'small', 'Optional');
      }
    },
  };
};
