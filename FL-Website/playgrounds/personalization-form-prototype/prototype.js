import { field, gifts, songFormats } from './gift-forms.js';

const byId = id => document.getElementById(id);
const valentineKey = 'valentine-edition';
const photoTypes = ['image/jpeg', 'image/png', 'image/webp'];
const samplePhotos = Array.from({ length: 5 }, (_, index) => `assets/mene${index + 1}.jpg`);
const megabyte = 1024 * 1024;
const timeline = [
  ['meeting', 'The First Meeting', 'The moment our eyes met and everything quietly changed.'],
  ['date', 'First Date', 'Coffee, nervous smiles, and hours of endless laughter.'],
  ['proposal', 'The Proposal', 'Under the stars, you said yes and made me the happiest person alive!'],
];
const requiredMessages = {
  sender: 'Enter your name.',
  recipient: 'Enter their name.',
  meeting: 'Choose your first meeting date.',
  date: 'Choose your first date.',
  proposal: 'Choose your proposal day.',
  letter: 'Write a message for them.',
  story: 'Write your story.',
  promise: 'Add a message for the scratch card.',
  bucket: 'Add one thing you want to do together.',
};
const textFields = 'input:not([type="file"], [type="checkbox"]), textarea';
const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });
const formatDate = value => dateFormat.format(new Date(value + 'T00:00:00Z'));

function fieldIssue(control) {
  if (control.validity.badInput) return 'Choose a valid date.';
  if (control.required && !control.value.trim()) return requiredMessages[control.id] || 'Write a promise for this photo.';
  if (control.type === 'date' && !control.validity.valid) return 'Choose a valid date.';
  if (control.validity.patternMismatch) {
    return control.id === 'pin' ? 'Enter exactly four digits.' : 'Enter a username using only letters, numbers, periods or underscores.';
  }
  return '';
}

function renderFieldIssue(control, message) {
  const error = control.form.querySelector('#' + control.id + '-error');
  if (error) error.textContent = message;
  if (message) control.setAttribute('aria-invalid', 'true');
  else control.removeAttribute('aria-invalid');
}

function setupPhotos(form, gift) {
  if (!gift.photoCount) return;

  const photos = Array(gift.photoCount).fill(null);
  const photoList = form.querySelector('#photos');
  const photoError = form.querySelector('#photos-error');
  const photoCount = form.querySelector('#photo-count');
  const promiseSlots = [...photoList.querySelectorAll('[data-promise-photo]')];
  const sequentialPhotos = gift.sequentialPhotos === true;
  const slots = photos.map((_, index) => {
    const tile = byId('photo-template').content.firstElementChild.cloneNode(true);
    const number = index + 1;
    const input = tile.querySelector('input');
    const [earlier, later, remove] = tile.querySelectorAll('.photo-actions button');

    tile.querySelector('.photo-number').textContent = number;
    earlier.setAttribute('aria-label', `Move photo ${number} earlier`);
    later.setAttribute('aria-label', `Move photo ${number} later`);
    remove.setAttribute('aria-label', `Remove photo ${number}`);
    earlier.hidden = later.hidden = sequentialPhotos || Boolean(promiseSlots.length);
    earlier.disabled = index === 0;
    later.disabled = index === photos.length - 1;

    input.addEventListener('change', () => {
      const file = input.files[0];
      input.value = '';
      if (!file) return;
      if (!photoTypes.includes(file.type) || !file.size || file.size > 10 * megabyte) {
        photoError.textContent = 'Choose a JPG, PNG or WebP photo up to 10 MB.';
        return;
      }
      const key = [file.name, file.size, file.lastModified].join('|');
      if (photos.some((photo, slot) => slot !== index && photo?.key === key)) {
        photoError.textContent = 'That photo is already in another slot. Choose a different photo.';
        return;
      }
      discardPhoto(index);
      photos[index] = { key, url: URL.createObjectURL(file) };
      updatePhotos();
    });

    for (const control of [earlier, later]) {
      control.addEventListener('click', () => {
        const destination = index + Number(control.dataset.move);
        [photos[index], photos[destination]] = [photos[destination], photos[index]];
        updatePhotos();
        const nextTile = slots[destination].tile;
        const next = nextTile.querySelector(`[data-move="${control.dataset.move}"]`);
        (next.disabled ? nextTile.querySelector('[data-remove]') : next).focus();
      });
    }

    remove.addEventListener('click', () => {
      discardPhoto(index);
      if (sequentialPhotos) {
        photos.splice(index, 1);
        photos.push(null);
      } else photos[index] = null;
      updatePhotos();
      input.focus();
    });

    (promiseSlots[index] || photoList).append(tile);
    return { tile, input };
  });

  function discardPhoto(index) {
    if (photos[index]?.key) URL.revokeObjectURL(photos[index].url);
  }

  function updatePhotos() {
    const count = photos.filter(Boolean).length;
    photoCount.textContent = `${count} of ${gift.photoCount} added`;
    photoError.textContent = '';
    slots.forEach(({ tile, input }, index) => {
      const photo = photos[index];
      const image = tile.querySelector('img');
      const text = photo ? 'Replace photo' : 'Add photo';
      tile.hidden = sequentialPhotos && index > count;
      image.hidden = !photo;
      if (photo) image.src = photo.url;
      else image.removeAttribute('src');
      tile.querySelector('.plus').hidden = Boolean(photo);
      tile.querySelector('.photo-choose-text').textContent = text;
      tile.querySelector('.photo-actions').hidden = !photo;
      input.setAttribute('aria-label', `${text} ${index + 1}`);
      input.removeAttribute('aria-invalid');
    });
  }

  updatePhotos();
  return {
    get selected() { return photos.filter(Boolean); },
    fillSamples() {
      const unused = [...samplePhotos, ...(gift.extraSamplePhotos ?? [])]
        .filter(url => !photos.some(photo => photo?.url === url));
      for (let index = 0; index < photos.length && unused.length > 0; index++) {
        if (!photos[index]) photos[index] = { url: unused.shift() };
      }
      updatePhotos();
    },
    validate() {
      slots.forEach(({ input }) => input.removeAttribute('aria-invalid'));
      const firstEmpty = photos.indexOf(null);
      if (firstEmpty === -1) return;
      const input = slots[firstEmpty].input;
      input.setAttribute('aria-invalid', 'true');
      photoError.textContent = gift.photoError;
    },
  };
}

