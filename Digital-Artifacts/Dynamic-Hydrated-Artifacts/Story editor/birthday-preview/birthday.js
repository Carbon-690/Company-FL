'use strict';

// Each frame receives only the recipient view of the draft. No order, PIN,
// contact details or editor state go into the gift data.
window.createBirthdayPreview = function ({ $, all, field, put, action, render, story, select, changed, replaceCrop, addPhoto, dropPhotos, skipPhotos }) {
  const picnic = !!story?.picnic;
  const page = name => $('[data-page=' + name + ']');
  const names = page('names'), photos = page('photos'), letter = page('letter');
  const form = $('form');
  const title = (area, heading, hint) => {
    const h = $('h1', area);
    h.innerHTML = heading;
    h.after(put(area, 'p', hint, 'birthday-hint'));
  };
  title(names, picnic ? 'A picnic <i>for two</i>' : 'Address the <i>envelope</i>',
    picnic ? 'Their age appears on the candles and the saved photo.' : 'These names carry through to the letter and fireworks.');
  title(photos, picnic ? 'Your <i>picnic album</i>' : 'After the <i>cake</i>',
    picnic ? 'They can heart a photo to stamp it on the envelope and their final print.' : 'They can swipe through your photos and tap each one to read its caption.');
  title(letter, 'Your birthday <i>letter</i>', picnic
    ? 'They open this after the cake. We add their name and sign yours.'
    : 'We add “Dear” with their name and sign “With love” with yours.');
  const sampleBox = area => $('.sample-option', area);
  const sampleLabel = (area, text) => sampleBox(area).lastChild.textContent = text;
  $('[data-go=names]').lastChild.textContent = 'Names & age';
  field('from').enterKeyHint = 'next';
  if (!picnic) {
    const age = put(put(names, 'label', 'Age on their birthday (optional)', 'story-field'), 'input');
    age.name = 'age';
    age.inputMode = 'numeric';
    age.maxLength = 3;
    age.pattern = '[1-9][0-9]{0,2}';
  }
  const pair = put(names, 'div', '', 'birthday-names');
  field('to').closest('label').before(pair);
  pair.append(field('to').closest('label'), field('from').closest('label'));
  field('age').placeholder = picnic ? 'Enter age' : 'With the cake & fireworks';
  names.append(sampleBox(names));
  sampleLabel(names, 'Fill blank names with examples');
  sampleLabel(photos, picnic ? 'Fill blank notes with examples' : 'Use an example for this photo');
  $('#photo-fields').after(sampleBox(photos));
  field('letter').rows = 6;
  if (picnic) $('.writing', letter).nextElementSibling.after($('.soundtrack'));
  const adjust = window.createPhotoCrop({ $, replaceCrop });
  const crop = action($('#photo-tools'), 'Crop photo', () => adjust(cards[index]));
  crop.id = 'crop-photo';
  crop.insertAdjacentHTML('afterbegin', '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 2v16h16M2 6h16v16"/></svg>');
  $('#photo-tools').prepend(crop);
  $('#replace-photo').textContent = 'Replace';
  $('#restore-photo').textContent = 'Remove';
  $('.photo-actions').after($('#photo-tools'));
  const skip = !picnic && action(photos, 'Skip remaining captions', skipPhotos);
  if (skip) skip.id = 'skip-captions';
  function nextBlank() {
    for (let offset = 1; offset <= cards.length; offset++) {
      const i = (index + offset) % cards.length;
      if (!cards[i].title.trim()) return i;
    }
    return -1;
  }
  if (!picnic) $('#pick').innerHTML = '<span aria-hidden="true">+</span> Add photos';
  sampleBox(photos).after(put(photos, 'p', 'Replacing a photo keeps its ' +
    (picnic ? 'note.' : 'caption.'), 'hint replacement'));
  $('#preview span').textContent = 'Play gift';
  $('#preview').setAttribute('aria-label', 'Play gift from start');
  const pane = $('#moment');
  const tools = put(pane, 'div', '', 'scene-tools');
  const scenes = put(tools, 'select');
  scenes.id = 'placement';
  scenes.setAttribute('aria-label', 'Preview scene');
  scenes.onchange = () => { target = scenes.value; render(); };
  let inspect = false;
  const play = action(tools, 'Play here', () => {
    inspect = true;
    $('#preview').click();
    inspect = false;
  });
  play.id = 'inspect';
  play.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><use href="#right"/></svg>');
  const stage = put(pane, 'div', '', 'still');
  const live = put(stage, 'iframe');
  live.title = 'Live birthday scene';
  live.inert = true;
  live.tabIndex = -1;
  const status = put(pane, 'p', '', 'scene-status');
  status.setAttribute('role', 'status');
  const draft = put($('#review'), 'p', '', 'draft-label');
  $('#review .toolbar').after(draft);
  const read = name => field(name).value.trim() ? field(name).value :
    ({ to:'[Their name]', from:'[Your name]', letter:'[Your letter]' })[name];
  const blank = i => 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 250"><rect width="250" height="250" fill="#eddacf"/>' +
    '<circle cx="172" cy="65" r="29" fill="#fffbeb"/><path fill="#d7ac99" d="M0 214L77 125Q90 111 103 125L139 163L185 124L250 192V250H0Z"/>' +
    '<text x="125" y="99" font-size="22" font-family="sans-serif" text-anchor="middle" fill="#69332a">Photo ' + (i+1) + '</text></svg>');
  const placeholders = Array.from({length:5}, (_, i) => blank(i));
  let cards = [], index = 0, song, target, input, currentPage, loadedCount;
  const data = () => {
    if (picnic) return story.preview(cards, song, read);
    return {
      ...window.storySample, age: field('age').validity.valid ? read('age') || '' : '', recipientName: read('to'), senderName: read('from'), letter: read('letter'),
      memories: Array.from({length: Math.max(3, cards.length)}, (_, i) => ({
        photo: cards[i]?.url || placeholders[i], caption: cards[i]?.title.trim() ? cards[i].title : '',
      })),
    };
  };
  let pose = 0;
  const artNames = ['Cake fight', 'Slow dance', 'Cheek kiss', 'Stargazing'];
  const artSrc = id => 'assets/pose-' + id.slice(4) + '.webp';
  const slots = [];
  let camera, poseCount, poseTools, cropPose;
  if (picnic) {
    camera = put(photos, 'section', '', 'camera-poses');
    const jump = action(photos, 'Camera poses ↓', () => {
      chooseSlot(pose);
      slots[pose].focus({preventScroll:true});
      camera.scrollIntoView({block:'start'});
    });
    jump.id = 'jump-camera';
    const count = $('#photo-count');
    const headerRow = put(photos, 'div', '', 'album-heading');
    count.before(headerRow);
    count.setAttribute('role', 'status');
    headerRow.append(count, jump);

    const album = $('#album'), pick = $('#pick');
    const uploadArea = put(photos, 'div', '', 'album-upload');
    album.before(uploadArea);
    uploadArea.append(album, pick);
    pick.setAttribute('aria-label', 'Add photos');
    pick.setAttribute('aria-describedby', 'photo-count');
    pick.innerHTML = `
      <svg class="album-prints" viewBox="0 0 108 78" aria-hidden="true">
        <g transform="rotate(-13 40 40)">
          <rect x="13" y="7" width="52" height="60" rx="4" fill="#fffdf8"/>
          <rect x="18" y="12" width="42" height="41" rx="2" fill="#f5b5a6"/>
          <path d="M18 42Q35 26 60 39V53H18Z" fill="#d97d72"/>
        </g>
        <g transform="rotate(9 66 40)">
          <rect x="38" y="8" width="55" height="62" rx="4" fill="#fffdf8"/>
          <rect x="43" y="13" width="45" height="43" rx="2" fill="#b9dfea"/>
          <circle cx="56" cy="26" r="7" fill="#fff1bf"/>
          <path d="M43 44Q65 25 88 44V56H43Z" fill="#a2bb83"/>
          <path d="M43 47Q60 52 88 36V56H43Z" fill="#708f65"/>
          <path d="M66 66C52 58 65 55 66 61C69 55 79 59 66 66" fill="#c65550"/>
        </g>
        <circle cx="88" cy="56" r="15" fill="currentColor" stroke="#fff9f3" stroke-width="2"/>
        <path d="M81 56h14m-7-7v14" stroke="white" stroke-width="2"/>
      </svg>
      <strong>Add photos</strong>
      <small><span>or drop them here · </span>JPG, PNG or WebP</small>`;
    $('.photo-actions').prepend($('#photo-tools'));
    $('.photo-order').setAttribute('role', 'group');
    $('.photo-order').setAttribute('aria-label', 'Move selected photo');
    const isUpload = event => event.dataTransfer.types.includes('Files');
    uploadArea.ondragover = event => {
      if (!isUpload(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = pick.disabled ? 'none' : 'copy';
      uploadArea.classList.toggle('drag-over', !pick.disabled);
    };
    uploadArea.ondragleave = event => {
      if (!uploadArea.contains(event.relatedTarget)) uploadArea.classList.remove('drag-over');
    };
    uploadArea.addEventListener('drop', event => {
      if (!isUpload(event)) return;
      event.preventDefault();
      event.stopPropagation();
      uploadArea.classList.remove('drag-over');
      if (!pick.disabled) dropPhotos(event.dataTransfer.files);
    }, true);
    put(camera, 'h2', 'Final camera poses');
    poseCount = put(camera, 'p', '', 'pose-count');
    poseCount.setAttribute('role', 'status');
    const grid = put(camera, 'div', '', 'pose-grid');
    grid.setAttribute('role','group');
    grid.setAttribute('aria-label','Camera poses');
    const actions = put(camera, 'div', '', 'pose-actions');
    const picker = put(document.body, 'dialog', '', 'pose-picker');
    const header = put(picker, 'div', '', 'pose-heading');
    const heading = put(header, 'h2');
    heading.id = 'pose-heading';
    picker.setAttribute('aria-labelledby', heading.id);
    action(header, '×', () => picker.close()).setAttribute('aria-label','Close choices');
    const picks = put(picker, 'div', '', 'pose-content');

    function chooseSlot(i) {
      pose = i;
      input = slots[i];
      target = 'camera';
      render();
    }
    function assign(value, i = pose) {
      if (picker.open) picker.close();
      story.poses[i] = value;
      if (currentPage === 'photos') {
        pose = i;
        input = slots[i];
        target = 'camera';
      }
      changed();
    }
    function upload() {
      const i = pose;
      if (picker.open) picker.close();
      addPhoto(card => {
        assign(card, i);
        // The album grows above the camera when a new photo is added.
        if (currentPage === 'photos') camera.scrollIntoView({ block:'start' });
      });
    }
    function addChoices(label, choices, className) {
      const group = put(picks, 'div', '', 'pose-options ' + className);
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', label);
      put(group, 'h3', label);
      for (const {value, name, src} of choices) {
        const button = action(group, '', () => assign(value));
        const img = put(button,'img');
        img.alt = '';
        if (src) img.src = src;
        button.disabled = !src;
        put(button, 'span', name);
        button.setAttribute('aria-pressed', String(value === story.poses[pose]));
      }
    }
    function openChoices(kind) {
      const current = story.poses[pose];
      heading.textContent = (current ? 'Edit pose ' : 'Choose pose ') + (pose+1);
      picks.replaceChildren();
      if (current) {
        const tools = put(picks, 'div', '', 'pose-tools');
        if (current.url) action(tools, 'Crop photo', () => {
          picker.close();
          adjust(current);
        });
        action(tools, 'Clear pose', () => assign(null));
      }
      if (kind !== 'art') {
        if (cards.length < story.limit) {
          action(picks, '+ Upload a photo', upload, 'pose-upload');
          put(picks, 'p', 'Uploads also appear in your album.', 'hint');
        } else {
          put(picks, 'p', 'Your album is full. Choose an existing photo or replace one in the album.', 'hint');
        }
        if (cards.length) addChoices('Your album', cards.map((card, i) => ({
          value:card, name:'Photo '+(i+1), src:card.url,
        })), 'pose-album');
      }
      if (kind !== 'photo') addChoices('Illustrations', artNames.map((name, i) => ({
        value:'art:'+i, name, src:artSrc('art:'+i),
      })), 'pose-artwork');
      picker.showModal();
      picker.scrollTop = 0;
    }
    for (let i = 0; i < 4; i++) {
      const slot = action(grid, '', () => {
        chooseSlot(i);
        openChoices('all');
      });
      slot.setAttribute('aria-haspopup', 'dialog');
      put(slot, 'span', String(i+1));
      put(slot, 'img').alt = '';
      slots.push(slot);
    }
    const uploadPose = action(actions, 'Add photo', () => cards.length ? openChoices('photo') : upload());
    uploadPose.id = 'pose-photo';
    const art = action(actions, 'Add illustration', () => openChoices('art'));
    art.id = 'pose-art';
    for (const [button, icon] of [[uploadPose, 'photos'], [art, 'edit']]) {
      button.insertAdjacentHTML('afterbegin', '<svg aria-hidden="true"><use href="#' + icon + '"/></svg>');
    }
    poseTools = put(camera, 'div', '', 'pose-tools');
    cropPose = action(poseTools, 'Crop photo', () => adjust(story.poses[pose]));
    action(poseTools, 'Clear pose', () => assign(null));
    put(camera, 'p', 'Tap a box to choose a photo or illustration. Skip all four to keep the original illustrations.', 'hint');
  }
  function updatePoses() {
    const count = story.poses.filter(Boolean).length;
    poseCount.textContent = count + ' of 4 poses added · ' + (count === 4 ? 'All set' : count ? 'Add more or continue' : 'Optional');
    slots.forEach((slot, i) => {
      const item = story.poses[i];
      const art = typeof item === 'string';
      const src = art ? artSrc(item) : item?.url;
      const img = $('img', slot);
      img.hidden = !src;
      if (src && img.getAttribute('src') !== src) img.src = src;
      if (!src) img.removeAttribute('src');
      slot.classList.toggle('empty', !item);
      slot.setAttribute('aria-pressed', String(i === pose));
      const label = art ? artNames[Number(item.slice(4))] : item ? 'Photo ' + (cards.indexOf(item)+1) : 'Empty';
      slot.setAttribute('aria-label', 'Pose ' + (i+1) + ' · ' + label);
    });
    const current = story.poses[pose];
    poseTools.hidden = !current;
    cropPose.hidden = !current?.url;
  }
  // The still is inert. Pointing at either neighbouring print selects its
  // real form field. The numbered buttons provide the same keyboard action.
  if (!picnic) stage.onclick = event => {
    if (target !== 'memories' || !cards.length) return;
    const rect = stage.getBoundingClientRect();
    const x = event.clientX - rect.left, y = event.clientY - rect.top;
    const prints = all('#photos .print', live.contentDocument);
    const hit = print => {
      const r = print.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    };
    const front = prints[index];
    const i = front && hit(front) ? index : prints.findIndex(p => !p.inert && hit(p));
    if (cards[i]) { select(i); field('title'+i).focus(); }
  };
  const start = picnic ? 'cover' : 'mail';
  const defaults = { names:start, photos:picnic ? 'album' : 'memories', letter:'letter' };
  const incomplete = () => !['to','from','letter'].every(k => field(k).value.trim()) ||
    !field('age').validity.valid || (!picnic && cards.length < 3);
  function choices(scene) {
    const photo = 'Photo ' + (index+1);
    if (scene === 'names') return picnic
      ? { cover:'Greeting', cake:'Candles', plate:'Initials', print:'Final photo' }
      : { mail:'Envelope', dark:'Star', party:'Cake', final:'Fireworks' };
    if (scene === 'photos') return picnic
      ? { ...(cards.length ? { album:photo, envelope:'Stamp on letter', print:'Stamp on print' } : { cake:'No album' }),
          camera:'Camera pose ' + (pose+1) }
      : { memories:cards.length ? photo : 'Carousel' };
    return picnic ? { letter:'Letter', print:'Final photo' }
      : { letter:'Letter', final:'Fireworks' };
  }
  function label(scene) {
    if (target === 'camera') {
      const count = story.poses.filter(Boolean).length;
      return !count ? 'Original illustrations · Preview' : !story.poses[pose] ? 'Empty slot · Showing your first picture' :
        count === 1 ? 'They’ll take this photo.' : 'They can choose from ' + count + ' pictures.';
    }
    if (scene === 'photos' && picnic && !cards.length) return 'Without photos, they go straight to the cake.';
    if (scene === 'photos' && picnic && target !== 'album') return 'If they heart photo ' + (index+1) + ' · Preview only';
    if (['cake','party'].includes(target) && !field('age').validity.valid) return 'Draft · Enter an age from 1 to 999.';
    if (scene === 'photos') return !picnic && cards.length < 3 ? 'Draft · Numbered spaces need photos.' : '';
    if (['to','from'].some(k => !field(k).value.trim()) || (target === 'letter' && !field('letter').value.trim())) return 'Draft · Brackets show missing text.';
    return '';
  }
  const showStamp = () => picnic && currentPage === 'photos' && ['envelope','print'].includes(target);
  function paint() {
    if (!target || cards.some(card => !card.url) || !live.contentWindow?.renderBirthday) return;
    live.contentWindow.renderBirthday(data(), {
      target, index, pose, stamp: showStamp(),
      field: input?.name, caret: input?.selectionStart,
    });
  }
  live.onload = paint;
  const position = () => {
    if (input === field('letter') && target === 'letter') paint();
  };
  field('letter').addEventListener('select', position);
  field('letter').addEventListener('keyup', position);
  field('letter').addEventListener('click', position);
  let restoreFocus, scroll;
  return {
    data,
    reset() { pose = 0; },
    missing(el) { if (el.name === 'age') return 'Enter an age from 1 to 999.'; },
    advanceCaption() {
      if (picnic) return false;
      const i = nextBlank();
      if (i < 0) return false;
      select(i);
      const caption = field('title'+i);
      caption.focus({preventScroll:true});
      caption.scrollIntoView({block:'nearest'});
      return true;
    },
    photo(i) {
      if (currentPage === 'photos' && target === 'camera' && i === index) target = defaults.photos;
    },
    enter(scene) {
      target = defaults[scene];
      input = null;
    },
    focus(el) {
      if (!el.name && !el.closest('.soundtrack')) return;
      input = el;
      if (el.name === 'age') target = picnic ? 'cake' : 'party';
      else if (currentPage !== 'names' || target === 'cake' || (el.name === 'from' && ['dark','party'].includes(target))) target = defaults[currentPage];
      render();
    },
    render(scene, items, selected, track) {
      cards = items;
      if (index !== selected && scene === 'photos') target = defaults.photos;
      index = selected;
      song = track;
      if (scene === 'secure') return;
      currentPage = scene;
      if (scene === 'photos') {
        crop.disabled = !cards[index]?.url;
        if (picnic) {
          updatePoses();
          $('#pick').hidden = cards.length === story.limit;
          $('#order-tip').textContent = 'Move photo';
          $('.photo-order').hidden = cards.length < 2;
        } else {
          const next = nextBlank();
          skip.hidden = cards.length < 3 || next < 0;
          $('#next span').textContent = cards.length < 3 ? 'Choose 3 photos' :
            next < 0 ? 'Write a letter' : next === index ? 'Write caption' : 'Write next caption';
          skip.textContent = cards.some(card => card.title.trim()) ? 'Skip remaining captions' : 'Skip captions';
        }
      }
      const options = choices(scene);
      if (!Object.hasOwn(options, target)) target = Object.keys(options)[0];
      const list = Object.entries(options);
      if (list.length !== scenes.length || list.some(([value, label], i) => scenes[i].value !== value || scenes[i].label !== label)) {
        scenes.replaceChildren(...list.map(([value, label]) => new Option(label, value)));
        scenes.disabled = list.length === 1;
      }
      scenes.value = target;
      status.textContent = label(scene);
      status.hidden = !status.textContent;
      play.setAttribute('aria-label', 'Play here · ' + options[target]);
      const counter = $('#photo-count');
      const summary = picnic
        ? cards.length + ' of ' + story.limit + ' photos · ' + (cards.length === story.limit ? 'Full' : 'Optional')
        : cards.length + ' of 5 photos · At least 3 required';
      if (counter.textContent !== summary) counter.textContent = summary;
      const loading = items.some(card => !card.url);
      stage.hidden = loading;
      play.disabled = loading;
      if (loading) {
        status.hidden = false;
        status.textContent = 'Loading your photos…';
        return;
      }
      const count = picnic ? 0 : Math.max(3, cards.length);
      // Wishes creates a fixed set of prints at mount. Only remount when
      // their number changes. Ordinary typing and selection stay in place.
      if (loadedCount !== count) {
        loadedCount = count;
        live.storyData = data();
        live.src = 'still.html';
      } else paint();
    },
    review(frame) {
      restoreFocus = input?.isConnected && !input.closest('[hidden]') ? input : document.activeElement;
      scroll = form.scrollTop;
      frame.birthdayStart = inspect ? { target, index, pose, stamp: showStamp() } : null;
      draft.hidden = !incomplete() && !frame.birthdayStart?.stamp;
      draft.textContent = [incomplete() ? 'Draft · Some details are missing.' : '',
        frame.birthdayStart?.stamp ? 'Example stamp · They choose their favourite.' : ''].filter(Boolean).join(' ');
    },
    returnToForm() {
      if (!restoreFocus || !restoreFocus.isConnected || restoreFocus.closest('[hidden]')) return;
      const active = target;
      restoreFocus.focus({preventScroll:true});
      target = active;
      form.scrollTop = scroll;
      render();
    },
  };
};
