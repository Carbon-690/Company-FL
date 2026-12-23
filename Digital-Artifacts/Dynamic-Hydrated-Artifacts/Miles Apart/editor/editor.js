(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const form = $('form');
  const sample = window.gift;
  const pinPad = $('#gift-lock');
  const pinDots = all('.pin-dots span');
  const showPin = $('#show-pin');
  let pin = '', maskTimer;
  const pages = all('[data-page]').map(page => page.dataset.page);
  const addPin = { label: 'Secure your gift', page: 'secure' };
  const nextSteps = {
    names: { label: 'Your chat', page: 'messages' },
    messages: { label: 'Choose photos', page: 'photos' },
    photos: { label: 'When we meet', page: 'plans' },
    plans: { label: 'Write a letter', page: 'letter' },
    letter: addPin,
  };
  const fieldError = document.createElement('p');
  fieldError.id = 'field-error';
  fieldError.setAttribute('role', 'alert');
  let invalidField;
  let scene = 'names', index = 0, reversed = false;
  const fold = $('#fold'), liveGift = $('#live-gift');
  let keyboardField = null;
  const field = name => form.elements.namedItem(name);
  const value = name => field(name).value.trim();
  const small = matchMedia('(max-width: 820px)');
  const textPreview = () => ['messages', 'letter', 'plans'].includes(scene);
  const moment = $('#moment');
  const sampleFields = new Set();
  // Preserve the wording of older drafts without asking new buyers to edit it.
  let heading, finalMessage;
  const examples = {
    to: sample.to, from: sample.from, daysUntil: '46', daysTogether: '1762',
    letter: [sample.greeting, ...sample.paragraphs].join('\n\n'),
  };
  const put = (parent, tag, text = '', style = '') => {
    const el = document.createElement(tag);
    el.className = style;
    el.textContent = text;
    parent.append(el);
    return el;
  };
  const action = (parent, text, click, style = '') => {
    const b = put(parent, 'button', text, style);
    b.type = 'button';
    b.onclick = click;
    return b;
  };
  for (const input of all('[name]', form)) input.placeholder = examples[input.name];
  const fields = page => all('[data-page="' + page + '"] [name]');
  const group = page => $('[data-page="' + page + '"] .sample-option input');
  const preview = key => value(key) || examples[key];
  const plans = () => fields('plans').map(input => input.value);
  function showPlans(lines) {
    const list = $('#vows');
    list.replaceChildren();
    lines.forEach((line, i) => {
      const row = put(list, 'div');
      const label = put(row, 'label', 'Plan ' + (i + 1));
      const remove = action(row, 'Remove', () => {
        const remaining = plans();
        remaining.splice(i, 1);
        showPlans(remaining);
        changed();
        field('plan' + Math.min(i, remaining.length - 1)).focus();
      });
      remove.hidden = lines.length === 1;
      remove.setAttribute('aria-label', 'Remove plan ' + (i + 1));
      const input = put(row, 'textarea');
      label.htmlFor = input.id = input.name = 'plan' + i;
      input.rows = 2;
      input.maxLength = 100;
      input.required = true;
      input.placeholder = 'What would you do together?';
      input.value = line;
    });
    $('#add-plan').hidden = lines.length >= 5;
    $('#plan-status').textContent = lines.length + ' of 5 plans';
  }
  $('#add-plan').onclick = () => {
    const lines = plans();
    if (lines.length >= 5) return;
    showPlans([...lines, '']);
    changed();
    field('plan' + lines.length).focus();
  };
  let cards = [], attachment, onUpdate, onContinue, replacing, pending = false;
  const illustration = id => sample.memories.find(m => 'art:' + m.scene === id);
  const uploadSamples = [
    { title: 'Just us', note: 'I wish I could step back into this picture with you.' },
    { title: 'That smile', note: 'This is the one I look at when I miss you most.' },
    { title: 'My favourite place', note: 'Anywhere feels like home when you’re next to me.' },
    { title: 'One more minute', note: 'I’d have stayed a little longer if I could.' },
    { title: 'To be continued', note: 'Let’s take another one when we meet.' },
  ];
  const fallback = i => illustration(cards[i]?.id) || (cards[i] ? uploadSamples[i] : sample.memories[0]);
  function syncSamples(page) {
    const box = group(page);
    if (!box) return;
    const inputs = fields(page);
    const blank = inputs.some(input => !input.value.trim());
    const used = inputs.some(input => sampleFields.has(input.name));
    box.checked = used && !blank;
    box.disabled = !inputs.length || (!blank && !used);
  }
  for (const page of pages) {
    const box = group(page);
    if (!box) continue;
    box.onchange = () => {
      for (const input of fields(page)) {
        if (box.checked && !input.value.trim()) {
          input.value = input.placeholder;
          sampleFields.add(input.name);
        } else if (!box.checked && sampleFields.delete(input.name)) input.value = '';
      }
      changed();
    };
  }

  function cardText(i, key) {
    if (!cards.length) return sample.memories[0][key];
    return cards[i][key].trim() || (key === 'title' ? '[Your caption]' : '[Your note]');
  }
  function image(parent, card, i) {
    if (card?.url) {
      const photo = put(parent, 'img', '', 'image');
      photo.src = card.url;
      photo.alt = '';
    } else if (!card || illustration(card.id)) {
      const el = parent.tagName === 'BUTTON' && parent.classList.contains('photo-thumb') ? parent : put(parent, 'div', '', 'image');
      el.classList.add('illustration', fallback(i).scene);
    } else put(parent, 'span', 'Loading…');
  }
  function render() {
    $('#count').textContent = field('letter').value.length + ' / 3,000';
    const label = scene === 'photos' && !cards.length ? 'Sample preview' : 'Live preview';
    if (wideLabel.textContent !== label) {
      wideLabel.textContent = label;
      updatePreviewLabel();
    }
    const scroll = moment.scrollTop;
    moment.replaceChildren();
    if (scene === 'names') {
      put(moment, 'p', 'For ' + preview('to') + ' ♡', 'dedication');
      put(moment, 'h2', heading);
      put(moment, 'div', '', 'portrait');
      const counter = put(moment, 'div', '', 'counter');
      for (const [key, label] of [['daysUntil','until we meet'], ['daysTogether','of loving you']]) {
        const n = Number(preview(key));
        const cell = put(counter, 'span');
        if (n === 0 && key === 'daysUntil') {
          put(cell, 'b', 'Today');
          cell.append('we meet!');
          continue;
        }
        put(cell, 'b', Number.isInteger(n) ? n.toLocaleString('en-IN') : '—');
        cell.append((n === 1 ? 'day ' : 'days ') + label);
      }
    } else if (scene === 'messages') {
      const chat = put(moment, 'div', '', 'chat');
      put(chat, 'b', preview('from') + ' ♡');
      const file = put(chat, 'div', '', 'file');
      if (attachment?.url && attachment.type !== 'application/pdf') {
        const img = put(file, 'img');
        img.alt = 'Chat attachment';
        img.src = attachment.url;
      }
      put(file, 'b', attachment ? attachment.type === 'application/pdf' ? 'PDF · ' + attachment.name : 'For you' : 'Train ticket');
      put(file, 'span', preview('from') + '  ♡  ' + preview('to'));
      put(chat, 'p', finalMessage, 'line');
    } else if (scene === 'photos') {
      const flip = () => { reversed = !reversed; render(); $('.memory').focus({preventScroll:true}); };
      const card = action(moment, '', flip, 'memory' + (reversed ? ' back' : ''));
      if (!reversed) image(card, cards[index], index);
      const key = reversed ? 'note' : 'title';
      put(card, 'span', cardText(index, key));
      action(moment, reversed ? 'See the front' : 'Read the back', flip).id = 'flip';
    } else if (scene === 'letter') {
      put(moment, 'article', preview('letter') + '\n\n— ' + preview('from'), 'letter');
    } else if (scene === 'plans') {
      put(moment, 'h2', 'When we meet…');
      const list = put(moment, 'div', '', 'plans');
      plans().forEach((plan, i) => put(list, 'p', plan.trim() || '[Add a plan]', document.activeElement === field('plan' + i) ? 'current' : ''));
    }
    moment.scrollTop = scroll;
    if (scene === 'letter' && document.activeElement === field('letter')) followLine(field('letter'));
    if (scene === 'plans' && $('.current', moment)) $('.current', moment).scrollIntoView({block:'nearest'});
  }
  const artDialog = $('#art-dialog');
  const pickArt = $('#pick-art');
  pickArt.onclick = () => artDialog.showModal();
  $('#close-art').onclick = () => artDialog.close();

  // Keep gaps in the editor only. Drafts and gifts contain actual pictures in display order.
  let positions = [], requestedSlot;
  const cardLabel = i => (illustration(cards[i].id) ? 'Illustration ' : 'Photo ') + (positions[i] + 1);
  function addCards(items, start = 0) {
    const free = [0,1,2,3,4].filter(slot => !positions.includes(slot));
    // Include the tapped box while preserving the file picker's order.
    const slots = free.slice(0, items.length);
    if (free.indexOf(start) >= items.length) slots[slots.length - 1] = start;
    items.forEach((card, n) => {
      const slot = slots[n];
      const at = positions.filter(pos => pos < slot).length;
      positions.splice(at, 0, slot);
      cards.splice(at, 0, card);
    });
    index = cards.indexOf(items[0]);
  }
  function select(i, back = false) {
    index = i;
    reversed = back;
    all('.photo-thumb').forEach((b,j) => b.setAttribute('aria-pressed', String(i === j)));
    all('#photo-fields > div').forEach((el,j) => el.hidden = i !== j);
    $('#move-left').disabled = pending || !i;
    $('#move-right').disabled = pending || i >= cards.length - 1;
    const label = cards.length ? cardLabel(i) : '';
    $('#order-tip').textContent = label;
    $('#replace-photo').setAttribute('aria-label', 'Replace ' + label.toLowerCase() + ' with a photo');
    $('#restore-photo').setAttribute('aria-label', 'Remove ' + label.toLowerCase());
    render();
  }
  function album() {
    for (const key of sampleFields) if (/^(note|title)[0-4]$/.test(key)) sampleFields.delete(key);
    const strip = $('.picks'), box = $('#photo-fields'), options = $('#art-picks');
    strip.replaceChildren();
    box.replaceChildren();
    options.replaceChildren();
    strip.style.setProperty('--slots', Math.max(3, cards.length));
    $('#album-label').hidden = cards.length < 3;
    $('.photo-actions').hidden = cards.length === 5;
    $('#photo-count').textContent = cards.length < 3
      ? cards.length + ' of 3 ' + (cards.some(c => illustration(c.id)) ? 'pictures' : 'photos') +
        ' added · Add ' + (3 - cards.length) + ' more to continue'
      : cards.length + ' of 5 added';
    for (const m of sample.memories) {
      const id = 'art:' + m.scene;
      const b = action(options, '', () => {
        if (pending || cards.length >= 5) return;
        artDialog.close();
        clearPhotoStatus();
        addCards([{id, title:'', note:''}]);
        album();
        changed();
        all('.photo-thumb')[index].focus();
        $('#order-status').textContent = m.title + ' added at position ' + (positions[index] + 1) + '.';
      });
      const chosen = cards.some(c => c.id === id);
      put(b, 'span', '', 'illustration ' + m.scene);
      put(b, 'span', m.title);
      b.setAttribute('aria-label', (chosen ? 'Already in your gift · ' : 'Add illustration · ') + m.title);
      b.classList.toggle('chosen', chosen);
      b.disabled = chosen || cards.length >= 5 || pending;
    }
    cards.forEach((card,i) => {
      const b = action(strip, '', () => {
        clearPhotoStatus();
        select(i);
        if (small.matches) field('title' + i).scrollIntoView({block:'nearest'});
      }, 'photo-thumb custom');
      b.setAttribute('aria-label', cardLabel(i));
      image(b,card,i);
      put(b,'span', String(positions[i]+1));
      b.draggable = true;
      b.disabled = pending;
      b.ondragstart = e => e.dataTransfer.setData('text/plain', String(i));
      b.ondragover = e => e.preventDefault();
      b.ondrop = e => {
        e.preventDefault();
        const from = e.dataTransfer.getData('text/plain');
        if (/^[0-4]$/.test(from)) move(Number(from),i);
      };
      const slot = put(box, 'div');
      for (const [key, label, max] of [['title','Caption',32], ['note','On the back',140]]) {
        const input = put(put(slot,'label',label + ' · ' + (positions[i]+1)), key === 'title' ? 'input' : 'textarea');
        input.name = key + i;
        input.required = true;
        input.maxLength = max;
        if (key === 'note') input.rows = 3;
        input.placeholder = fallback(i)[key];
        input.value = card[key];
        if (card[key + 'Sample']) sampleFields.add(input.name);
        else sampleFields.delete(input.name);
        input.onfocus = () => select(i, key === 'note');
      }
    });
    for (let slot = 0; slot < 3; slot++) {
      if (positions.includes(slot)) continue;
      const b = action(strip, '', () => addPhotos(slot), 'empty-photo');
      b.setAttribute('aria-label', 'Add photo ' + (slot + 1));
      put(b, 'span', String(slot + 1));
      b.disabled = pending;
      strip.insertBefore(b, strip.children[slot]);
    }
    $('#pick').disabled = cards.length >= 5 || pending;
    pickArt.disabled = pending || !$('#art-picks button:enabled');
    $('#photo-tools').hidden = group('photos').parentElement.hidden = !cards.length;
    select(Math.max(0,Math.min(index,cards.length-1)));
    syncSamples('photos');
  }
  function move(from,to) {
    if (pending || !cards[from] || !cards[to]) return;
    clearPhotoStatus();
    cards.splice(to, 0, ...cards.splice(from,1));
    index = to;
    album();
    changed();
    all('.photo-thumb')[index].focus({preventScroll:true});
    $('#order-status').textContent = 'Moved to position ' + (positions[index] + 1) + '.';
  }
  $('#move-left').onclick = () => move(index,index-1);
  $('#move-right').onclick = () => move(index,index+1);
  $('#restore-photo').onclick = () => {
    if (pending) return;
    clearPhotoStatus();
    const removed = cardLabel(index);
    discard(cards.splice(index,1)[0]);
    positions.splice(index,1);
    if (cards.length >= 3) positions = cards.map((_,i) => i);
    album();
    changed();
    (all('.photo-thumb')[index] || $('#pick')).focus();
    $('#order-status').textContent = removed + ' removed.';
  };
  function discard(item) {
    if (item?.id.startsWith('local-') && item.url) URL.revokeObjectURL(item.url);
  }
  const picker = $('#photo-file'), upload = $('#attachment-file'), status = $('#photo-status');
  function clearPhotoStatus() {
    status.textContent = '';
    status.removeAttribute('data-warning');
  }
  function setPending(busy) {
    pending = busy;
    for (const b of all('#attach, #remove-file, #photo-tools button, .picks button')) b.disabled = busy;
    for (const b of all('#art-picks button')) b.disabled = busy || cards.length >= 5 || b.classList.contains('chosen');
    $('#pick').disabled = busy || cards.length >= 5;
    pickArt.disabled = busy || !$('#art-picks button:enabled');
    $('#move-left').disabled = busy || !index;
    $('#move-right').disabled = busy || index >= cards.length - 1;
  }
  function addPhotos(slot) {
    requestedSlot = slot;
    replacing = null;
    picker.multiple = true;
    picker.click();
  }
  $('#pick').onclick = () => addPhotos();
  $('#replace-photo').onclick = () => { replacing = cards[index]; picker.multiple = false; picker.click(); };
  picker.onchange = async () => {
    const selected = Array.from(picker.files);
    if (!selected.length || pending) return;
    clearFieldError();
    const target = replacing;
    const limit = target ? 1 : 5 - cards.length;
    const incoming = [], warnings = new Set();
    let failed = 0;
    clearPhotoStatus();
    setPending(true);
    try {
      for (const [i, file] of selected.entries()) {
        if (incoming.length === limit) {
          warnings.add('Maximum 5 photos. Skipped ' + (selected.length - i) + ' extra.');
          break;
        }
        status.textContent = 'Preparing photo ' + (i + 1) + ' of ' + selected.length + '…';
        try {
          incoming.push(await preparePhoto(file));
        } catch (error) {
          failed++;
          warnings.add(error.message);
        }
      }
      if (target && incoming.length) {
        discard(target);
        Object.assign(target, incoming[0]);
        index = cards.indexOf(target);
      } else if (incoming.length) {
        addCards(incoming.map(photo => ({...photo, title:'', note:''})), requestedSlot);
      }
    } finally {
      picker.value = '';
      replacing = requestedSlot = null;
      setPending(false);
    }
    if (incoming.length) {
      album();
      changed();
      if (scene === 'photos') all('.photo-thumb')[index].focus();
    }
    if (failed && target) warnings.add('Your original photo is still here.');
    status.textContent = failed && incoming.length
      ? incoming.length + (incoming.length === 1 ? ' photo added. ' : ' photos added. ') +
        'Skipped ' + failed + (failed === 1 ? ' unreadable file.' : ' unreadable files.') +
        (selected.length > incoming.length + failed ? ' Album full. Extra files skipped.' : '')
      : [...warnings].join(' ');
    status.toggleAttribute('data-warning', !!warnings.size);
    if (warnings.size) status.scrollIntoView({block:'nearest'});
  };
  $('#attach').onclick = () => upload.click();
  function showAttachment() {
    $('#attachment-name').textContent = attachment?.name || 'Gift ticket';
    $('#remove-file').hidden = !attachment;
    $('#attach').textContent = attachment ? 'Change file' : 'Choose file';
  }
  $('#remove-file').onclick = () => {
    discard(attachment);
    attachment = null;
    $('#attachment-error').textContent = '';
    showAttachment();
    changed();
  };
  // Read provider-backed files before consulting size or clearing the gallery
  // picker. A changing Android file handle can otherwise fail during decode.
  async function copyPickedFile(file, attachment = false) {
    const reader = file.stream().getReader();
    const chunks = [];
    let size = 0;
    try {
      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (attachment && size > 10485760) throw Error('Choose a file up to 10 MB.');
        chunks.push(value);
      }
    } finally {
      await reader.cancel().catch(() => {});
      reader.releaseLock();
    }
    if (!size) throw Error('That file is empty. Choose another file.');
    return new Blob(chunks, {type:file.type});
  }
  const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];
  upload.onchange = async () => {
    const file = upload.files[0];
    if (!file || pending) return;
    setPending(true);
    const error = $('#attachment-error');
    error.textContent = '';
    let url;
    try {
      if (![...imageTypes, 'application/pdf'].includes(file.type)) throw Error('Choose a JPG, PNG, WebP or PDF.');
      const blob = await copyPickedFile(file, true);
      url = URL.createObjectURL(blob);
      if (blob.type === 'application/pdf') {
        if (await blob.slice(0,5).text() !== '%PDF-') throw Error('Choose a valid PDF.');
      } else {
        const img = new Image();
        img.src = url;
        await img.decode();
      }
      discard(attachment);
      attachment = {id:'local-' + crypto.randomUUID(), name:file.name.slice(-150), type:blob.type, url, blob};
      showAttachment();
      changed();
    } catch (e) {
      if (url) URL.revokeObjectURL(url);
      error.textContent = e instanceof DOMException ? 'Couldn’t read that file. Try another.' : e.message;
    } finally {
      upload.value = '';
      setPending(false);
    }
  };
  async function preparePhoto(file) {
    if (!imageTypes.includes(file.type)) throw Error('Choose a JPEG, PNG or WebP photo.');
    const img = new Image();
    let url;
    try {
      url = URL.createObjectURL(await copyPickedFile(file));
      img.src = url;
      await img.decode();
      // Match the recipient's 1.09:1 print without an intermediate square crop.
      const width = Math.min(img.naturalWidth, img.naturalHeight * 1.09);
      const height = width / 1.09;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(Math.min(width, 1200));
      canvas.height = Math.max(1, Math.round(canvas.width / 1.09));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fffaf3';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, (img.naturalWidth - width) / 2, (img.naturalHeight - height) / 2, width, height,
        0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .92));
      if (!blob) throw Error();
      return { id: 'local-' + crypto.randomUUID(), url: URL.createObjectURL(blob), blob };
    } catch {
      throw Error('Couldn’t read that photo. Try another image.');
    } finally {
      if (url) URL.revokeObjectURL(url);
    }
  }
  const songPicker = $('#song-file'), listen = $('#listen'), songError = $('#song-error');
  const player = new Audio();
  player.preload = 'none';
  player.volume = 0.28;
  player.loop = true;
  let song, musicTools, preparingSong = false, selectionVersion = 0;
  function renderSong() {
    $('#song-name').textContent = preparingSong ? 'Preparing your song…' : song ? song.name : 'Original piano';
    $('#pick-song').textContent = song ? 'Change song' : 'Choose song';
    $('#pick-song').disabled = preparingSong;
    $('#original-song').hidden = !song;
    $('#original-song').disabled = preparingSong;
    listen.disabled = preparingSong || !!(song && !song.url);
    $('#preview').disabled = preparingSong;
  }
  function selectSong(next) {
    stopMusic();
    discard(song);
    song = next;
    player.removeAttribute('src');
    player.load();
    playbackState();
    songError.textContent = '';
    renderSong();
  }
  let pianoPlaying = false, pianoStarted = false;
  function stopMusic() {
    player.pause();
    if (pianoPlaying) sounds.toggle();
    pianoPlaying = false;
    playbackState();
  }
  function playbackState() {
    listen.classList.toggle('playing', pianoPlaying || !player.paused);
    const label = !pianoPlaying && player.paused ? 'Play background music' : 'Pause background music';
    listen.setAttribute('aria-label', label);
    listen.title = label;
  }
  player.onplay = player.onpause = player.onended = playbackState;
  listen.onclick = () => {
    if (pianoPlaying || !player.paused) return stopMusic();
    if (!song) {
      if (pianoStarted) sounds.toggle();
      else sounds.start();
      pianoPlaying = pianoStarted = true;
      playbackState();
      return;
    }
    void playUploadedSong();
  };
  async function playUploadedSong() {
    const track = song;
    songError.textContent = '';
    if (!player.src) player.src = track.url;
    try { await player.play(); }
    catch (error) {
      if (song === track && error.name !== 'AbortError') {
        const warning = scene === 'names' ? songError : $('#form-error');
        warning.textContent = error.name === 'NotAllowedError'
          ? 'Tap the music button at the top to play your song.'
          : 'Couldn’t play this song. Try again or choose another file under Names.';
        warning.scrollIntoView({ block: 'nearest' });
      }
    }
  }
  $('#pick-song').onclick = () => { stopMusic(); songPicker.click(); };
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
    stopMusic();
    songError.textContent = '';
    preparingSong = true;
    renderSong();
    try {
      const blob = await musicTools.prepare(file);
      if (version !== selectionVersion) return;
      selectSong({ id: 'local-' + crypto.randomUUID(), name: blob.name, url: URL.createObjectURL(blob), blob });
      void playUploadedSong();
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

  function clearFieldError() {
    if (!invalidField) return;
    invalidField.removeAttribute('aria-invalid');
    invalidField.removeAttribute('aria-errormessage');
    invalidField = null;
    fieldError.remove();
  }
  const review = $('#review'), frame = $('iframe');
  function updatePreviewLabel() { foldLabel.textContent = wideLabel.textContent; }
  function followLine(input) {
    if (input.name === 'letter') {
      const pos = input.selectionStart / Math.max(1,input.value.length);
      const panel = small.matches ? moment : previewPane;
      panel.scrollTop = pos * (panel.scrollHeight - panel.clientHeight);
    }
  }
  function changed() {
    clearFieldError();
    $('#form-error').textContent = '';
    cards.forEach((card,i) => {
      for (const key of ['title','note']) {
        card[key] = field(key+i).value;
        card[key+'Sample'] = sampleFields.has(key+i);
      }
    });
    syncSamples(scene);
    render();
    save();
  }
  form.oninput = e => {
    if (!e.target.name) return;
    sampleFields.delete(e.target.name);
    changed();
  };
  form.onfocusin = e => {
    if (e.target.name) {
      if (scene === 'plans') render();
      scheduleFit();
    }
  };
  function show(page) {
    $(page === 'names' ? '.soundtrack' : '.preview-actions').prepend(listen);
    clearFieldError();
    if (scene === 'secure') revealPin(false);
    scene = page;
    previewPane.hidden = scene === 'secure';
    keyboardField = null;
    setFolded(false,false);
    document.body.dataset.scene = page;
    document.body.classList.toggle('text-preview', textPreview());
    for (const panel of all('[data-page]')) panel.hidden = panel.dataset.page !== page;
    for (const button of all('nav button')) {
      if (button.dataset.go === page) button.setAttribute('aria-current','step');
      else button.removeAttribute('aria-current');
    }
    $('#previous').hidden = scene === 'names';
    $('#form-error').textContent = '';
    updateNextLabel();
    syncSamples(page);
    render();
    form.scrollTop = moment.scrollTop = previewPane.scrollTop = 0;
    window.scrollTo(0,0);
    const title = $('[data-page="'+page+'"] h1');
    title.tabIndex = -1;
    title.focus({preventScroll:true});
    scheduleFit();
  }
  for (const b of all('[data-go]')) b.onclick = () => show(b.dataset.go);
  $('#previous').onclick = () => show(pages[pages.indexOf(scene)-1]);
  function report(input, text) {
    clearFieldError();
    invalidField = input;
    input.setAttribute('aria-invalid','true');
    input.setAttribute('aria-errormessage',fieldError.id);
    fieldError.textContent = text;
    (input.closest('label, .photo-actions') || input).after(fieldError);
    input.focus({preventScroll:true});
    fieldError.scrollIntoView({block:'nearest'});
    return false;
  }
  function valid(page) {
    if (pending) { $('#form-error').textContent = 'Wait for your files to finish loading.'; return false; }
    if (!songReady()) return false;
    if (page === 'photos' && cards.length < 3) {
      show(page);
      return report($('#pick'),'Add at least 3 photos or illustrations.');
    }
    const missing = fields(page).find(input => !input.validity.valid || (input.required && !input.value.trim()));
    if (missing) {
      if (page !== scene) show(page);
      if (page === 'photos') select(Number(missing.name.slice(-1)), missing.name.startsWith('note'));
      if (page === 'plans') return report(missing, fields(page).length > 1 ? 'Write a plan or remove it.' : 'Add one plan to keep.');
      return report(missing, missing.inputMode === 'numeric' ? 'Enter 0 to 99,999 days using digits only.' : 'Fill this in or use the sample.');
    }
    if (page === 'secure' && pin && pin.length !== 4) {
      if (page !== scene) show(page);
      return report(pinPad,'Complete the four digits or clear the PIN.');
    }
    return true;
  }
  form.onsubmit = event => {
    event.preventDefault();
    if (!valid(scene)) return;
    if (scene === 'secure') {
      if (!pages.every(valid)) return;
      save(true);
      onContinue();
    } else show(nextSteps[scene].page);
  };
  function giftData() {
    const [greeting, ...paragraphs] = preview('letter').split(/\n\s*\n/);
    const memories = cards.map((card, i) => ({
      scene: fallback(i).scene, photo: card.url || '', title: cardText(i, 'title'), note: cardText(i, 'note'),
    }));
    if (!memories.length) memories.push(...sample.memories);
    return {
      ...sample, to:preview('to'), from:preview('from'), heading,
      sampleDaysToGo:Number(preview('daysUntil')) || 0, sampleDaysTogether:Number(preview('daysTogether')) || 0,
      greeting, paragraphs, memories, promises:plans().map(line => line.trim() || '[Add a plan]'), lastBubble:finalMessage,
      ticket:attachment?.url || '', ticketIsPDF:attachment?.type === 'application/pdf', music:song?.url || '',
    };
  }
  $('#preview').onclick = () => {
    if (!songReady()) return;
    if (pending || cards.some(c => !c.url && !illustration(c.id)) || (attachment && !attachment.url)) {
      $('#form-error').textContent = 'Your files are still loading. Try preview again in a moment.';
      return;
    }
    stopMusic();
    revealPin(false);
    frame.milesGift = giftData();
    frame.src = 'scene.html';
    $('#continue').textContent = scene === 'secure' ? 'Continue to delivery' : 'Secure your gift';
    review.showModal();
  };
  $('#edit-again').onclick = () => review.close();
  $('#continue').onclick = () => {
    review.close();
    if (!pages.every(valid)) return;
    if (scene !== 'secure') show('secure');
    else form.requestSubmit();
  };
  review.onclose = () => { frame.removeAttribute('src'); delete frame.milesGift; };
  function save(final = false) {
    if (!onUpdate) return;
    const added = [];
    for (const item of [...cards, attachment, song]) {
      if (item?.blob) {
        added.push({id:item.id, blob:item.blob});
        delete item.blob;
      }
    }
    const days = key => final ? String(Number(value(key))) : field(key).value;
    onUpdate({
      recipient:field('to').value, sender:field('from').value, heading,
      daysUntil:days('daysUntil'), daysTogether:days('daysTogether'),
      message:field('letter').value, finalMessage,
      plansEdited:true, promises:final ? plans().map(line => line.trim()) : plans(),
      photos:cards.map(c => c.id), captions:cards.map(c => c.title), notes:cards.map(c => c.note),
      attachment:attachment?.id, attachmentName:attachment?.name, attachmentType:attachment?.type,
      musicIds:song ? [song.id] : [], musicNames:song ? [song.name] : [],
      sampleFields:[...sampleFields], pin,
    }, added);
  }
  function restore(draft,local,urls) {
    const media = id => ({id,url:local[id] ? URL.createObjectURL(local[id]) : urls[id]});
    sampleFields.clear();
    for (const name of draft.sampleFields || []) {
      if (!/^(heading|finalMessage|plan[0-4])$/.test(name)) sampleFields.add(name);
    }
    const data = {to:draft.recipient, from:draft.sender, letter:draft.message, ...draft};
    for (const key in examples) field(key).value = data[key] || '';
    heading = draft.heading?.trim() || sample.heading;
    finalMessage = draft.finalMessage?.trim() || 'One day closer to that very long hug. ♡';
    // The old five-slot editor stored an untouched suggestion as an empty string.
    const lines = draft.promises?.length ? draft.promises : sample.promises;
    showPlans(lines.map((line, i) => lines.length === 5 && !draft.plansEdited && !line.trim() ? sample.promises[i] : line));
    pin = draft.pin || '';
    renderPin();
    index = 0;
    cards = (draft.photos || []).map((id,i) => ({
      ...media(id), title:draft.captions[i], note:draft.notes[i],
      titleSample:sampleFields.has('title'+i), noteSample:sampleFields.has('note'+i),
    }));
    positions = cards.map((_,i) => i);
    attachment = draft.attachment ? {...media(draft.attachment), name:draft.attachmentName, type:draft.attachmentType} : null;
    showAttachment();
    selectSong(draft.musicIds?.[0] ? {...media(draft.musicIds[0]), name:draft.musicNames[0]} : null);
    album();
    show('names');
  }
  window.eveningEditor = {
    open(draft,local,urls,update,next,tools, exit) {
      const leave = $('#save-exit');
      leave.hidden = !exit;
      leave.onclick = () => {
        if (pending || preparingSong) {
          $('#form-error').textContent = 'Wait for your files to finish loading, then save again.';
          return;
        }
        exit();
      };
      onUpdate = update;
      onContinue = next;
      musicTools = tools;
      songPicker.accept = tools.accept;
      $('#song-types').textContent = tools.hint;
      restore(draft,local,urls);
      workspace.inert = false;
    },
    sync(urls,status,error) {
      $('#saved').textContent = status;
      $('#form-error').textContent = error;
      let loaded = false;
      for (const item of [...cards, attachment, song]) {
        if (item && !item.url && urls[item.id]) { item.url = urls[item.id]; loaded = true; }
      }
      if (loaded) { renderSong(); album(); }
    },
  };
  $('#reset').onclick = () => { if (!pending && !preparingSong) $('#restart').showModal(); };
  $('#restart .subtle').onclick = () => $('#restart').close();
  $('#clear').onclick = () => {
    $('#restart').close();
    cards.forEach(discard);
    discard(attachment);
    clearPhotoStatus();
    $('#attachment-error').textContent = '';
    restore({}, {}, {});
    save();
  };
})();