function setupSongs(form) {
  const existing = form.querySelector('#existing-songs');
  if (!existing) return;

  const songs = [null, null];
  const details = form.querySelector('#custom-songs');
  const error = form.querySelector('#songs-error');
  const saved = form.querySelector('#saved-songs');
  const slots = [...form.querySelectorAll('.song-slot')];
  const inputs = slots.map(slot => slot.querySelector('input'));

  function updateSongs() {
    saved.hidden = !existing.checked || !songs.some(Boolean);
    error.textContent = '';
    slots.forEach((slot, index) => {
      const song = songs[index];
      slot.querySelector('.song-name').textContent = song?.name || `Song ${index + 1}`;
      slot.querySelector('label span').textContent = song ? 'Replace song' : 'Choose song';
      inputs[index].removeAttribute('aria-invalid');
      slot.querySelector('.song-actions').hidden = !song;
      const audio = slot.querySelector('audio');
      audio.hidden = !song;
      if (song && audio.getAttribute('src') !== song.url) audio.src = song.url;
      if (!song && audio.hasAttribute('src')) {
        audio.removeAttribute('src');
        audio.load();
      }
    });
  }

  slots.forEach((slot, index) => {
    const input = inputs[index];
    input.addEventListener('change', () => {
      const file = input.files[0];
      input.value = '';
      if (!file) return;
      const format = file.name.split('.').at(-1).toLowerCase();
      const sizeLimit = (format === 'mp3' ? 20 : 50) * megabyte;
      if (!songFormats.includes(format) || !file.size || file.size > sizeLimit) {
        error.textContent = 'Choose a supported song within the size limit.';
        return;
      }
      if (songs[index]) URL.revokeObjectURL(songs[index].url);
      songs[index] = { name: file.name, url: URL.createObjectURL(file) };
      existing.checked = false;
      updateSongs();
    });
    slot.querySelector('[data-remove]').addEventListener('click', () => {
      URL.revokeObjectURL(songs[index].url);
      songs[index] = null;
      if (!songs.some(Boolean)) existing.checked = true;
      updateSongs();
      input.focus();
    });
    slot.querySelector('[data-move]').addEventListener('click', () => {
      [songs[0], songs[1]] = [songs[1], songs[0]];
      updateSongs();
      slots[1 - index].querySelector('[data-move]').focus();
    });
  });

  existing.addEventListener('change', () => {
    if (!existing.checked) details.open = true;
    updateSongs();
  });

  return {
    get summary() {
      return existing.checked ? 'Existing songs' : songs.filter(Boolean).map(song => song.name).join('\n');
    },
    validate() {
      if (existing.checked || songs.some(Boolean)) return;
      details.open = true;
      inputs[0].setAttribute('aria-invalid', 'true');
      error.textContent = 'Choose a song or select Use existing songs.';
    },
  };
}

