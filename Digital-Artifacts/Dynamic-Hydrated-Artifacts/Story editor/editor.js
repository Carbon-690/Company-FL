(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const form = $('form');
  const sample = window.storySample;
  const key = document.body.dataset.key;
  const book = key === 'birthday-book', clock = key === 'missing-you-oclock';
  const pinPad = $('#gift-lock');
  const pinDots = all('.pin-dots span');
  const showPin = $('#show-pin');
  let pin = '', maskTimer;
  const stepLabels = { messages: 'Write notes', photos: 'Choose photos', letter: 'Write a letter', secure: 'Secure your gift' };
  const nextPage = () => pages[pages.indexOf(scene) + 1];
  const fieldError = document.createElement('p');
  fieldError.id = 'field-error';
  fieldError.setAttribute('role', 'alert');
  let invalidField;
  let scene = 'names', index = 0;
  const fold = $('#fold'), liveGift = $('#live-gift');
  let keyboardField = null;
  const field = name => form.elements.namedItem(name);
  const value = name => field(name).value;
  const small = matchMedia('(max-width: 820px)');
  const textPreview = () => ['opening', 'messages', 'letter'].includes(scene);
  const moment = $('#moment');
  const sampleFields = new Set();
  const examples = {
    to: clock ? sample.recipient : sample.recipientName,
    from: clock ? sample.sender : sample.senderName,
    opening: sample.note, letter: sample.letter,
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
  const story = window.createStoryForm?.({key, $, all, put, action, field, changed, sampleFields, report, clearFieldError});
  if (story) {
    const { recipient, sender, message } = window.storyFields;
    Object.assign(examples, {to:recipient, from:sender, letter:message});
    if (story.personal) Object.assign(stepLabels, { messages: story.nextMessage, letter: story.nextLetter });
    if (story.exam) stepLabels.messages = 'Write questions';
    if (story.guided) stepLabels.messages = 'Pick answers';
    if (story.annual) Object.assign(stepLabels, { messages: 'Write highlights', song: 'Choose your song' });
  }
  const limit = story?.limit ?? (book ? 6 : 5);
  const minimum = story?.minimum ?? (book ? 6 : 3);
  const musicEnabled = book || clock || !!(story && !story.air && !story.noMusic);
  $('.soundtrack').hidden = !musicEnabled;
  $('#track-tip').hidden = !musicEnabled;
  $('#cover-section').hidden = !book;
  $('#track-tip').textContent = story ? story.tip : clock
    ? 'Your song plays throughout the day and on the record player. The letter is already written.'
    : book ? 'Keep the original birthday tune or choose your own song.' : '';
  $('#photo-count').textContent = story ? story.photoHint : book
    ? 'Add 2 cover photos and 6 album photos. Each album photo needs a caption.'
    : 'Add 3–5 photos. Captions are optional.';
  for (const name of ['messages', 'photos', 'letter']) {
    if (clock || (name === 'messages' && !book && (!story || story.picnic)) || (name === 'photos' && (story?.exam || story?.noPhotos))) {
      $('[data-page=' + name + ']').removeAttribute('data-page');
      $('[data-go=' + name + ']').remove();
    }
  }
  if (book) sample.reasons.forEach((line, i) => {
    const input = put(put($('#envelopes'), 'label', 'Envelope ' + (i + 1)), 'textarea');
    input.name = 'note' + i;
    input.rows = 2;
    input.required = true;
    input.maxLength = 120;
    examples[input.name] = line;
  });
  function replaceCrop(card, photo) {
    discard(card);
    Object.assign(card, photo);
    album();
    changed();
  }
  const bookEditor = book && window.createBookEditor({
    $, all, field, stepLabels, sampleFields, select, render, clearFieldError, report, show, replaceCrop,
  });
  const scenePreview = (window.createBundlePreview || window.createAnniversaryPreview || window.createBirthdayPreview)?.({
    $, all, field, put, action, render, story, changed, sampleFields, clearFieldError, report,
    select, replaceCrop, addPhoto, dropPhotos: files => preparePhotos(Array.from(files)), skipPhotos() { if (valid('photos')) show('letter'); },
  });
  const pages = all('[data-page]').map(page => page.dataset.page);
  for (const input of all('[name]', form)) if (examples[input.name]) input.placeholder = examples[input.name];
  const fields = page => all('[data-page="' + page + '"] [name]:not(:disabled)');
  const group = page => $('[data-page="' + page + '"] .sample-option input');
  const preview = key => value(key).trim() ? value(key) : examples[key];
  let cards = [], covers = [], onUpdate, onContinue, replacing, pending = false;
  const fallback = i => sample.memories[i]?.caption || ['A favourite day', 'One for the album'][i-3];
  function sampleInputs(page) {
    if (story?.picnic && page === 'letter') return [field('letter')];
    if (key === 'make-some-wishes' && page === 'photos') return [field('title'+index)].filter(Boolean);
    if ((story?.picnic || key === 'make-some-wishes') && page === 'names') return [field('to'), field('from')];
    return fields(page);
  }
  function syncSamples(page) {
    const box = group(page);
    if (!box) return;
    const inputs = sampleInputs(page).filter(el => el.dataset.example || el.placeholder);
    const blank = inputs.some(input => !input.value.trim());
    const used = inputs.some(input => sampleFields.has(input.name));
    box.checked = used && !blank;
    box.disabled = !inputs.length || (!blank && !used);
  }
  for (const page of pages) {
    const box = group(page);
    if (!box) continue;
    box.onchange = () => {
      for (const input of sampleInputs(page)) {
        if (box.checked && !input.value.trim() && (input.dataset.example || input.placeholder)) {
          input.value = input.dataset.example || input.placeholder;
          sampleFields.add(input.name);
        } else if (!box.checked && sampleFields.delete(input.name)) input.value = '';
      }
      changed();
    };
  }

  function render() {
    if (story?.guided) return;
    if (!clock) $('#count').textContent = field('letter').value.length + ' / ' + field('letter').maxLength.toLocaleString('en-US');
    if (book) {
      bookEditor.render({scene, cards, covers, index});
      return;
    }
    if (scenePreview) {
      scenePreview.render(scene, cards, index, song);
      return;
    }
    const scroll = moment.scrollTop;
    moment.replaceChildren();
    if (scene === 'names') {
      put(moment, 'p', story?.exam || story?.personal ? 'For ' + preview('to') : story?.annual ? preview('to') + ' & ' + preview('from') : clock ? 'Missing you, ' + preview('to') : 'Happy birthday, ' + preview('to') + '!', 'dedication');
      const photo = put(moment, 'img', '', 'portrait');
      photo.src = '/assets/store/tickets/' + key + '.webp';
      photo.alt = '';
      put(moment, 'p', story?.annual ? value('year') || window.storyFields.year : 'From ' + preview('from'), 'dedication');
    } else if (scene === 'messages' && story) {
      story.live(moment, document.activeElement.closest('[data-page=messages] [name]'));
    } else if (scene === 'photos') {
      const card = put(moment, 'div', '', 'memory');
      const image = put(card, 'img', '', 'image' + (cards[index] ? '' : ' ghost'));
      image.alt = cards[index] ? 'Album photo ' + (index+1) : 'Sample photo';
      image.src = cards[index]?.url || window.storyFields?.photos?.[0] || sample.memories[0].photo;
      put(card, 'span', cards[index] ? (story?.annual && cards[index].slot === 5 ? 'Inside the letter' : cards[index].title) : 'Your photo here');
    } else if (scene === 'letter') {
      const active = document.activeElement;
      const closing = story?.album ? value('sign').trim() || 'Love,'
        : story?.bundle ? value('sign').trim() || 'With love,'
        : story?.annual ? story.save(cards).closing
        : story?.air ? value('sign').trim() || 'Happy birthday!'
        : story?.exam ? '' : 'With love,';
      const personal = active.matches('.story-group [name]') && active.name !== 'sign';
      if (story && personal && active.value.trim()) {
        put(moment, 'article', active.value, 'letter');
      } else {
        const greeting = story?.album ? '' : 'Dear ';
        put(moment, 'article', greeting + preview('to') + ',\n\n' + preview('letter') +
          '\n\n' + (closing ? closing + ' ' : '') + preview('from'), 'letter');
      }
    }
    moment.scrollTop = scroll;
    if (scene === 'letter' && document.activeElement === field('letter')) followLine(field('letter'));
  }
  function select(i) {
    if (story?.annual) {
      // Never promote the surprise print or discard its note when replacing a memory.
      $('#restore-photo').hidden = cards.length === 6 && cards[i]?.slot !== 5;
    }
    index = i;
    scenePreview?.photo?.(i);
    if (key === 'make-some-wishes') syncSamples('photos');
    all('#covers button').forEach((b,j) => b.setAttribute('aria-pressed', String(-j-1 === i)));
    all('#album .custom').forEach((b,j) => b.setAttribute('aria-pressed', String(i === j)));
    all('#photo-fields > div').forEach((el,j) => el.hidden = i !== j);
    $('#move-left').disabled = i <= 0 || (story?.annual && cards[i]?.slot === 5);
    $('#move-right').disabled = i < 0 || i >= cards.length - 1 || (story?.annual && cards[i+1]?.slot === 5);
    $('#order-tip').textContent = i >= 0 && cards.length ? (i+1) + ' of ' + cards.length : '';
    $('#photo-tools').hidden = i < 0 || !cards.length;
    $('.photo-order').hidden = group('photos').parentElement.hidden = !photoBoxes && $('#photo-tools').hidden;
    if (photoBoxes) $('#order-tip').textContent = 'Drag to reorder';
    render();
  }
  const coverPicker = $('#cover-file');
  let coverIndex = 0;
  function album() {
    if (clock || story?.exam || story?.noPhotos) return;
    story?.syncPhotos?.(cards);
    for (const name of sampleFields) if (/^(title|memory|month)\d+$/.test(name)) sampleFields.delete(name);
    if (story?.annual) {
      const note = field('postscript');
      note.disabled = note.parentElement.hidden = !cards.some(c => c.slot === 5);
      if (note.disabled) { note.value = ''; sampleFields.delete(note.name); }
    }
    const strip = $('#album'), box = $('#photo-fields');
    strip.replaceChildren();
    box.replaceChildren();
    $('#covers').replaceChildren();
    if (book) covers.forEach((card,i) => {
      const b = action($('#covers'), card ? '' : '+ Cover ' + (i+1), () => {
        if (pending) return;
        if (bookEditor.pickCover(i, card)) return;
        select(-i-1);
        coverIndex = i;
        coverPicker.multiple = i === 0 && !card && !covers[1];
        coverPicker.click();
      }, 'photo-thumb' + (card ? ' custom' : ''));
      b.setAttribute('aria-label', (card ? 'Select' : 'Choose') + ' cover photo ' + (i+1));
      if (card?.url) {
        const img = put(b, 'img');
        img.alt = '';
        img.src = card.url;
        put(b, 'span', String(i+1));
      }
    });
    cards.forEach((card,i) => {
      const b = action(strip, '', () => select(i), 'photo-thumb custom');
      b.setAttribute('aria-label', 'Photo ' + (i+1));
      if (card.url) {
        const img = put(b, 'img');
        img.alt = '';
        img.src = card.url;
      }
      put(b,'span', String(i+1));
      b.draggable = !photoBoxes;
      b.ondragstart = e => e.dataTransfer.setData('text/plain', String(i));
      b.ondragover = e => e.preventDefault();
      b.ondrop = e => {
        e.preventDefault();
        const from = e.dataTransfer.getData('text/plain');
        if (/^\d+$/.test(from)) move(Number(from),i);
      };
      const slot = put(box, 'div');
      if (story) { story.photo(slot, card, i, cards.length); return; }
      const input = put(put(slot,'label','Caption · ' + (i+1) + (book ? '' : ' (optional)')), 'input');
      input.name = 'title' + i;
      input.required = book;
      input.maxLength = 40;
      if (key === 'make-some-wishes') {
        input.autocomplete = 'off';
        input.dataset.example = fallback(i);
        input.placeholder = 'Write a caption for photo ' + (i+1);
      } else input.placeholder = fallback(i);
      input.value = card.title;
      if (card.titleSample) sampleFields.add(input.name);
      input.onfocus = () => select(i);
    });
    photoBoxes?.render(cards);
    $('#pick').disabled = cards.length >= limit || pending;
    select(index < 0 ? index : Math.max(0, Math.min(index,cards.length-1)));
    syncSamples('photos');
  }
  function move(from,to,emptySlot) {
    if ((story?.annual && (cards[from]?.slot === 5 || cards[to]?.slot === 5 || emptySlot === 5)) || pending || !cards[from] || !cards[to]) return;
    if (photoBoxes) index = photoBoxes.move(cards, from, to, emptySlot);
    else {
      cards.splice(to, 0, ...cards.splice(from,1));
      index = to;
    }
    album();
    changed();
    all('#album .custom')[index].focus({preventScroll:true});
  }
  $('#move-left').onclick = () => move(index,index-1);
  $('#move-right').onclick = () => move(index,index+1);
  $('#restore-photo').onclick = () => {
    if (pending || index < 0 || !cards[index]) return;
    discard(cards.splice(index,1)[0]);
    if (scenePreview) $('#photo-status').textContent = '';
    album();
    changed();
  };
  function discard(item) {
    if (item?.id.startsWith('local-') && item.url) URL.revokeObjectURL(item.url);
  }
  const picker = $('#photo-file');
  const photoBoxes = story?.rose || story?.annual ? window.createAnniversaryPhotoBoxes({ $, all, action, put, addPhoto, move, limit, annual:story.annual }) : null;
  let onPhotoAdded, requestedSlot;
  function addPhoto(callback, slot) {
    if (pending || cards.length >= limit) return;
    replacing = null;
    onPhotoAdded = callback;
    requestedSlot = slot;
    picker.multiple = !callback && slot === undefined;
    picker.click();
  }
  $('#pick').onclick = () => addPhoto();
  $('#replace-photo').onclick = () => { requestedSlot = undefined; onPhotoAdded = null; replacing = cards[index]; picker.multiple = false; picker.click(); };
  picker.onchange = coverPicker.onchange = event => {
    const input = event.target, cover = input === coverPicker;
    const selected = Array.from(input.files);
    const options = cover ? { cover } : { assign:onPhotoAdded, targetSlot:requestedSlot, replacing };
    requestedSlot = undefined;
    onPhotoAdded = replacing = null;
    input.value = '';
    return preparePhotos(selected, options);
  };
  // Dropping files always adds to the album, even after cancelling a replacement or pose picker.
  async function preparePhotos(selected, { cover, assign, targetSlot, replacing } = {}) {
    if (!selected.length || pending) return;
    const firstNew = cards.length;
    pending = true;
    const status = $(cover ? '#cover-status' : '#photo-status');
    status.textContent = 'Preparing photos…';
    status.removeAttribute('data-warning');
    const capacity = cover ? (coverPicker.multiple ? 2 : 1) : replacing || targetSlot !== undefined ? 1 : limit - cards.length;
    const warnings = [];
    for (const [slot,file] of selected.slice(0,capacity).entries()) {
      try {
        const photo = await preparePhoto(file);
        if (window.createPhotoCrop) { photo.source = file; photo.crop = null; }
        if (cover) {
          const pos = slot ? 1 - coverIndex : coverIndex;
          discard(covers[pos]);
          covers[pos] = photo;
        } else if (replacing) {
          discard(replacing);
          Object.assign(replacing,photo);
        } else cards.push({ ...photo, title:'' });
      } catch (error) { warnings.push(error.message); }
    }
    if (selected.length > capacity) warnings.push(
      (cover ? 'Cover limit is 2 photos.' : 'Album limit is ' + limit + ' photos.') +
      ' Skipped ' + (selected.length-capacity) + ' extra.');
    status.textContent = warnings.join(' ');
    status.toggleAttribute('data-warning', !!warnings.length);
    pending = false;
    if (!cover) $('#cover-status').textContent = '';
    if (book && scene !== (cover ? 'names' : 'photos')) {
      // A buyer may switch chapters while large photos are decoding.
      index = scene === 'names' ? -1 : Math.max(0,index);
    } else if (cover) index = -coverIndex-1;
    else if (photoBoxes && cards.length > firstNew) index = photoBoxes.insert(cards, firstNew, targetSlot);
    else if (scenePreview && !replacing) index = firstNew < cards.length ? firstNew : index;
    else if (!replacing) index = book ? Math.max(0, cards.findIndex(card => !card.title.trim())) : Math.max(0,cards.length-1);
    album();
    if (assign && cards[firstNew]) assign(cards[firstNew]);
    changed();
  }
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
  const songPicker = $('#song-file'), listen = $('#listen'), songError = $('#song-error');
  const voice = story?.picnic;
  const musicPage = voice ? 'letter' : story?.annual ? 'song' : 'names';
  const player = new Audio();
  player.preload = 'none';
  player.volume = 0.28;
  player.loop = !voice;
  let song, musicTools, preparingSong = false, selectionVersion = 0;
  function renderSong() {
    $('#song-name').textContent = preparingSong ? 'Preparing your song…' : song ? song.name : 'Original music';
    $('#pick-song').textContent = song ? 'Change song' : 'Choose song';
    $('#pick-song').disabled = preparingSong;
    $('#original-song').hidden = !song;
    $('#original-song').disabled = preparingSong;
    if (voice) {
      $('#song-name').textContent = preparingSong ? 'Preparing…' : song?.name || 'No recording';
      $('#pick-song').textContent = song ? 'Replace note' : 'Add recording';
      listen.hidden = !song;
    }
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
    if (scenePreview && (scene === 'letter' || story?.annual)) render();
  }
  function stopMusic() {
    player.pause();
    playbackState();
  }
  function playbackState() {
    listen.classList.toggle('playing', !player.paused);
    const label = (player.paused ? 'Play ' : 'Pause ') + (voice ? 'voice note' : story?.annual ? 'record' : 'background music');
    listen.setAttribute('aria-label', label);
    listen.title = label;
  }
  player.onplay = player.onpause = player.onended = playbackState;
  listen.onclick = async () => {
    if (!player.paused) return stopMusic();
    songError.textContent = '';
    if (!player.src) player.src = song ? song.url : story?.track || sample.music;
    try { await player.play(); }
    catch (error) {
      if (error.name !== 'AbortError') {
        const warning = scene === musicPage || voice ? songError : $('#form-error');
        warning.textContent = voice ? 'Couldn’t play this recording. Choose a different audio file.' : 'Couldn’t play this song. Try again or choose another file under ' + (story?.annual ? 'Song.' : 'Names.');
        warning.scrollIntoView({ block: 'nearest' });
      }
    }
  };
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
    if (scene !== musicPage) show(musicPage);
    story?.openMusic?.();
    songError.textContent = preparingSong ? 'Wait for the audio to finish preparing.' : 'The audio hasn’t loaded. Try again or choose another file.';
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
    $('#next span').textContent = stepLabels[nextPage()] || deliveryLabel;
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
    if ((book || scenePreview) && !fold.contains(target)) return false;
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
      if (book && keyboardChanged) render();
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
  const review = $('#review'), frame = $('#review iframe');
  function updatePreviewLabel() { foldLabel.textContent = wideLabel.textContent; }
  function followLine(input) {
    if (!book && !scenePreview && input.name === 'letter') {
      const pos = input.selectionStart / Math.max(1,input.value.length);
      const panel = small.matches ? moment : previewPane;
      panel.scrollTop = pos * (panel.scrollHeight - panel.clientHeight);
    }
  }
  function changed() {
    clearFieldError();
    $('#form-error').textContent = '';
    cards.forEach((card,i) => {
      if (story?.annual && cards[i]?.slot === 5) return;
      if (story?.annual) {
        card.month = value('month'+i);
        card.samples = sampleFields.has('month'+i) ? ['month'] : [];
      }
      card.title = field('title'+i).value;
      card.titleSample = sampleFields.has('title'+i);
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
  if (book) form.addEventListener('focusin', e => {
    if (!e.target.name) return;
    bookEditor.onFocus(e.target);
    scheduleFit();
  });
  else if (scenePreview) form.addEventListener('focusin', e => {
    scenePreview.focus(e.target);
    if (e.target.name) scheduleFit();
  });
  else form.onfocusin = e => {
    if (story && scene === 'letter') render();
    if (e.target.name) scheduleFit();
  };
  function show(page) {
    if (musicEnabled && !voice && !story?.guided) $(page === musicPage ? '.soundtrack' : '.preview-actions').prepend(listen);
    clearFieldError();
    if (scene === 'secure') revealPin(false);
    scene = page;
    previewPane.hidden = scene === 'secure' || !!story?.guided;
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
    scenePreview?.enter(page);
    story?.enter?.(page);
    if (book) bookEditor.enter(page);
    else if (page === 'photos') select(index);
    else render();
    form.scrollTop = moment.scrollTop = previewPane.scrollTop = 0;
    window.scrollTo(0,0);
    const heading = $('[data-page="'+page+'"] h1');
    heading.tabIndex = -1;
    heading.focus({preventScroll:true});
    scheduleFit();
  }
  for (const b of all('[data-go]')) b.onclick = () => show(b.dataset.go);
  $('#previous').onclick = () => {
    if (scene === 'messages' && story?.previous?.()) return;
    if (!book || !bookEditor.previous()) show(pages[pages.indexOf(scene)-1]);
  };
  function report(input, text) {
    clearFieldError();
    const details = input.closest('details');
    if (details) details.open = true;
    scenePreview?.reveal?.(input);
    invalidField = input;
    input.setAttribute('aria-invalid','true');
    input.setAttribute('aria-errormessage',fieldError.id);
    fieldError.textContent = text;
    (input.closest('label, #covers, .photo-actions') || input).after(fieldError);
    input.focus({preventScroll:true});
    // After a long list, scrolling only the error can leave its input above the pane.
    if (story?.annual && scene === 'messages') input.scrollIntoView({block:'center'});
    else fieldError.scrollIntoView({block:'nearest'});
    return false;
  }
  function valid(page) {
    if (pending) { $('#form-error').textContent = 'Wait for your files to finish loading.'; return false; }
    if (!songReady()) return false;
    if (book && page === 'names' && covers.some(c => !c) && value('to').trim() && value('from').trim()) {
      if (scene !== page) show(page);
      const i = covers.findIndex(c => !c);
      select(-i-1);
      return report(all('#covers button')[i], 'Choose both cover photos.');
    }
    if (page === 'photos' && (story?.annual ? cards.filter(c => c.slot < 5).length : cards.length) < minimum && (!book || cards.every(card => card.title.trim()))) {
      show(page);
      if (book && !cards.length) return report($('#next'), 'Add all 6 album photos.');
      return report($('#pick'),minimum === 1 ? 'Add at least one photo.' : story?.annual ? 'Add all five memories.' : book ? 'Add all 6 album photos.' : 'Choose at least 3 photos.');
    }
    const error = story?.check(page);
    if (error) {
      if (page !== scene) show(page);
      return report(...error);
    }
    const missing = fields(page).find(input => !input.validity.valid || (input.required && !input.value.trim()));
    if (missing) {
      if (page !== scene) show(page);
      if (page === 'photos') select(Number(missing.name.match(/\d+$/)?.[0]));
      if (book) return bookEditor.missing(missing);
      if (story?.guided) return report(missing, 'Enter a name or nickname.');
      return report(missing, scenePreview?.missing?.(missing) || 'Fill this in or use the sample.');
    }
    if (page === 'secure' && pin && pin.length !== 4) {
      if (page !== scene) show(page);
      return report(pinPad,'Complete the four digits or clear the PIN.');
    }
    return true;
  }
  form.onsubmit = event => {
    event.preventDefault();
    if (book && !pending && bookEditor.advance()) return;
    if (scene === 'messages' && story?.advance?.()) return;
    if (!valid(scene)) return;
    if (scene === 'photos' && scenePreview?.advanceCaption?.()) return;
    if (scene === 'secure') {
      if (!pages.every(valid)) return;
      save();
      onContinue();
    } else show(nextPage());
  };
  function giftData() {
    if (book) return bookEditor.data(song);
    if (scenePreview) return scenePreview.data();
    if (story) return story.preview(cards, song, preview);
    const music = song?.url || sample.music;
    if (clock) return { ...sample, recipient: preview('to'), sender: preview('from'), music };
    return {
      ...sample, recipientName: preview('to'), senderName: preview('from'), music, letter: preview('letter'),
      memories: cards.length ? cards.map(card => ({ photo: card.url, caption: card.title })) : sample.memories,
    };
  }
  $('#preview').onclick = () => {
    if (story?.guided && !pages.filter(page => page !== 'secure').every(valid)) return;
    if (!songReady()) return;
    if (pending || [...cards,...covers].some(c => c && !c.url)) {
      $('#form-error').textContent = 'Your files are still loading. Try preview again in a moment.';
      return;
    }
    stopMusic();
    revealPin(false);
    frame.storyData = giftData();
    scenePreview?.review(frame);
    frame.src = 'scene.html';
    $('#continue').textContent = scene === 'secure' ? 'Continue to delivery' : 'Secure your gift';
    if (book) bookEditor.review(frame);
    review.showModal();
  };
  $('#edit-again').onclick = () => review.close();
  $('#continue').onclick = () => {
    review.close();
    if (!pages.every(valid)) return;
    if (scene !== 'secure') show('secure');
    else form.requestSubmit();
  };
  review.onclose = () => {
    frame.removeAttribute('src');
    delete frame.storyData;
    delete frame.birthdayStart;
    delete frame.bundleStart;
    delete frame.anniversaryStart;
    if (scenePreview && !invalidField && scene !== 'secure') scenePreview.returnToForm();
  };
  function save() {
    if (!onUpdate) return;
    const added = [];
    for (const item of [...cards, ...covers, song]) {
      if (item?.blob) {
        added.push({id:item.id, blob:item.blob});
        delete item.blob;
      }
    }
    onUpdate({
      recipient:field('to').value, sender:field('from').value, message:clock ? '' : story?.fixedLetter ?? field('letter').value,
      ...(story && {writing:story.save(cards)}),
      ...(key === 'make-some-wishes' && {writing:{age:value('age')}}),
      messages:book ? [field('opening').value] : [],
      notes:book ? sample.reasons.map((_,i) => field('note'+i).value) : [],
      photos:[...covers, ...cards].map(c => c?.id || ''), captions:cards.slice(0,story?.annual ? 5 : cards.length).map(c => c.title.trim() ? c.title : ''),
      musicIds:song ? [song.id] : [], musicNames:song ? [song.name] : [],
      sampleFields:[...sampleFields], pin,
    }, added);
  }
  function restore(draft,local,urls) {
    const media = id => ({id, url:local[id] ? URL.createObjectURL(local[id]) : urls[id],
      ...(window.createPhotoCrop && local[id] && {source:local[id]})});
    sampleFields.clear();
    for (const name of draft.sampleFields || []) sampleFields.add(name);
    const data = {to:draft.recipient, from:draft.sender, letter:draft.message, opening:draft.messages?.[0]};
    for (const name in examples) {
      if (!field(name)) continue;
      field(name).value = name.startsWith('note') ? draft.notes?.[Number(name.slice(4))] || '' : data[name] || '';
    }
    story?.restore(draft.writing || {});
    if (key === 'make-some-wishes') field('age').value = draft.writing?.age || '';
    scenePreview?.reset?.();
    pin = draft.pin || '';
    renderPin();
    index = book ? -1 : 0;
    const photos = draft.photos || [];
    covers = book ? [0,1].map(i => photos[i] ? media(photos[i]) : null) : [];
    cards = photos.slice(covers.length).map((id,i) => ({
      ...media(id), month:draft.writing?.months?.[i],
      samples:sampleFields.has('month'+i) ? ['month'] : [], title:draft.captions?.[i] || '', titleSample:sampleFields.has('title'+i),
    }));
    photoBoxes?.restore(cards, draft.writing?.photoSlots);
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
      for (const item of [...cards, ...covers, song]) {
        if (item && !item.url && urls[item.id]) { item.url = urls[item.id]; loaded = true; }
      }
      if (loaded) { renderSong(); album(); render(); }
    },
  };
  $('#reset').onclick = () => { if (!pending && !preparingSong) $('#restart').showModal(); };
  $('#restart .subtle').onclick = () => $('#restart').close();
  $('#clear').onclick = () => {
    $('#restart').close();
    cards.forEach(discard);
    covers.forEach(discard);
    $('#photo-status').textContent = $('#cover-status').textContent = '';
    restore({}, {}, {});
    save();
  };
})();
