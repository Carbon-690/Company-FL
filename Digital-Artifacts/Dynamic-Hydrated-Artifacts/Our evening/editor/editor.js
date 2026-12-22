(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const form = $('form');
  const sample = window.sameSky;
  const pinPad = $('#gift-lock');
  const pinDots = all('.pin-dots span');
  const showPin = $('#show-pin');
  let pin = '', maskTimer;
  const pages = all('[data-page]').map(page => page.dataset.page);
  const addPin = { label: 'Add pin', page: 'secure' };
  const nextSteps = {
    names: { label: 'Write messages', page: 'messages' },
    messages: { label: 'Choose photos', page: 'photos' },
    photos: { label: 'Write a letter', page: 'letter' },
    letter: addPin,
    advanced: addPin,
  };
  const files = sample.photos.map(() => null);
  const fieldError = document.createElement('p');
  fieldError.id = 'field-error';
  fieldError.setAttribute('role', 'alert');
  let invalidField;
  // Keep the sample identity even when a print has a custom photo on top.
  const sampleOrder = sample.photos.map((_, i) => i);
  const original = {};
  let secureBack = 'letter';
  let scene = 'names', index = 0, reversed = false, loadingPhoto = false;
  const fold = $('#fold'), liveGift = $('#live-gift');
  let keyboardField = null;
  const field = name => form.elements.namedItem(name);
  const value = name => field(name).value.trim();
  const small = matchMedia('(max-width: 820px)');
  const textPreview = () => ['messages', 'letter', 'advanced'].includes(scene);

  // Reuse the actual portrait and keepsake without activating the gift's controls.
  const markup = $('#gift-source').content;
  for (const [place, selector] of [['#portrait-place', '#together'], ['#print-place', '#keepsake']]) {
    const art = $(selector, markup);
    const holder = $(place);
    holder.className = art.className;
    holder.id = art.id;
    holder.append(...art.childNodes);
  }
  $('.intro-line').textContent = sample.introduction;
  for (const birds of all('.birds')) {
    birds.innerHTML = '<svg viewBox="0 0 320 55"><path d="M0 22Q160 64 320 22"/>' +
      '<use href="#ink-bird" x="50" y="2" width="35" height="35"/>' +
      '<use href="#ink-bird" x="50" y="2" width="35" height="35" transform="translate(320 0) scale(-1 1)"/></svg>';
  }

  const add = (parent, tag, html) => {
    const node = document.createElement(tag);
    node.innerHTML = html;
    $(parent).append(node);
    return node;
  };
  Object.assign(original, { to: sample.to, from: sample.from, letter: sample.letter.join('\n\n'), closing: sample.closing });
  sample.messages.forEach(([time, text], i) => {
    const [hour, minutes] = time.split(':');
    const timestamp = (Number(hour) % 12 + 12) + ':' + minutes;
    original['message' + i] = text;
    add('#timeline', 'div', `
      <time class="message-time" datetime="${timestamp}">${time} pm</time>
      <textarea name="message${i}" aria-label="Message ${i + 1}" rows="1" maxlength="100" required></textarea>`);
    add('#messages', 'div', `<span></span><small>${time} pm</small>`).className = 'bubble visible';
  });
  sample.photos.forEach((photo, i) => {
    original['title' + i] = photo.title;
    original['note' + i] = photo.note;
    const tile = add('.picks', 'div', `
      <button type="button" class="photo-thumb" aria-label="Edit photo ${i + 1}" aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight">
        <img alt="" draggable="false"><span>${i + 1}</span>
      </button>
      <button type="button" class="photo-add">
        <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>
      </button>`);
    $('.photo-thumb', tile).onclick = () => choose(i);
    $('.photo-add', tile).onclick = () => openPicker(i);
    const print = add('#stack', 'button', `<span class="sheet">
      <span class="front"><img draggable="false" alt=""><b></b><small>Tap to flip · Swipe to browse</small></span>
      <span class="reverse"><span></span><svg><use href="#love"/></svg><small>Tap to flip back</small></span>
    </span>`);
    print.className = 'print';
    print.onclick = () => i === index ? flip(!reversed) : choose(i);
    add('#photo-fields', 'div', `
      <label>Caption<input name="title${i}" maxlength="32" required></label>
      <label>Note on the back<textarea name="note${i}" rows="3" maxlength="240" required></textarea></label>`);
  });
  sample.promises.forEach((text, i) => {
    original['promise' + i] = text;
    add('#vows', 'label', `<span class="sr">Promise ${i + 1}</span>
      <textarea name="promise${i}" rows="1" maxlength="140"></textarea>`);
    add('#promises', 'p', '');
  });

  const prints = all('.print'), thumbs = all('.photo-thumb'), slots = all('#photo-fields > div');
  const tiles = all('.picks > div'), addButtons = all('.photo-add');
  const bubbles = all('.bubble'), promises = all('#promises p');
  const fields = all('[name]', form);
  const photoSrc = i => files[i] ? files[i].url : sample.photos[sampleOrder[i]].src;
  const ownerOf = input => input.closest('[data-page]').dataset.page;
  const options = Object.fromEntries(all('.sample-option input').map(box => [ownerOf(box), box]));
  const groups = Object.fromEntries(pages.map(page => [page, fields.filter(input => ownerOf(input) === page)]));
  // Photo text belongs to the print, even when its position changes.
  const sampleKey = name => name.replace(/^(title|note)(\d+)$/, (_, side, i) => side + sampleOrder[i]);
  const example = name => original[sampleKey(name)];
  for (const input of fields) {
    input.placeholder = example(input.name);
  }

  // Track the source separately. A sender may type the exact sample themselves.
  const sampleFields = new Set();
  const empty = input => !input.value.trim() && !input.validity.badInput;
  function syncOption(page) {
    const hasBlanks = groups[page].some(empty);
    const hasSamples = groups[page].some(input => sampleFields.has(sampleKey(input.name)));
    options[page].checked = !hasBlanks && hasSamples;
    options[page].disabled = !hasBlanks && !hasSamples;
  }
  function applySamples(page, enabled) {
    for (const input of groups[page]) {
      const key = sampleKey(input.name);
      if (enabled) {
        if (!empty(input)) continue;
        input.value = original[key];
        sampleFields.add(key);
      } else {
        if (!sampleFields.delete(key) || input.value !== original[key]) continue;
        input.value = '';
      }
      input.removeAttribute('aria-invalid');
      input.scrollTop = 0;
    }
    syncOption(page);
    if (groups[page].includes(invalidField)) clearFieldError();
    $('#form-error').textContent = '';
    renderText();
    fitFields();
    save();
  }
  for (const [page, box] of Object.entries(options)) {
    box.addEventListener('change', () => applySamples(page, box.checked));
  }

  function grow(input) {
    if (input.tagName !== 'TEXTAREA' || input.offsetWidth === 0 || input.name === 'letter' && !small.matches) return;
    input.style.height = 'auto';
    input.style.height = input.scrollHeight + 2 + 'px';
  }
  function fitFields() {
    if (!small.matches) field('letter').style.height = '';
    for (const input of fields) grow(input);
  }
  // Preview empty fields without putting example text into the draft.
  const previewValue = name => value(name) || example(name);
  function updatePreviewLabel() {
    const label = $('.moment:not([hidden]) .example', liveGift) ? 'Preview with examples' : 'Live preview';
    if (foldLabel.textContent !== label) foldLabel.textContent = label;
    if (wideLabel.textContent !== label) wideLabel.textContent = label;
  }
  function writePreview(el, name) {
    const text = previewValue(name);
    el.classList.toggle('example', !value(name));
    el.textContent = text;
  }
  function renderText(changed) {
    if (!changed || changed === 'to' || changed === 'from') {
      for (const el of all('[data-name]')) {
        if (!changed || el.dataset.name === changed) writePreview(el, el.dataset.name);
      }
    }
    bubbles.forEach((bubble, i) => {
      if (changed && changed !== 'message' + i) return;
      writePreview($('span', bubble), 'message' + i);
    });
    prints.forEach((print, i) => {
      if (changed && changed !== 'title' + i && changed !== 'note' + i) return;
      const title = $('b', print);
      writePreview(title, 'title' + i);
      title.classList.toggle('long', title.textContent.length > 17);
      writePreview($('.reverse span', print), 'note' + i);
    });
    if (!changed || changed === 'letter') {
      $('#letter').classList.toggle('example', !value('letter'));
      $('#letter').replaceChildren(...previewValue('letter').split(/\n\s*\n/).map(line => {
        const p = document.createElement('p');
        p.textContent = line;
        return p;
      }));
      $('#count').textContent = field('letter').value.length.toLocaleString() + ' / 3,000';
    }
    promises.forEach((p, i) => {
      if (!changed || changed === 'promise' + i) writePreview(p, 'promise' + i);
    });
    if (!changed || changed === 'closing') writePreview($('[data-line="closing"]'), 'closing');
    updatePreviewLabel();
  }

  // Locate the same character in the rendered paragraphs. The paper and
  // the editor use different typefaces and wrap at different words.
  function caretLine(input, target) {
    const text = input.value;
    const caret = input.selectionEnd;
    let start = text.length - text.trimStart().length;
    if (input.name === 'letter') {
      let paragraph = 0;
      for (const gap of text.matchAll(/\n\s*\n/g)) {
        if (gap.index < start) continue;
        if (gap.index + gap[0].length > caret) break;
        start = gap.index + gap[0].length;
        paragraph++;
      }
      target = $('#letter').children[paragraph] || $('#letter').lastElementChild;
      if (document.body.classList.contains('keyboard') && !target.classList.contains('current')) {
        $('#letter .current')?.classList.remove('current');
        target.classList.add('current');
      }
    }
    const node = target.firstChild;
    if (!node) return target.getBoundingClientRect();
    const range = document.createRange();
    range.setStart(node, Math.max(0, Math.min(node.length, caret - start)));
    range.collapse(true);
    return range.getBoundingClientRect();
  }
  function followInBox(input, box) {
    if (box.scrollHeight <= box.clientHeight) return;
    const line = caretLine(input, box);
    const bounds = box.getBoundingClientRect();
    if (line.top >= bounds.top - 1 && line.bottom <= bounds.bottom + 1) return;
    const spacing = parseFloat(getComputedStyle(box).lineHeight);
    const row = Math.floor((line.top - bounds.top + box.scrollTop) / spacing);
    box.scrollTop = Math.max(0, row - 1) * spacing;
  }
  function followLine(input) {
    if (input.name === 'note' + index) return followInBox(input, $('.reverse span', prints[index]));
    if (small.matches && !textPreview()) return;
    const pane = small.matches ? $('.moment:not([hidden])') : $('.scene');
    const number = Number(input.name.slice(-1));
    if (document.body.classList.contains('keyboard')) {
      if (input.name.startsWith('message')) return followInBox(input, $('span', bubbles[number]));
      if (input.name.startsWith('promise')) return followInBox(input, promises[number]);
      if (input.name === 'closing') return followInBox(input, $('[data-line="closing"]'));
      if (input.name !== 'letter') return;
      // Keep whole lines of the active paragraph on the paper.
      const line = caretLine(input);
      const paragraph = $('#letter .current');
      const top = paragraph.getBoundingClientRect().top;
      const spacing = parseFloat(getComputedStyle(paragraph).lineHeight);
      const row = Math.floor((line.top - top + paragraph.scrollTop) / spacing);
      paragraph.scrollTop = Math.max(0, row - 1) * spacing;
      pane.scrollTop = 0;
      return;
    }
    if (pane.scrollHeight <= pane.clientHeight) return;
    const target = input.name.startsWith('message') ? bubbles[number] :
      input.name.startsWith('promise') ? promises[number] :
      input.name === 'closing' ? $('.signed') :
      input.name === 'from' ? $('.signed-by') : input.name === 'to' ? $('.greeting') : null;
    let line = target?.getBoundingClientRect();
    if (small.matches && input.name === 'letter') line = caretLine(input);
    else if (small.matches && line?.height > pane.clientHeight - 30 && input.tagName === 'TEXTAREA') {
      const text = input.name === 'closing' ? $('[data-line="closing"]') :
        input.name.startsWith('message') ? $('span', target) : target;
      line = caretLine(input, text);
    }
    if (!line) return;
    const bounds = pane.getBoundingClientRect();
    // Show the whole greeting while the current line still fits under it.
    if (input.name === 'letter' && line.bottom + pane.scrollTop <= bounds.bottom - 8) pane.scrollTop = 0;
    else if (line.bottom > bounds.bottom - 15) pane.scrollTop += line.bottom - bounds.bottom + 25;
    else if (line.top < bounds.top + 15) pane.scrollTop += line.top - bounds.top - 25;
  }

  function renderPhoto(i) {
    for (const input of all('[name]', slots[i])) input.placeholder = example(input.name);
    $('img', prints[i]).src = photoSrc(i);
    const thumbnail = $('img', thumbs[i]);
    if (files[i]?.url) thumbnail.src = files[i].url;
    else thumbnail.removeAttribute('src');
    $('img', prints[i]).alt = files[i] ? 'Photo ' + (i + 1) : sample.photos[sampleOrder[i]].alt;
    thumbs[i].classList.toggle('custom', !!files[i]);
    thumbs[i].setAttribute('aria-description', files[i] ? 'Your photo' : 'Empty photo slot');
    const label = (files[i] ? 'Change photo ' : 'Add photo to position ') + (i + 1);
    addButtons[i].title = label;
    addButtons[i].setAttribute('aria-label', label);
  }
  function updatePhotoControls() {
    const count = files.filter(Boolean).length;
    const remaining = files.length - count;
    $('#photo-count').textContent = count + ' of 3 photos added · ' +
      (remaining ? 'Add ' + remaining + ' more to continue' : 'Use + to change a photo');
    $('#pick').disabled = loadingPhoto || !remaining;
    $('#restore-photo').hidden = !files[index];
    $('#move-left').disabled = loadingPhoto || index === 0;
    $('#move-right').disabled = loadingPhoto || index === files.length - 1;
    for (const button of [...addButtons, $('#restore-photo'), $('#reset')]) button.disabled = loadingPhoto;
  }
  function flip(back) {
    reversed = back;
    prints[index].classList.toggle('turned', back);
    prints[index].setAttribute('aria-label', back ? 'Show photo ' + (index + 1) : 'Read note ' + (index + 1));
    $('#flip span').textContent = back ? 'See the front' : 'Read the back';
    if (back) $('.reverse span', prints[index]).scrollTop = 0;
  }
  function choose(i, back = false) {
    if (scene === 'photos') clearFieldError();
    index = (i + prints.length) % prints.length;
    prints.forEach((print, j) => {
      print.className = 'print ' + (j === index ? 'selected' : (j + 1) % prints.length === index ? 'before' : 'after');
      print.setAttribute('aria-label', 'Show photo ' + (j + 1));
      print.tabIndex = j === index ? 0 : -1;
      thumbs[j].setAttribute('aria-pressed', String(j === index));
      slots[j].hidden = j !== index;
    });
    updatePhotoControls();
    if (!loadingPhoto) $('#photo-status').textContent = '';
    flip(back);
    fitFields();
  }
  $('#flip').onclick = () => flip(!reversed);
  let startTouch, swipeAt = -Infinity;
  const stack = $('#stack');
  stack.addEventListener('touchstart', e => { startTouch = e.touches.length === 1 && e.touches[0]; }, { passive: true });
  stack.addEventListener('touchend', e => {
    if (!startTouch) return;
    const dx = e.changedTouches[0].clientX - startTouch.clientX;
    const dy = e.changedTouches[0].clientY - startTouch.clientY;
    if (Math.abs(dx) > Math.max(36, Math.abs(dy) * 1.4)) {
      swipeAt = performance.now();
      choose(index - Math.sign(dx));
    }
    startTouch = null;
  }, { passive: true });
  stack.addEventListener('click', e => {
    if (performance.now() - swipeAt < 300 && e.detail) e.stopPropagation();
  }, true);
  stack.onkeydown = e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      choose(index + (e.key === 'ArrowLeft' ? -1 : 1));
      prints[index].focus();
    }
  };

  // Keep files local. Draw a browser-decoded image into a fresh canvas to
  // remove metadata and bound the size of each photo before upload.
  async function preparePhoto(file) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw Error('Choose a JPEG, PNG or WebP photo.');
    const img = new Image();
    const url = URL.createObjectURL(file);
    try {
      img.src = url;
      await img.decode();
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = Math.min(side, 1200);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fffaf3';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side,
        0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .92));
      if (!blob) throw Error();
      return { id: 'local-' + crypto.randomUUID(), url: URL.createObjectURL(blob), blob };
    } catch {
      throw Error('Couldn’t read that photo. Try another image.');
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const picker = $('#photo-file'), photoStatus = $('#photo-status');
  let pickerStart;
  function openPicker(start) {
    if (loadingPhoto) return;
    pickerStart = start;
    picker.click();
  }
  // Only the position explicitly chosen with + may replace a personal photo.
  function targetsFrom(start) {
    return files.map((_, i) => (start + i) % files.length).filter(i => i === start || !files[i]);
  }
  $('#pick').onclick = () => openPicker(targetsFrom(index).find(i => !files[i]));
  picker.oncancel = () => { pickerStart = undefined; };
  picker.onchange = async () => {
    const selection = Array.from(picker.files);
    const start = pickerStart ?? index;
    pickerStart = undefined;
    picker.value = '';
    if (!selection.length || loadingPhoto) return;
    clearFieldError();
    const targets = targetsFrom(start);
    // Keep the picker's order and skip extras before decoding any images.
    const skipped = selection.length - targets.length;
    if (skipped > 0) selection.length = targets.length;
    loadingPhoto = true;
    photoStatus.removeAttribute('data-warning');
    updatePhotoControls();
    const previous = index;
    const added = [], errors = [];
    try {
      // Decode one at a time to avoid holding three full-resolution images on a phone.
      for (const [n, file] of selection.entries()) {
        const slot = targets[n];
        photoStatus.textContent = 'Preparing photo ' + (n + 1) + ' of ' + selection.length + '…';
        try {
          const next = await preparePhoto(file);
          discard(files[slot]);
          files[slot] = next;
          renderPhoto(slot);
          added.push(slot);
        } catch (error) {
          errors.push('Photo ' + (slot + 1) + ' is unchanged. ' + error.message);
        }
      }
      if (added.length) {
        if (index === previous) choose(added[0]);
        save();
      }
      if (skipped > 0) {
        const first = selection.length === 1 ? 'photo' : selection.length + ' photos';
        const extra = skipped === 1 ? '1 extra photo' : skipped + ' extra photos';
        const summary = errors.length ? '' : 'Added the first ' + first + '. ';
        errors.push(summary + 'Skipped ' + extra + '.');
      }
      photoStatus.toggleAttribute('data-warning', errors.length > 0);
      photoStatus.textContent = errors.join(' ');
      $('#order-status').textContent = added.length ? 'Updated photo positions ' + added.map(i => i + 1).join(', ') + '.' : '';
    } finally {
      loadingPhoto = false;
      updatePhotoControls();
    }
  };
  $('#restore-photo').onclick = () => {
    discard(files[index]);
    files[index] = null;
    renderPhoto(index);
    choose(index);
    $('#pick').focus();
    save();
  };

  function discard(file) {
    if (file?.id.startsWith('local-') && file.url) URL.revokeObjectURL(file.url);
  }

  function movePhoto(from, to) {
    if (loadingPhoto || from === to || !thumbs[to]) return;
    const album = files.map((file, i) => ({
      file, original: sampleOrder[i], title: field('title' + i).value, note: field('note' + i).value,
    }));
    album.splice(to, 0, album.splice(from, 1)[0]);
    album.forEach((photo, i) => {
      files[i] = photo.file;
      sampleOrder[i] = photo.original;
      field('title' + i).value = photo.title;
      field('note' + i).value = photo.note;
      for (const input of all('[name]', slots[i])) input.removeAttribute('aria-invalid');
      renderPhoto(i);
      renderText('title' + i);
    });
    $('#form-error').textContent = '';
    choose(to, from === index && reversed);
    thumbs[to].focus({ preventScroll: true });
    $('#order-status').textContent = 'Moved photo ' + (from + 1) + ' to position ' + (to + 1) + '.';
    save();
  }
  $('#move-left').onclick = () => movePhoto(index, index - 1);
  $('#move-right').onclick = () => movePhoto(index, index + 1);

  // Move the tiles visually during a horizontal drag, committing data only on drop.
  const strip = $('.picks');
  let drag = null, suppressClick = false;
  function endDrag(commit = false) {
    if (!drag) return;
    const { from, to, moving, id } = drag;
    drag = null;
    if (thumbs[from].hasPointerCapture(id)) thumbs[from].releasePointerCapture(id);
    if (!moving) return;
    suppressClick = true;
    strip.classList.remove('sorting');
    tiles[from].classList.remove('lifted');
    for (const tile of tiles) tile.style.removeProperty('transform');
    if (commit) movePhoto(from, to);
  }
  strip.addEventListener('pointerdown', e => {
    suppressClick = false;
    const thumb = e.target.closest('.photo-thumb');
    if (!e.isPrimary || e.button !== 0 || loadingPhoto || !thumb) return;
    const from = thumbs.indexOf(thumb);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from, to: from, moving: false };
    thumb.setPointerCapture(e.pointerId);
  });
  strip.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moving) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
      if (Math.abs(dx) <= Math.abs(dy) * 1.25) return endDrag();
      cancelPull();
      drag.moving = true;
      drag.step = tiles[1].offsetLeft - tiles[0].offsetLeft;
      strip.classList.add('sorting');
      tiles[drag.from].classList.add('lifted');
    }
    const { from, step } = drag;
    const offset = Math.max(-from * step, Math.min(dx, (tiles.length - 1 - from) * step));
    tiles[from].style.transform = 'translate(' + offset + 'px, -5px) rotate(-2deg) scale(1.04)';
    const to = from + Math.round(offset / step);
    if (to === drag.to) return;
    drag.to = to;
    tiles.forEach((tile, i) => {
      if (i === from) return;
      const shift = i > from && i <= to ? -1 : i < from && i >= to ? 1 : 0;
      tile.style.transform = 'translateX(' + shift * step + 'px)';
    });
  });
  strip.addEventListener('pointerup', e => { if (drag?.id === e.pointerId) endDrag(true); });
  strip.addEventListener('lostpointercapture', e => { if (drag?.id === e.pointerId) endDrag(); });
  strip.addEventListener('click', e => {
    // Ignore the click synthesised for this drag, even on a very quick drop.
    if (e.detail && suppressClick) e.stopPropagation();
  }, true);
  strip.addEventListener('keydown', e => {
    if (e.key === 'Escape') return endDrag();
    const from = thumbs.indexOf(e.target);
    if (from < 0 || !e.altKey || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    movePhoto(from, from + (e.key === 'ArrowLeft' ? -1 : 1));
  });
  window.addEventListener('resize', () => endDrag());

  // The sender uses buttons only. No editable field or device keyboard is needed.
  const songPicker = $('#song-file'), listen = $('#listen'), songError = $('#song-error');
  const player = new Audio();
  player.preload = 'none';
  player.volume = 0.28;
  player.loop = true;
  let song, musicTools, preparingSong = false, selectionVersion = 0;
  function renderSong() {
    $('#song-name').textContent = preparingSong ? 'Preparing your song…' : song ? song.name : 'Pichola · Original';
    $('#pick-song').textContent = song ? 'Change song' : 'Choose song';
    $('#pick-song').disabled = preparingSong;
    $('#original-song').hidden = !song;
    $('#original-song').disabled = preparingSong;
    listen.disabled = preparingSong || !!(song && !song.url);
    $('#preview').disabled = preparingSong;
  }
  function selectSong(next) {
    player.pause();
    discard(song);
    song = next;
    player.removeAttribute('src');
    player.load();
    playbackState();
    songError.textContent = '';
    renderSong();
  }
  function playbackState() {
    listen.classList.toggle('playing', !player.paused);
    const label = player.paused ? 'Play background music' : 'Pause background music';
    listen.setAttribute('aria-label', label);
    listen.title = label;
  }
  player.onplay = player.onpause = player.onended = playbackState;
  listen.onclick = async () => {
    if (!player.paused) return player.pause();
    songError.textContent = '';
    if (!player.src) player.src = song ? song.url : sample.music;
    try { await player.play(); }
    catch (error) {
      if (error.name !== 'AbortError') {
        const warning = scene === 'names' ? songError : $('#form-error');
        warning.textContent = 'Couldn’t play this song. Try again or choose another file under Names.';
        warning.scrollIntoView({ block: 'nearest' });
      }
    }
  };
  $('#pick-song').onclick = () => { player.pause(); songPicker.click(); };
  $('#original-song').onclick = () => {
    selectSong(null);
    save();
    $('#pick-song').focus();
  };
  songPicker.onchange = async () => {
    const file = songPicker.files[0];
    songPicker.value = '';
    if (!file || preparingSong) return;
    const version = ++selectionVersion;
    player.pause();
    songError.textContent = '';
    preparingSong = true;
    renderSong();
    try {
      const blob = await musicTools.prepare(file);
      if (version !== selectionVersion) return;
      selectSong({ id: 'local-' + crypto.randomUUID(), name: blob.name, url: URL.createObjectURL(blob), blob });
      save();
    } catch (error) {
      if (version === selectionVersion) songError.textContent = error.message || 'Try a different song.';
    } finally {
      if (version === selectionVersion) {
        preparingSong = false;
        renderSong();
      }
    }
  };
  function songReady() {
    if (!preparingSong && (!song || song.url)) return true;
    if (scene !== 'names') show('names', false);
    songError.textContent = preparingSong ? 'Wait for your song to finish preparing.' : 'Your song hasn’t loaded. Try again or choose another song.';
    songError.scrollIntoView({ block: 'nearest' });
    return false;
  }
  window.addEventListener('pagehide', () => player.pause());
  function revealPin(visible) {
    clearTimeout(maskTimer);
    showPin.setAttribute('aria-pressed', String(visible));
    pinDots.forEach((dot, i) => {
      dot.textContent = visible && pin[i] ? pin[i] : '';
    });
    if (visible) maskTimer = setTimeout(() => revealPin(false), 4000);
  }
  showPin.onclick = () => revealPin(showPin.getAttribute('aria-pressed') !== 'true');
  showPin.onblur = () => revealPin(false);
  window.addEventListener('blur', () => revealPin(false));
  document.addEventListener('visibilitychange', () => revealPin(false));

  function renderPin() {
    revealPin(false);
    const locked = pin.length === pinDots.length;
    $('[data-page="secure"]').classList.toggle('locked', locked);
    pinDots.forEach((dot, i) => dot.classList.toggle('filled', i < pin.length));
    showPin.hidden = !pin;
    $('#pin-count').textContent = locked ? 'PIN set. 4 of 4 digits entered.' : pin.length + ' of 4 digits entered.';
    const remaining = pinDots.length - pin.length;
    $('#pin-hint').textContent = locked ? 'PIN set. They’ll need it to open your gift.'
      : pin ? 'Enter ' + remaining + (remaining === 1 ? ' more digit.' : ' more digits.')
      : 'Choose a 4-digit PIN or skip this step.';
    $('#access-status').textContent = locked ? 'Share your PIN separately. It won’t be saved in this browser.'
      : pin ? 'Tap Clear, then choose “Skip to delivery”.'
      : 'Without a PIN, anyone with the link can open your gift.';
    for (const key of all('.pin-keys button')) {
      key.setAttribute('aria-disabled', String(key.value ? locked : !pin));
    }
  }
  $('.pin-keys').onclick = event => {
    const key = event.target.closest('button');
    if (!key || key.getAttribute('aria-disabled') === 'true') return;
    if (key.id === 'pin-clear') pin = '';
    else if (key.id === 'pin-delete') pin = pin.slice(0, -1);
    else pin += key.value;
    clearFieldError();
    $('#form-error').textContent = '';
    renderPin();
    updateNextLabel();
    save();
  };

  function updateNextLabel() {
    const deliveryLabel = scene === 'secure' && !pin ? 'Skip to delivery' : 'Continue to delivery';
    $('#next span').textContent = nextSteps[scene]?.label || deliveryLabel;
  }
  const navStep = page => page === 'advanced' ? 'letter' : page;
  const tabs = all('nav button');
  function markIncomplete(tab, incomplete) {
    tab.toggleAttribute('data-incomplete', incomplete);
    if (incomplete) tab.setAttribute('aria-description', 'Incomplete');
    else tab.removeAttribute('aria-description');
  }
  function show(page, focus = true) {
    // Move the control, keeping one uninterrupted audio element across sections.
    $(page === 'names' ? '.soundtrack' : '.preview-actions').prepend(listen);
    clearFieldError();
    endDrag();
    // Leave tab navigation open. Only mark sections the sender has left.
    const leaving = tabs.find(button => button.dataset.go === scene);
    if (focus && leaving && page !== scene) markIncomplete(leaving, !!firstMissing(scene));
    const entering = tabs.find(button => button.dataset.go === page);
    const incomplete = entering?.hasAttribute('data-incomplete');
    if (incomplete) markIncomplete(entering, false);
    if (page === 'secure' && scene !== 'secure') {
      secureBack = scene === 'advanced' ? 'advanced' : 'letter';
    }
    if (scene === 'secure') revealPin(false);
    scene = page;
    previewPane.hidden = scene === 'secure';
    scheduleFit();
    keyboardField = null;
    setFolded(false, false);
    form.scrollTop = 0;
    document.body.dataset.scene = page;
    document.body.classList.toggle('text-preview', textPreview());
    for (const panel of all('[data-page], [data-show]')) panel.hidden = (panel.dataset.page || panel.dataset.show) !== page;
    updatePreviewLabel();
    for (const button of tabs) {
      if (button.dataset.go === navStep(page)) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    }
    const current = pages.indexOf(page);
    $('#previous').hidden = current === 0;
    updateNextLabel();
    $('#form-error').textContent = '';
    if (!previewPane.hidden) {
      previewPane.scrollTop = 0;
      $('.moment:not([hidden])').scrollTop = 0;
    }
    fitFields();
    if (focus) {
      const heading = $('[data-page="' + page + '"] h1');
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      window.scrollTo(0, 0);
      const missing = incomplete && firstMissing(page);
      if (missing) reportField(missing, false);
    }
  }
  for (const button of all('[data-go]')) button.onclick = () => show(button.dataset.go);
  $('#previous').onclick = () => show(scene === 'secure' ? secureBack : pages[pages.indexOf(scene) - 1]);
  field('to').addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.isComposing || !value('to')) return;
    e.preventDefault();
    field('from').focus({ preventScroll: true });
  });
  form.addEventListener('selectionchange', e => {
    if (small.matches && e.target.matches('textarea') && document.activeElement === e.target) {
      followLine(e.target);
    }
  });
  form.addEventListener('focusin', e => {
    if (e.target.name === 'note' + index) flip(true);
    if (e.target.name === 'title' + index) flip(false);
    if (e.target.matches('input[name], textarea')) {
      if (scene === 'advanced') promises.forEach((p, i) => p.classList.toggle('current', e.target.name === 'promise' + i));
      scheduleFit();
      followLine(e.target);
    }
    if (e.target.name?.startsWith('message')) {
      const active = bubbles[Number(e.target.name.slice(-1))];
      bubbles.forEach(b => b.classList.toggle('current', b === active));
    }
  });
  // Feedback while writing must not take focus from the next field or
  // move a button between pointer-down and click.
  form.addEventListener('focusout', e => {
    const input = e.target;
    if (invalidField || !input.required || !unanswered(input) || e.relatedTarget?.closest('button')) return;
    requestAnimationFrame(() => {
      if (review.open || input === document.activeElement || !input.offsetWidth || !unanswered(input)) return;
      if (invalidField) return;
      reportField(input, false);
      // On short screens the new line can push the next field out of view.
      const active = document.activeElement;
      if (small.matches && active.matches('input[name], textarea')) fitWritingField(active);
    });
  });
  form.addEventListener('input', e => {
    const input = e.target;
    if (input === invalidField && !unanswered(input)) clearFieldError();
    if (!input.name) return;
    sampleFields.delete(sampleKey(input.name));
    syncOption(ownerOf(input));
    $('#form-error').textContent = '';
    grow(input);
    renderText(input.name);
    if (input.name === 'note' + index && !reversed) flip(true);
    followLine(input);
    // A new line can push the field under the keyboard without a resize.
    if (small.matches && input.tagName === 'TEXTAREA' && input === document.activeElement) {
      fitWritingField(input);
    }
    if (input.name === 'letter' && !small.matches) {
      const pane = $('.scene');
      pane.scrollTop = (pane.scrollHeight - pane.clientHeight) * input.selectionEnd / Math.max(1, input.value.length);
    }
    save();
  });
  // Scroll only the fields. The preview and navigation have their own space.
  function fitWritingField(input) {
    // Keep the error with the focused field, even when the keyboard opens.
    if (input === invalidField && !liveGift.inert &&
        fieldError.getBoundingClientRect().bottom - input.getBoundingClientRect().top > form.clientHeight - 24) {
      setFolded(true, false);
    }
    const area = form.getBoundingClientRect();
    const box = input.getBoundingClientRect();
    const bottom = input === invalidField ? fieldError.getBoundingClientRect().bottom : box.bottom;
    if (box.top < area.top + 12) form.scrollTop += box.top - area.top - 12;
    else if (bottom > area.bottom - 12) form.scrollTop += bottom - area.bottom + 12;
  }

  const workspace = $('.workspace'), previewPane = $('.scene'), previewWindow = $('.preview-window');
  const foldLabel = $('span', fold), wideLabel = $('.live.wide span');
  let pull = null, pullFrame = 0, autoFolded = false;
  function setFolded(folded, animate = true, automatic = false) {
    cancelAnimationFrame(pullFrame);
    pullFrame = 0;
    pull = null;
    autoFolded = automatic && (folded || document.body.classList.contains('keyboard'));
    document.body.classList.remove('pulling', 'pull-ready');
    previewWindow.style.removeProperty('grid-template-rows');
    previewWindow.style.removeProperty('--concealed');
    updatePreviewLabel();
    document.body.classList.toggle('snapping', animate);
    document.body.classList.toggle('folded', folded);
    fold.setAttribute('aria-expanded', String(!folded));
    liveGift.inert = folded;
    if (!folded && animate && !automatic) scheduleFit();
  }
  // A tap on the handle should leave the caret and software keyboard in place.
  fold.addEventListener('mousedown', e => e.preventDefault());
  fold.onclick = () => setFolded(!liveGift.inert);
  previewPane.addEventListener('transitionend', e => {
    if (e.propertyName === 'grid-template-rows' && !liveGift.inert && keyboardField) scheduleFit();
  });

  // A long text field, a zoomed page and the software keyboard keep their
  // native gestures. The handle still works while the keyboard is open.
  function canPull(target) {
    if (previewPane.hidden || !small.matches || (viewport?.scale || 1) !== 1) return false;
    return fold.contains(target) || !document.body.classList.contains('keyboard');
  }
  function scrollsInside(target, dy) {
    const inner = target.closest('textarea, .reverse span, .moment');
    if (!inner) return false;
    const remaining = dy > 0 ? inner.scrollHeight - inner.clientHeight - inner.scrollTop : inner.scrollTop;
    return remaining > 1;
  }
  function cancelPull() {
    if (pull?.dragging) setFolded(liveGift.inert, true, autoFolded);
    pull = null;
  }
  workspace.addEventListener('touchstart', e => {
    cancelPull();
    if (e.touches.length !== 1 || !canPull(e.target)) return;
    const point = e.touches[0];
    // Touch browsers enlarge input hit targets. A swipe just outside a field
    // belongs to the form even when the nearest textarea receives the event.
    const target = e.target.matches('textarea') ? document.elementFromPoint(point.clientX, point.clientY) : e.target;
    pull = { x: point.clientX, y: point.clientY, opening: liveGift.inert, fromForm: form.contains(e.target), target: target || e.target };
  }, { passive: true });
  function paintPull() {
    pullFrame = 0;
    const { height, start, dy, fromForm, top } = pull;
    const visible = Math.min(height, Math.max(0, start - dy));
    const fraction = visible / height;
    previewWindow.style.gridTemplateRows = fraction + 'fr';
    previewWindow.style.setProperty('--concealed', 1 - fraction);
    // Spend each pixel of travel once. Only the distance beyond the end of
    // the preview moves the field list, including on a long, continuous swipe.
    if (fromForm) {
      const remainder = dy - (start - visible);
      if (Math.abs(remainder) > .5 || pull.overflowed) {
        form.scrollTop = top + remainder;
        pull.overflowed = true;
      }
    }
  }
  function movePull(e) {
    if (!pull || e.touches.length !== 1) return;
    const dy = pull.y - e.touches[0].clientY;
    const dx = pull.x - e.touches[0].clientX;
    const distance = pull.opening ? -dy : dy;
    if (!pull.dragging) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < (pull.fromForm ? 5 : 10)) return;
      // Let the browser scroll normally in the other direction. Do not take
      // over a gesture that the browser has already started to scroll.
      if (distance <= Math.abs(dx) * 1.3 || (pull.fromForm && !e.cancelable) || scrollsInside(pull.target, dy)) {
        return cancelPull();
      }
      pull.height = Math.max(1, liveGift.getBoundingClientRect().height);
      pull.start = previewWindow.getBoundingClientRect().height;
      pull.top = form.scrollTop;
      pull.threshold = pull.fromForm ? Math.min(44, Math.max(26, pull.height * .14)) :
        Math.min(58, Math.max(28, pull.height * .18));
      pull.dragging = true;
      document.body.classList.add('pulling');
    }
    if (pull.fromForm && e.cancelable) e.preventDefault();
    pull.dy = dy;
    if (!pullFrame) pullFrame = requestAnimationFrame(paintPull);
    const ready = distance >= pull.threshold;
    if (pull.ready !== ready) {
      pull.ready = ready;
      document.body.classList.toggle('pull-ready', ready);
      if (!pull.fromForm) foldLabel.textContent = ready ? (pull.opening ? 'Release to open' : 'Release to close') : wideLabel.textContent;
    }
  }
  previewPane.addEventListener('touchmove', movePull, { passive: true });
  workspace.addEventListener('touchend', e => {
    if (!pull) return;
    // A viewport resize can suppress the click normally synthesised after a
    // tap. Handle it once here without blurring the field under the keyboard.
    if (fold.contains(e.target) && e.cancelable) {
      e.preventDefault();
      if (!pull.dragging) return fold.click();
    }
    if (!pull.dragging) return cancelPull();
    if (pullFrame) {
      cancelAnimationFrame(pullFrame);
      paintPull();
    }
    setFolded(pull.ready ? !pull.opening : pull.opening, true, pull.ready ? pull.fromForm : autoFolded);
  }, { passive: false });
  workspace.addEventListener('touchcancel', cancelPull);
  window.addEventListener('resize', cancelPull);
  workspace.addEventListener('wheel', e => {
    if (e.ctrlKey || Math.abs(e.deltaY) <= Math.max(3, Math.abs(e.deltaX))) return;
    if (liveGift.inert !== (e.deltaY > 0) && canPull(e.target) && !scrollsInside(e.target, e.deltaY)) {
      setFolded(e.deltaY > 0, true, form.contains(e.target));
    }
  }, { passive: true });

  // Mobile keyboards can shrink the outer viewport without resizing the frame.
  const viewport = parent.visualViewport;
  let fitFrame, fullHeight = viewport?.height || innerHeight, lastWidth = innerWidth;
  function scheduleFit() {
    cancelAnimationFrame(fitFrame);
    fitFrame = requestAnimationFrame(() => {
      let input = document.activeElement;
      const view = viewport;
      const height = view?.height || innerHeight;
      const editing = input?.matches('form input[name], form textarea');
      if (innerWidth !== lastWidth || (!editing && !keyboardField)) fullHeight = height;
      lastWidth = innerWidth;
      fullHeight = Math.max(fullHeight, height);
      const keyboard = small.matches && !!(editing || keyboardField) &&
        fullHeight - height > 100 && (!view || view.scale === 1);
      const keyboardChanged = keyboard !== document.body.classList.contains('keyboard');
      if (keyboardChanged) cancelPull();
      document.body.classList.toggle('keyboard', keyboard);
      // Only intercept a form swipe when the preview can move automatically.
      if (small.matches && !keyboard && !previewPane.hidden) form.addEventListener('touchmove', movePull, { passive: false });
      else form.removeEventListener('touchmove', movePull);
      // Bring back the compact live text for writing, then restore the extra
      // room on dismissal. A deliberate tap on the bar overrides this.
      if (keyboardChanged && autoFolded) setFolded(!keyboard, false, true);
      document.body.classList.toggle('short-keyboard', keyboard && height < 325);
      document.body.classList.toggle('compact', keyboard || (small.matches && height < 500));
      document.body.style.setProperty('--visible', height + 'px');
      document.body.style.setProperty('--pan', (view?.offsetTop || 0) + 'px');
      if (!small.matches) setFolded(false, false);
      fitFields();
      if (keyboard && editing) keyboardField = input;
      if (!keyboard && keyboardField) {
        if (input === document.body) input = keyboardField;
        keyboardField = null;
      }
      if (!small.matches || !input?.matches('form input[name], form textarea')) return;
      followLine(input);
      fitWritingField(input);
    });
  }
  window.addEventListener('resize', scheduleFit);
  const viewportEvents = new AbortController();
  viewport?.addEventListener('resize', scheduleFit, { signal: viewportEvents.signal });
  viewport?.addEventListener('scroll', scheduleFit, { signal: viewportEvents.signal });
  window.addEventListener('pagehide', () => viewportEvents.abort(), { once: true });
  scheduleFit();
  document.fonts.ready.then(fitFields);

  const unanswered = input => !input.validity.valid || (input.required && !input.value.trim());
  function photosReady() {
    if (loadingPhoto) $('#form-error').textContent = 'Please wait for the photo to finish loading.';
    return !loadingPhoto;
  }
  function clearFieldError() {
    if (!invalidField) return;
    invalidField.removeAttribute('aria-invalid');
    invalidField.removeAttribute('aria-errormessage');
    invalidField = null;
    fieldError.remove();
  }
  function firstMissing(section) {
    if (section === 'photos') {
      const slot = files.findIndex(file => !file?.url);
      if (slot !== -1) return addButtons[slot];
    }
    if (section === 'secure' && pin && !/^[0-9]{4}$/.test(pin)) return pinPad;
    return groups[section].find(unanswered);
  }

  function fieldMessage(input) {
    if (input === pinPad) return 'Enter all 4 digits to set your PIN.';
    const photo = addButtons.indexOf(input);
    if (photo >= 0) return files[photo]
      ? 'Photo ' + (photo + 1) + ' is still loading. Wait a moment or choose another photo.'
      : 'Add your own photo in slot ' + (photo + 1) + '. All three photos are required.';
    const number = Number(input.name.slice(-1)) + 1;
    return input.name === 'to' ? 'Enter their name.' :
      input.name === 'from' ? 'Enter your name.' :
      input.name === 'letter' ? 'Write your letter or use the sample letter.' :
      input.name.startsWith('message') ? 'Write message ' + number + ' or use the sample messages.' :
      input.name.startsWith('title') ? 'Add a caption for photo ' + number + '.' :
      'Add a note for the back of photo ' + number + '.';
  }

  function reportField(input, focus = true) {
    const page = ownerOf(input);
    if (page !== scene) show(page, false);
    clearFieldError();
    const photo = addButtons.indexOf(input);
    if (input === pinPad) {
      pinPad.before(fieldError);
    } else if (photo >= 0) {
      choose(photo);
      $('.picks').after(fieldError);
    } else {
      if (page === 'photos' && (focus || !input.offsetWidth)) {
        choose(Number(input.name.slice(-1)), input.name.startsWith('note'));
      }
      (input.closest('label') || input).after(fieldError);
    }
    invalidField = input;
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-errormessage', fieldError.id);
    fieldError.textContent = fieldMessage(input);
    if (focus) {
      input.focus({ preventScroll: true });
      input.scrollIntoView({ block: 'center' });
      if (small.matches) fitWritingField(input);
    } else if (document.activeElement.matches('h1')) {
      fieldError.scrollIntoView({ block: 'nearest' });
      if (small.matches) fitWritingField(input);
    }
  }

  function valid(page) {
    if (!photosReady() || ((!page || page === 'names') && !songReady())) return false;
    for (const section of page ? [page] : pages) {
      const missing = firstMissing(section);
      if (missing) {
        reportField(missing);
        return false;
      }
    }
    return true;
  }
  form.onsubmit = e => {
    e.preventDefault();
    if (!nextSteps[scene]) return deliver();
    if (valid(scene)) show(nextSteps[scene].page);
  };

  function giftData() {
    return {
      ...sample, music: song ? song.url : sample.music, to: previewValue('to'), from: previewValue('from'),
      messages: sample.messages.map(([time], i) => [time, previewValue('message' + i)]),
      photos: sampleOrder.map((id, i) => ({
        src: photoSrc(i), alt: files[i] ? previewValue('title' + i) : sample.photos[id].alt,
        title: previewValue('title' + i), note: previewValue('note' + i),
      })),
      letter: previewValue('letter').split(/\n\s*\n/),
      promises: sample.promises.map((_, i) => previewValue('promise' + i)), closing: previewValue('closing'),
    };
  }
  const review = $('#review'), frame = $('iframe');

  function preview() {
    if (!photosReady() || !songReady()) return;
    player.pause();
    const pending = files.findIndex(file => file && !file.url);
    if (pending !== -1) return reportField(addButtons[pending]);
    revealPin(false);
    frame.evening = giftData();
    frame.src = 'scene.html';
    review.showModal();
  }
  $('#preview').onclick = preview;
  $('#edit-again').onclick = () => {
    review.close();
    const missing = firstMissing(scene);
    if (missing) reportField(missing);
  };
  review.onclose = () => {
    frame.removeAttribute('src');
    delete frame.evening;
  };
  const status = $('#saved');
  let updateDraft, continueToDelivery;
  $('#continue').onclick = deliver;
  function deliver() {
    if (review.open) review.close();
    if (!valid()) return;
    // Resolve optional lines only at handoff. Keep the v2 payload complete
    // and mark just the defaults so Back to editing preserves personal lines.
    applySamples('advanced', true);
    player.pause();
    continueToDelivery();
  }

  // The website owns the per-order draft and private uploads. Send only newly
  // selected blobs, never the full album on every keystroke.
  function save() {
    if (!updateDraft) return;
    const list = (prefix, count) => Array.from({ length: count }, (_, i) => field(prefix + i).value);
    const added = [...files, song].filter(file => file?.blob);
    updateDraft({
      recipient: field('to').value, sender: field('from').value, message: field('letter').value,
      messages: list('message', 5), captions: list('title', 3), notes: list('note', 3),
      promises: list('promise', 3), finalMessage: field('closing').value, pin,
      musicIds: song ? [song.id] : [], musicNames: song ? [song.name] : [],
      photos: files.map(file => file?.id || ''), sampleOrder: [...sampleOrder], sampleFields: [...sampleFields],
    }, added.map(({ id, blob }) => ({ id, blob })));
    for (const file of added) delete file.blob;
  }

  function restore(draft, local = {}, urls = {}) {
    for (const tab of tabs) markIncomplete(tab, false);
    ++selectionVersion;
    preparingSong = false;
    const songId = draft?.musicIds?.[0];
    selectSong(songId ? {
      id: songId, name: draft.musicNames?.[0] || 'Your song',
      url: local[songId] ? URL.createObjectURL(local[songId]) : urls[songId] || '',
    } : null);
    pin = draft?.pin || '';
    renderPin();
    const order = draft?.sampleOrder;
    const validOrder = Array.isArray(order) && order.length === files.length && files.every((_, i) => order.includes(i));
    files.forEach((file, i) => {
      discard(file);
      sampleOrder[i] = validOrder ? order[i] : i;
      const id = draft?.photos[i];
      files[i] = id ? { id, url: local[id] ? URL.createObjectURL(local[id]) : urls[id] || '' } : null;
      renderPhoto(i);
    });
    const values = { to: draft?.recipient, from: draft?.sender, letter: draft?.message, closing: draft?.finalMessage };
    for (const [name, group] of Object.entries({ message: 'messages', title: 'captions', note: 'notes', promise: 'promises' })) {
      draft?.[group]?.forEach((v, i) => { values[name + i] = v; });
    }
    sampleFields.clear();
    for (const page of Object.keys(options)) {
      for (const input of groups[page]) {
        input.removeAttribute('aria-invalid');
        input.value = values[input.name] || '';
        const key = sampleKey(input.name);
        if (draft?.sampleFields?.includes(key) && input.value === original[key]) sampleFields.add(key);
      }
      syncOption(page);
    }
    renderText();
    choose(0);
    show('names', false);
  }
  all('svg').forEach(icon => icon.setAttribute('aria-hidden', 'true'));
  window.eveningEditor = {
    open(draft, local, urls, change, next, music, exit) {
      const leave = $('#save-exit');
      leave.hidden = !exit;
      leave.onclick = () => {
        if (loadingPhoto || preparingSong) {
          $('#form-error').textContent = 'Wait for your files to finish loading, then save again.';
          return;
        }
        exit();
      };
      musicTools = music;
      songPicker.accept = music.accept;
      $('#song-types').textContent = music.hint;
      updateDraft = change;
      continueToDelivery = next;
      restore(draft, local, urls);
      workspace.inert = false;
    },
    sync(urls, label, error) {
      status.textContent = label;
      if (song && !song.id.startsWith('local-') && urls[song.id] && urls[song.id] !== song.url) {
        selectSong({ ...song, url: urls[song.id] });
      }
      if (error) {
        review.close();
        $('#form-error').textContent = error;
      }
      files.forEach((file, i) => {
        if (file && !file.id.startsWith('local-') && urls[file.id] && urls[file.id] !== file.url) {
          file.url = urls[file.id];
          if (invalidField === addButtons[i]) clearFieldError();
          renderPhoto(i);
        }
      });
    },
  };
  const restart = $('#restart');
  $('#reset').onclick = () => restart.showModal();
  $('#restart .subtle').onclick = () => restart.close();
  $('#clear').onclick = () => {
    restart.close();
    restore();
    save();
    show('names');
  };
})();