function setupDates(form) {
  const list = form.querySelector('#date-list');
  if (!list) return;
  const addButton = form.querySelector('#add-date');
  const minimumError = form.querySelector('#special-dates-error');
  const minDates = 5;
  const maxDates = 12;
  const months = [
    { name: 'January', days: 31 }, { name: 'February', days: 29 }, { name: 'March', days: 31 },
    { name: 'April', days: 30 }, { name: 'May', days: 31 }, { name: 'June', days: 30 },
    { name: 'July', days: 31 }, { name: 'August', days: 31 }, { name: 'September', days: 30 },
    { name: 'October', days: 31 }, { name: 'November', days: 30 }, { name: 'December', days: 31 },
  ];
  const dayOptions = Array.from({ length: 31 }, (_, index) => [index + 1, index + 1]);
  const monthOptions = months.map(({ name }, index) => [index + 1, name]);
  let nextId = 0;

  function dateFields() {
    return Array.from(list.children, row => {
      const [day, month] = row.querySelectorAll('select');
      return { day, month };
    });
  }

  function updateDates() {
    const rows = [...list.children];
    rows.forEach((row, index) => {
      row.querySelector('strong').textContent = `Special date ${index + 1}`;
      const remove = row.querySelector('button');
      remove.setAttribute('aria-label', `Remove date ${index + 1}`);
      remove.hidden = rows.length <= 1;
    });
    addButton.disabled = rows.length === maxDates;
  }

  function addDate() {
    const id = `special-date-${++nextId}`;
    const row = document.createElement('div');
    row.className = 'repeatable-date';
    row.innerHTML = `
      <div class="date-heading">
        <strong id="${id}-label">Special date</strong>
        <button class="button" type="button">Remove</button>
      </div>
      <div class="fields date-parts" role="group" aria-labelledby="${id}-label">
        ${field(`${id}-day`, 'Day', { options: dayOptions })}
        ${field(`${id}-month`, 'Month', { options: monthOptions })}
      </div>`;
    const [day, month] = row.querySelectorAll('select');
    row.addEventListener('change', () => {
      renderFieldIssue(day, '');
      renderFieldIssue(month, '');
      minimumError.textContent = '';
    });
    row.querySelector('button').addEventListener('click', () => {
      const next = row.nextElementSibling || row.previousElementSibling;
      row.remove();
      updateDates();
      (next?.querySelector('select') || addButton).focus();
    });
    list.append(row);
    updateDates();
    return { day, month };
  }

  addDate();
  addButton.addEventListener('click', () => {
    minimumError.textContent = '';
    addDate().day.focus();
  });
  return {
    fillSamples(values) {
      const dates = dateFields();
      if (dates.some(({ day, month }) => day.value || month.value)) return;
      for (const [index, value] of values.slice(0, maxDates).entries()) {
        const { day, month } = dates[index] ?? addDate();
        const [, sampleMonth, sampleDay] = value.split('-');
        day.value = String(Number(sampleDay));
        month.value = String(Number(sampleMonth));
        renderFieldIssue(day, '');
        renderFieldIssue(month, '');
      }
      minimumError.textContent = '';
    },
    validate() {
      let filled = 0;
      let firstEmptyDay;
      for (const { day, month } of dateFields()) {
        renderFieldIssue(day, '');
        renderFieldIssue(month, '');
        if (!day.value && !month.value) {
          firstEmptyDay ??= day;
        } else if (!day.value) {
          renderFieldIssue(day, 'Choose a day.');
        } else if (!month.value) {
          renderFieldIssue(month, 'Choose a month.');
        } else {
          const { name, days } = months[Number(month.value) - 1];
          if (Number(day.value) > days) renderFieldIssue(day, `Choose a day from 1 to ${days} for ${name}.`);
          else filled++;
        }
      }
      minimumError.textContent = '';
      if (filled >= minDates) return;
      minimumError.textContent = 'Add at least five special dates to continue.';
      return firstEmptyDay ?? addButton;
    },
    reviewEntries() {
      return dateFields().flatMap(({ day, month }, index) => {
        if (!day.value || !month.value) return [];
        const { name } = months[Number(month.value) - 1];
        return [[`Special date ${index + 1}`, `${day.value} ${name.slice(0, 3)}`]];
      });
    },
  };
}

