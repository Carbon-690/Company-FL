'use strict';

// The shared editor owns files, validation, draft storage, music and the PIN.
// This adapter arranges those fields in reading order and links them to the book.
window.createBookEditor = function ({
  $, all, field, stepLabels, sampleFields, select, render, show, clearFieldError, report, replaceCrop,
}) {
  const page = key => $('[data-page="' + key + '"]');
  const nav = key => $('nav [data-go="' + key + '"]');
  const cover = page('names'), notes = page('messages'), album = page('photos'), finale = page('letter');
  const val = key => field(key).value.trim() ? field(key).value : '';
  const example = (key, label) => {
    const box = $('.sample-option', page(key));
    box.lastChild.textContent = label;
    page(key).append(box);
  };
  const title = (root, heading, hint) => {
    $('h1',root).innerHTML = heading;
    $('h1',root).insertAdjacentHTML('afterend', '<p class="guide">' + hint + '</p>');
  };
  const focus = input => {
    input.focus({preventScroll:true});
    input.scrollIntoView({block:'nearest'});
  };
  const icon = path => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg>';
  const expand = icon('M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5');
  const pen = icon('M4 20l4-1L21 6l-3-3L5 16l-1 4ZM15 6l3 3M12 20h9');
  const personal = key => sampleFields.has(key) ? 'Sample' : val(key) ? 'Written' : 'Empty';
  let state, envelope = 0, present = false, zoom = false;
  Object.assign(stepLabels, { opening:'Write opening note', photos:'Add album photos', messages:'Write little notes' });
  nav('names').innerHTML = icon('M5 4h15v16H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM7 4v16M11 9h5') + 'Cover';
  nav('names').insertAdjacentHTML('afterend', '<button data-go="opening">' +
    icon('M3 10h18v11H3zM2 6h20v4H2zM12 6v15M12 6C8-3 1 6 12 6s4-9 0 0') + 'Opening</button>');
  nav('photos').lastChild.textContent = 'Album';
  nav('photos').after(nav('messages'));
  nav('messages').innerHTML = '<svg><use href="#mail-icon"/></svg>Notes';
  nav('letter').innerHTML = pen + 'Letter';
  $('#preview span').textContent = 'Play from start';
  $('#preview').setAttribute('aria-label', 'Play from start');

  title(cover, 'Your <i>book cover</i>', 'These names appear throughout the book.');
  const names = document.createElement('div');
  $('.soundtrack').before(names);
  names.className = 'names';
  names.append(field('to').closest('label'), field('from').closest('label'));
  example('names', 'Use sample names');
  const covers = $('#cover-section');
  $('h2:last-child', covers).remove();
  $('h2', covers).textContent = 'Two cover photos';
  $('.hint', covers).innerHTML = 'Photo 1 also goes inside the present. <button id="see-present" type="button">See inside</button>';
  covers.insertAdjacentHTML('beforeend', '<div class="tools" id="cover-tools" hidden><button type="button" id="crop-cover">Adjust crop</button><button type="button" id="swap-cover">Replace photo</button></div>');
  cover.append(covers, $('.soundtrack'), $('#track-tip'));
  $('.sample-option', cover).insertAdjacentHTML('beforebegin','<button type="button" id="jump-song">Music</button>');
  $('#jump-song').onclick = () => focus($('#listen'));
  $('#jump-song').prepend($('.music-note').cloneNode(true));
  $('#track-tip').textContent = 'Keep the birthday tune or choose a song for the whole book.';
  $('#see-present').onclick = () => {
    present = !present;
    select(-1);
  };
  let replacingCover = false;
  $('#swap-cover').onclick = () => {
    replacingCover = true;
    all('#covers button')[-state.index - 1].click();
    replacingCover = false;
  };

  const opening = document.createElement('div');
  opening.className = 'page';
  opening.dataset.page = 'opening';
  opening.hidden = true;
  cover.after(opening);
  opening.innerHTML = '<h1></h1>';
  title(opening, 'The <i>opening note</i>', 'Your first message goes inside the book, right after the present.');
  opening.append(field('opening').closest('label'), $('.hint', notes), $('.sample-option',notes).cloneNode(true));
  field('opening').rows = 5;
  field('opening').before(Object.assign(document.createElement('span'), {id:'note-count',className:'count'}));
  example('opening','Use sample opening note');

  $('#photo-count').hidden = true;
  $('#album').setAttribute('aria-describedby','album-count');
  title(album, 'Us, <i>in pictures</i>', 'Choose six photos and caption each one.');
  $('#album').before(Object.assign(document.createElement('p'), {id:'album-count',className:'progress'}));
  $('#pick').lastChild.textContent = 'Add photos';
  $('#album').insertAdjacentHTML('beforebegin','<button type="button" id="empty-slots" aria-label="Choose album photos"><span>&nbsp;<small>1</small></span><span>&nbsp;<small>2</small></span><span>&nbsp;<small>3</small></span><span>&nbsp;<small>4</small></span><span>&nbsp;<small>5</small></span><span>&nbsp;<small>6</small></span></button>');
  $('#empty-slots').onclick = () => $('#pick').click();
  $('#photo-tools').insertAdjacentHTML('afterbegin','<button type="button" id="crop-print">Adjust crop</button>');
  example('photos','Fill empty captions with samples');

  album.after(notes);
  title(notes, 'What I love <i>about you</i>', 'One thing you love about them in each envelope. They can open them in any order.');
  $('#envelopes').insertAdjacentHTML('beforebegin',
    '<p class="progress" id="written"></p><div id="choices" role="group" aria-label="Choose an envelope"></div>');
  const noteFields = all('#envelopes textarea');
  const choices = noteFields.map((input,i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = i + 1;
    button.onclick = () => chooseNote(i);
    $('#choices').append(button);
    input.rows = 3;
    input.before(Object.assign(document.createElement('span'), {className:'count'}));
    return button;
  });
  example('messages','Fill empty envelopes with samples');
  title(finale, 'Your <i>letter</i>', 'They’ll open this after catching five hearts. The book adds your greeting and signature.');
  example('letter','Use sample letter');

  const stage = $('#moment');
  stage.id = 'book-stage';
  stage.className = '';
  stage.innerHTML = '<iframe title="Live Birthday Book page" src="live.html"></iframe>';
  const live = $('iframe',stage);
  for (const input of all('textarea')) {
    input.addEventListener('keyup', () => {
      if (document.body.classList.contains('keyboard')) render();
    });
  }
  live.onload = render;
  live.refresh = render;
  $('.live.wide').insertAdjacentHTML('afterend', '<button type="button" id="inspect" aria-label="Preview this page">' + expand + '<span>Preview page</span></button>');
  $('#inspect').onclick = () => { zoom = true; $('#preview').click(); zoom = false; };
  $('#review .toolbar').insertAdjacentHTML('afterend', '<p id="draft-label" hidden>Draft preview · Brackets and numbered frames mark missing details.</p>');
  const next = $('#next span');
  const missingNote = () => noteFields.findIndex(input => !input.value.trim());
  const missingCaption = () => state.cards.findIndex(c => !c.title.trim());
  function chooseNote(i, edit = false) {
    clearFieldError();
    envelope = i;
    render();
    if (edit) focus(noteFields[i]);
  }
  function choosePhoto(i, edit = false) {
    clearFieldError();
    select(i);
    if (edit) focus(field('title' + i));
  }
  // Keep empty fields genuinely empty. Neither view silently borrows example text.
  const placeholder = number => 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><rect width="180" height="180" fill="#e7dccc"/>' +
    '<path fill="#b9c7bf" d="M0 143L54 90l41 43 27-26 58 54v19H0z"/><circle fill="#fff6dd" cx="137" cy="43" r="16"/>' +
    '<text x="66" y="82" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="40" fill="#79574b">' + number + '</text></svg>');
  const blanks = Array.from({length:6},(_,i) => placeholder(i+1));
  function data(song) {
    const {covers, cards} = state;
    return {
      ...window.storySample, music:song?.url || window.storySample.music,
      recipientName:val('to') || '[Name]', senderName:val('from') || '[You]',
      portrait:covers[0]?.url || blanks[0], secondCover:covers[1]?.url || blanks[1],
      note:val('opening') || '[Opening note]', letter:val('letter') || '[Your letter]',
      reasons:noteFields.map((input,i) => val(input.name) || '[Note ' + (i+1) + ']'),
      memories:blanks.map((blank,i) => ({
        photo:cards[i]?.url || blank, caption:cards[i]?.title.trim() ? cards[i].title : '[Caption ' + (i+1) + ']',
      })),
    };
  }
  function position() {
    const {scene,index} = state;
    return { key: { names:present ? 'present' : 'cover', opening:'intro', photos:'photos', messages:'notes', letter:'letter' }[scene],
      photo: Math.max(0,index), note:envelope };
  }
  function interact(action, i) {
    if (action === 'note') chooseNote(i,true);
    else if (action === 'pick') {
      if (i < state.cards.length) choosePhoto(i,true);
      else $('#pick').click();
    } else if (action === 'cover') {
      if (state.scene !== 'names') show('names');
      present = false;
      select(-i-1);
      const button = all('#covers button')[i];
      if (state.covers[i]) {
        focus(button);
        $('#cover-tools').scrollIntoView({block:'nearest'});
      }
      else button.click();
    } else if (action === 'expand') $('#inspect').click();
    else if (action === 'play') $('#preview').click();
    else focus(field(action));
  }

  function renderPage(nextState) {
    state = nextState;
    const {scene,cards,covers,index} = state;
    if (scene === 'secure') return;
    const step = position();
    const label = {
      cover:'Book cover', present:'Inside the present', intro:'Opening note', photos:'Photo ' + (step.photo+1) + ' of 6',
      notes:'Envelope ' + (envelope+1) + ' of 6', letter:'Your letter',
    }[step.key];
    for (const el of all('.live span')) el.textContent = label;
    const samples = $('.sample-option',page(scene));
    const sampleCount = all('[name]',page(scene)).filter(input => sampleFields.has(input.name)).length;
    samples.classList.toggle('using-samples', sampleCount > 0);
    $('#inspect').setAttribute('aria-label','Preview this page · ' + label);
    next.textContent = stepLabels[page(scene).nextElementSibling.dataset.page];
    if (scene === 'names') {
      $('#see-present').textContent = present ? 'See cover' : 'See inside';
      $('#cover-tools').hidden = !covers[-index-1]?.url;
      $('#crop-cover').setAttribute('aria-label','Adjust crop for cover photo ' + (-index));
      $('#swap-cover').setAttribute('aria-label','Replace cover photo ' + (-index));
    } else if (scene === 'opening') {
      $('#note-count').textContent = field('opening').value.length + ' / 240';
    } else if (scene === 'messages') {
      const count = noteFields.filter(input => input.value.trim()).length;
      $('#written').textContent = count + ' of 6 notes written';
      noteFields.forEach((input,i) => {
        input.closest('label').hidden = i !== envelope;
        input.previousElementSibling.textContent = input.value.length + ' / 120';
        choices[i].setAttribute('aria-pressed', String(i === envelope));
        choices[i].setAttribute('aria-label','Envelope ' + (i+1) + ' · ' + personal(input.name));
        choices[i].classList.toggle('done', !!input.value.trim());
      });
      if (count < 6) next.textContent = 'Next envelope';
    } else if (scene === 'photos') {
      const count = cards.filter(c => c.title.trim()).length;
      $('#empty-slots').hidden = cards.length > 0;
      $('#album-count').textContent = cards.length + ' of 6 photos  ·  ' + count + ' of 6 captions';
      all('#album button').forEach((button,i) => {
        button.classList.toggle('done',!!cards[i].title.trim());
        button.setAttribute('aria-label','Photo ' + (i+1) + ' · ' + personal('title'+i));
      });
      $('#pick').hidden = cards.length === 6 || !cards.length;
      if (count < cards.length) next.textContent = 'Next photo';
      else if (cards.length < 6) next.textContent = cards.length ? 'Add more photos' : 'Choose photos';
    }
    const current = { names:'to', opening:'opening', photos:'title'+index, messages:'note'+envelope, letter:'letter' }[scene];
    const textbox = field(current);
    live.contentWindow.paintBook?.(data(), {
      ...step, focus:document.activeElement.name, cover:-index-1,
      caret:textbox && document.activeElement === textbox ? textbox.selectionStart / Math.max(1,textbox.value.length) : 0,
    }, interact);
  }

  // Keep the original file only in this tab. Drafts continue to contain just
  // the square JPEG the recipient sees, never the parts the buyer cropped out.
  const crop = document.createElement('dialog');
  crop.id = 'crop';
  crop.setAttribute('aria-labelledby','crop-title');
  crop.innerHTML = '<h2 id="crop-title">Adjust photo</h2>' +
    '<p class="hint">Drag the photo to position it, or use the arrow keys.</p>' +
    '<canvas width="480" height="480" tabindex="0" aria-label="Photo position"></canvas>' +
    '<label>Zoom<input type="range" min="1" max="4" step=".01" value="1"></label>' +
    '<p class="error" role="alert"></p><div class="actions"><button type="button">Cancel</button>' +
    '<button type="button" class="main">Save crop</button></div>';
  document.body.append(crop);
  const canvas = $('canvas',crop), scale = $('input',crop), commit = $('.main',crop);
  let image, target, drag, x, y, side;
  const limitTo = (n, max) => Math.min(max - side, Math.max(0,n));
  function draw() {
    x = limitTo(x,image.naturalWidth);
    y = limitTo(y,image.naturalHeight);
    const context = canvas.getContext('2d');
    context.fillStyle = '#fffaf3';
    context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(image,x,y,side,side,0,0,canvas.width,canvas.height);
  }
  async function adjust(card) {
    if (!card?.url || target) return;
    target = card;
    image = new Image();
    const src = card.source ? URL.createObjectURL(card.source) : card.url;
    image.crossOrigin = 'anonymous';
    image.src = src;
    try {
      await image.decode();
      const {naturalWidth:w,naturalHeight:h} = image;
      side = card.crop?.side ?? Math.min(w,h);
      x = card.crop?.x ?? (w-side)/2;
      y = card.crop?.y ?? (h-side)/2;
      scale.value = Math.min(w,h)/side;
      canvas.width = canvas.height = Math.min(1200,w,h);
      draw();
      $('.error',crop).textContent = '';
      crop.showModal();
    } catch {
      target = image = null;
      $('#form-error').textContent = 'Couldn’t open this photo. Try replacing it.';
    } finally {
      if (card.source) URL.revokeObjectURL(src);
    }
  }
  $('#crop-cover').onclick = () => adjust(state.covers[-state.index-1]);
  $('#crop-print').onclick = () => adjust(state.cards[state.index]);
  scale.oninput = () => {
    const size = Math.min(image.naturalWidth,image.naturalHeight)/Number(scale.value);
    x += (side-size)/2;
    y += (side-size)/2;
    side = size;
    draw();
  };
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId);
    drag = {x,y,left:e.clientX,top:e.clientY};
  };
  canvas.onlostpointercapture = () => { drag = null; };
  canvas.onpointermove = e => {
    if (!drag || !canvas.hasPointerCapture(e.pointerId)) return;
    x = drag.x - (e.clientX-drag.left)*side/canvas.clientWidth;
    y = drag.y - (e.clientY-drag.top)*side/canvas.clientWidth;
    draw();
  };
  canvas.onkeydown = e => {
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    x += ((e.key === 'ArrowLeft') - (e.key === 'ArrowRight'))*side/40;
    y += ((e.key === 'ArrowUp') - (e.key === 'ArrowDown'))*side/40;
    draw();
  };
  $('.actions button',crop).onclick = () => crop.close();
  crop.onclose = () => { target = image = drag = null; commit.disabled = false; canvas.width = 1; };
  commit.onclick = async () => {
    const card = target;
    commit.disabled = true;
    try {
      const blob = await new Promise(resolve => canvas.toBlob(resolve,'image/jpeg',.92));
      if (!blob) throw Error();
      if (target !== card || !crop.open) return;
      replaceCrop(card,{id:'local-'+crypto.randomUUID(), url:URL.createObjectURL(blob),blob,crop:{x,y,side}});
      crop.close();
    } catch {
      $('.error',crop).textContent = 'Couldn’t save the crop. Try replacing the photo.';
      commit.disabled = false;
    }
  };

  return {
    data, render:renderPage,
    previous() {
      if (state.scene === 'messages' && envelope > 0) chooseNote(envelope-1);
      else if (state.scene === 'photos' && state.index > 0) choosePhoto(state.index-1);
      else return false;
      return true;
    },
    onFocus(input) {
      if (input === field('to') || input === field('from')) present = false;
      render();
    },
    pickCover(i, card) {
      present = false;
      clearFieldError();
      if (!card || replacingCover) return false;
      select(-i-1);
      $('#cover-tools').scrollIntoView({block:'nearest'});
      return true;
    },
    enter(scene) {
      present = false;
      if (scene === 'names') { envelope = 0; select(-1); }
      else if (scene === 'photos') select(Math.max(0,missingCaption()));
      else render();
    },
    advance() {
      const {scene,cards,index} = state;
      if (scene === 'messages' && missingNote() >= 0 && val('note'+envelope)) {
        const later = noteFields.findIndex((el,i) => i > envelope && !el.value.trim());
        chooseNote(later < 0 ? missingNote() : later,true);
        return true;
      }
      if (scene === 'photos' && missingCaption() >= 0 && cards[index]?.title.trim()) {
        const later = cards.findIndex((card,i) => i > index && !card.title.trim());
        choosePhoto(later < 0 ? missingCaption() : later,true);
        return true;
      }
      if (scene === 'messages' && !val('note'+envelope)) {
        report(noteFields[envelope], 'Write a note for this envelope.');
        return true;
      }
      if (scene === 'photos' && cards[index] && !cards[index].title.trim()) {
        report(field('title'+index), 'Add a caption for this photo.');
        return true;
      }
      if (scene === 'photos' && cards.length < 6 && missingCaption() < 0) {
        $('#pick').click();
        return true;
      }
      return false;
    },
    missing(input) {
      if (input.name.startsWith('note')) chooseNote(noteFields.indexOf(input));
      const message = {to:'Enter their name.',from:'Enter your name.',opening:'Write an opening note.',letter:'Write your letter.'}[input.name]
        || (input.name.startsWith('note') ? 'Write a note for this envelope.' : 'Add a caption for this photo.');
      return report(input, message);
    },
    review(frame) {
      frame.startAt = zoom ? position() : null;
      const complete = state.covers.every(Boolean) && state.cards.length === 6 &&
        all('form [name][required]').every(input => input.value.trim());
      $('#draft-label').hidden = complete;
      if (!complete) $('#continue').textContent = 'Finish editing';
    },
  };
};