function prepareForm(form, gift) {
  const photos = setupPhotos(form, gift);
  const songs = setupSongs(form);
  const dates = setupDates(form);
  const counters = [...form.querySelectorAll('.character-count')].map(counter => {
    const control = form.querySelector('#' + counter.id.replace(/-count$/, ''));
    const isStory = control.id === 'story';
    const limit = isStory ? 4000 : control.maxLength;
    const update = () => {
      const characters = isStory ? Array.from(control.value) : control.value;
      if (isStory && characters.length > limit) control.value = characters.slice(0, limit).join('');
      counter.textContent = `${Math.min(characters.length, limit).toLocaleString()} / ${limit.toLocaleString()}`;
    };
    control.addEventListener('input', update);
    update();
    return update;
  });

  form.addEventListener('focusout', ({ target }) => {
    if (target.matches(textFields) && (target.value || target.validity.badInput || target.hasAttribute('aria-invalid'))) {
      renderFieldIssue(target, fieldIssue(target));
    }
  });
  form.addEventListener('input', ({ target }) => {
    if (target.matches(textFields) && target.hasAttribute('aria-invalid')) renderFieldIssue(target, fieldIssue(target));
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    photos?.validate();
    songs?.validate();
    for (const control of form.querySelectorAll(textFields)) {
      renderFieldIssue(control, fieldIssue(control));
    }
    const missingDateControl = dates?.validate();
    const first = form.querySelector('[aria-invalid="true"]') ?? missingDateControl;
    byId('form-status').textContent = first ? 'Check the highlighted fields.' : '';
    if (first) {
      const disclosure = first.closest('details');
      if (disclosure) disclosure.open = true;
      first.focus({ preventScroll: true });
      (first.closest('.photo-tile, .song-slot') || first).scrollIntoView({ block: 'center' });
      return;
    }
    showReview();
  });

  return {
    form, gift, photos, songs, dates,
    fillSamples() {
      for (const [id, value] of Object.entries(gift.sample || {})) {
        const control = form.querySelector('#' + id);
        if (!control.value.trim()) control.value = value;
        renderFieldIssue(control, fieldIssue(control));
        const disclosure = control.closest('details');
        if (disclosure) disclosure.open = true;
      }
      counters.forEach(update => update());
      photos?.fillSamples();
      if (gift.dates) dates.fillSamples(gift.dates);
    },
  };
}

const giftForms = new Map([[valentineKey, prepareForm(byId('gift-form'), gifts[valentineKey])]]);
let activeKey = valentineKey;
let active = giftForms.get(activeKey);
const switcher = byId('gift-switcher');

function switchForm(key) {
  if (!giftForms.has(key)) {
    const gift = gifts[key];
    const form = document.createElement('form');
    form.id = 'gift-form';
    form.noValidate = true;
    form.innerHTML = gift.sections.join('');
    giftForms.set(key, prepareForm(form, gift));
  }
  const next = giftForms.get(key);
  if (next !== active) {
    active.form.querySelectorAll('audio').forEach(audio => audio.pause());
    active.form.replaceWith(next.form);
    active = next;
  }
  activeKey = key;
  switcher.value = key;
  const { gift, form } = active;
  document.title = gift.title + ' · Personalisation prototype';
  byId('gift-title').textContent = gift.title;
  byId('gift-cover').src = 'assets/' + gift.cover;
  byId('form-status').textContent = '';
  byId('sample-status').textContent = '';
  const links = [...form.querySelectorAll('.form-section')].map(section => {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = '#' + section.id;
    link.textContent = section.querySelector('h2').textContent;
    section.tabIndex = -1;
    link.addEventListener('click', event => {
      event.preventDefault();
      section.focus({ preventScroll: true });
      section.scrollIntoView({ block: 'start' });
    });
    item.append(link);
    return item;
  });
  byId('section-links').replaceChildren(...links);
}

switcher.replaceChildren(...Object.entries(gifts).map(([key, gift]) => new Option(gift.title, key)));
switchForm(valentineKey);
switcher.addEventListener('change', () => switchForm(switcher.value));
byId('sample').addEventListener('click', () => {
  active.fillSamples();
  byId('sample-status').textContent = 'Sample details added to the empty fields.';
  byId('form-status').textContent = '';
});

function bucketEntries() {
  return [...byId('bucket-list').querySelectorAll('input')].map(control => control.value.trim()).filter(Boolean);
}

function renderValentineReview() {
  const preview = byId('timeline-preview');
  preview.replaceChildren();
  for (const [id, title, fallback] of timeline) {
    const item = document.createElement('li');
    const heading = document.createElement('h3');
    const date = document.createElement('time');
    const note = document.createElement('p');
    heading.textContent = title;
    date.dateTime = byId(id).value;
    date.textContent = formatDate(date.dateTime);
    note.textContent = byId(id + '-note').value.trim() || fallback;
    item.append(heading, date, note);
    preview.append(item);
  }
  byId('bucket-preview').replaceChildren(...bucketEntries().map(text => {
    const item = document.createElement('li');
    item.textContent = text;
    return item;
  }));
}

function renderGiftDetails() {
  const rows = Array.from(active.form.querySelectorAll('input[type="text"], input[type="date"], textarea'))
    .filter(control => control.value.trim())
    .map(control => [
      control.labels[0].textContent.trim().replace(/\s*(?:\*|\(optional\))$/, ''),
      control.type === 'date' ? formatDate(control.value) : control.value.trim(),
    ]);
  if (active.dates) rows.push(...active.dates.reviewEntries());
  if (active.photos) rows.push(['Photos', active.photos.selected.length + ' selected']);
  if (active.songs) rows.push(['Songs', active.songs.summary]);
  byId('review-details').replaceChildren(...rows.map(([label, value]) => {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = label;
    detail.textContent = value;
    row.append(term, detail);
    return row;
  }));
}

function showReview() {
  const isValentine = activeKey === valentineKey;
  byId('valentine-review').hidden = !isValentine;
  byId('review-details').hidden = isValentine;
  byId('open-gift-preview').hidden = !isValentine;
  byId('review-intro').textContent = isValentine
    ? 'Here are your timeline and bucket list. In the store, you’d continue to delivery.'
    : `Review the details for ${active.gift.title}. In the store, you’d continue to delivery.`;
  if (isValentine) renderValentineReview();
  else renderGiftDetails();
  byId('review').showModal();
}

const giftReview = byId('gift-review');
const giftPreviewFrame = byId('gift-preview-frame');
byId('open-gift-preview').addEventListener('click', () => {
  const payload = {
    sender: byId('sender').value.trim(),
    recipient: byId('recipient').value.trim(),
    first_meeting: byId('meeting').value,
    first_date: byId('date').value,
    proposal_date: byId('proposal').value,
    timeline_descriptions: timeline.map(([id]) => byId(id + '-note').value.trim()),
    photos: active.photos.selected.map((photo, id) => ({ id, url: new URL(photo.url, location.href).href })),
    message: byId('letter').value.trim(),
    promise: byId('promise').value.trim(),
    bucket_list: bucketEntries(),
    final_message: byId('final-note').value.trim(),
  };
  const frame = document.createElement('iframe');
  frame.title = 'Valentine Edition gift preview';
  frame.src = './gift-preview/';
  frame.addEventListener('load', () => {
    frame.contentWindow?.postMessage({ type: 'valentine-form-preview', payload }, location.origin);
  }, { once: true });
  byId('review').close();
  giftPreviewFrame.replaceChildren(frame);
  giftReview.showModal();
});
byId('close-gift-preview').addEventListener('click', () => giftReview.close());
giftReview.addEventListener('close', () => giftPreviewFrame.replaceChildren());
byId('back-to-form').addEventListener('click', () => byId('review').close());
