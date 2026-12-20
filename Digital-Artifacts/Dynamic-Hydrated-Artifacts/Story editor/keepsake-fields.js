import { storyConfig } from './story-config.js';

// Preserve fixed positions in the illustrated letters, chapter labels and reply branches.
// Empty optional slots stay empty through the draft, checkout and recipient adapter.
export function keepsakeForm({ key, $, all, put, field, entry, group, sampleFields, optionLabel }) {
  const album = key === 'all-our-sundays';
  const bundle = key === 'for-those-days';
  const rose = key === 'the-rose-i-kept';
  const sorry = key === 'im-sorry-for-her' || key === 'im-sorry-for-him';
  if (!album && !bundle && !rose && !sorry) return;

  const sample = window.storyFields;
  const original = window.storySample;
  const names = $('[data-page=names]');
  const messages = $('[data-page=messages]');
  const letter = $('[data-page=letter]');
  const scalars = {};
  const lists = {};
  const add = (parent, k, label, max, optional = false) =>
    scalars[k] = entry(parent, k, label, max, sample[k], optional);
  function line(parent, k, i, label, max, optional = false) {
    const el = entry(parent, k + i, label, max, sample[k][i], optional);
    (lists[k] ||= []).push(el);
    return el;
  }
  field('to').maxLength = field('from').maxLength = sorry ? 32 : 24;
  field('letter').maxLength = album ? 130 : bundle ? 1600 : sorry ? 1200 : 3000;
  const heading = album ? 'Your invitation' : bundle ? 'Five letters' : rose ? 'Your story' : 'Your apology';
  const last = album ? 'Dedication' : bundle ? 'One last note' : sorry ? 'Your reflection' : 'Your letter';
  all('label:not(.sample-option), p, #envelopes', messages).forEach(el => el.remove());
  $('h1', messages).textContent = heading;
  $('h1', letter).textContent = $('.writing .sr', letter).textContent = last;
  optionLabel(names, rose ? 'Use sample names and date' : 'Use sample names');
  optionLabel(messages, album ? 'Use sample invitation' : bundle ? 'Use sample letters' : 'Use sample messages');
  optionLabel(letter, album ? 'Use sample dedication and chapter details' : rose ? 'Use sample letter and invitation' : 'Use sample writing');
  if (album) {
    put(messages, 'p', 'Their favourite photo will go on the invitation at the end of the album.', 'hint');
    add(messages, 'ending', 'Closing line', 50);
    add(messages, 'invite_title', 'What are you inviting them to?', 24);
    add(messages, 'invite_when', 'When', 34, true);
    add(messages, 'invite_where', 'Where', 38, true);
    add(messages, 'invite_note', 'A note for the invitation', 42, true);
    const extra = group(letter, 'Sign-off and chapter details (optional)');
    add(extra, 'sign', 'Sign-off', 25, true);
    put(extra, 'p', 'Add a place or date to each chapter you’re using.', 'hint');
    original.chapters.forEach(({ name }, i) => line(extra, 'dates', i, name, 32, true));
  }
  if (bundle) {
    add(messages, 'intro', 'Opening note', 200);
    put(messages, 'p', 'Leave dates blank to open the letters right away. A dated letter opens at midnight on their device. Anyone with access to the gift can still read the stored text.', 'hint');
    const until = new Date();
    const day = until.getDate();
    until.setMonth(until.getMonth() + 7, 0);
    until.setDate(Math.min(day, until.getDate()));
    const limit = [until.getFullYear(), until.getMonth() + 1, until.getDate()].map(n => String(n).padStart(2, '0')).join('-');
    ['Window', 'Seaside', 'Pond', 'Mount Fuji', 'Lotus'].forEach((art, i) => {
      const panel = group(messages, (i + 1) + ' · ' + art, !i);
      line(panel, 'occasions', i, 'Open when…', 46);
      line(panel, 'letters', i, 'Letter ' + (i + 1), 2400).rows = 8;
      line(panel, 'postscripts', i, 'P.S. on the print', 130, true);
      const date = line(panel, 'dates', i, 'Opening date', 10, true);
      date.type = 'date';
      date.max = limit;
      date.min = '0001-01-01';
    });
    add(group(letter, 'Sign-off (optional)'), 'sign', 'Sign-off for all five letters', 40, true);
  }
  if (rose) {
    add(names, 'date', 'Date to remember', 35, true);
    add(messages, 'opening', 'Opening line', 52);
    add(messages, 'beginning', 'How your story began', 560);
    const petals = group(messages, 'Five reasons I love you', true);
    sample.reasons.forEach((_, i) => line(petals, 'reasons', i, 'Petal ' + (i + 1), 195));
    const closing = group(letter, 'Invitation and bookmark', true);
    add(closing, 'closing', 'Ask them on a date', 75);
    add(closing, 'invitation', 'Your invitation', 320);
    add(closing, 'inscription', 'Bookmark inscription', 52);
    optionLabel($('[data-page=photos]'), 'Use sample titles and captions');
  }
  if (sorry) {
    add(messages, 'apology', 'What are you sorry for?', 320);
    add(messages, 'promise', 'What will you do differently?', 320);
    put(letter, 'p', 'The original responses are shown in each empty field. Leave them blank to keep those words.', 'hint');
    const moods = group(letter, 'Responses to their mood (optional)');
    original.messages.moods.forEach(({ name }, i) => {
      put(moods, 'h2', name);
      line(moods, 'responses', i, 'First response', 110, true);
      line(moods, 'notes', i, 'A note to go with it', 320, true);
    });
    const replies = group(letter, 'Answers to their reply (optional)');
    [...original.messages.choices.map(c => c.title), 'They write their own reply', 'They choose not to reply']
      .forEach((label, i) => line(replies, 'answers', i, label, 220, true));
  }
  function photo(slot, card, i, total) {
    if (rose) {
      const title = entry(slot, 'memory' + i, 'Memory title', 35, sample.titles[i]);
      title.value = card.memory || '';
      if (card.samples?.includes('memory')) sampleFields.add(title.name);
    } else {
      let end = 0;
      const chapter = original.chapters.find((_, j) => {
        end += Math.floor(total / 4) + Number(j < total % 4);
        return i < end;
      });
      put(slot, 'p', chapter.name + (i === 0 ? ' · Album cover' : ''), 'hint');
    }
    const caption = entry(slot, 'title' + i, 'Caption · ' + (i + 1), album ? 55 : 250, sample.captions[i], album);
    caption.value = card.title;
    if (card.titleSample) sampleFields.add(caption.name);
  }
  function syncPhotos(cards) {
    if (album) lists.dates.forEach((el, i) => {
      el.disabled = el.parentElement.hidden = i >= cards.length;
      if (el.disabled) {
        el.value = '';
        sampleFields.delete(el.name);
      }
    });
  }
  function restore(data) {
    for (const [k, input] of Object.entries(scalars)) input.value = data[k] || '';
    for (const [k, inputs] of Object.entries(lists)) inputs.forEach((el, i) => el.value = data[k]?.[i] || '');
  }
  function writing(cards, preview = false) {
    const read = el => el.value.trim() ? el.value : preview && el.required ? el.dataset.example : '';
    const data = {};
    for (const [k, el] of Object.entries(scalars)) data[k] = read(el);
    for (const [k, inputs] of Object.entries(lists)) data[k] = inputs.map(read);
    if (rose) data.titles = cards.map((c, i) => c.memory?.trim() ? c.memory : preview ? sample.titles[i] : '');
    return data;
  }
  function preview(cards, song, read) {
    const data = { ...writing(cards, true), recipient: read('to'), sender: read('from'), message: read('letter') };
    if (song) data.music = [song.url];
    if (album || rose) {
      data.photos = cards.length ? cards.map(c => c.url) : [sample.photos[0]];
      data.captions = data.photos.map((_, i) => cards[i]?.title.trim() ? cards[i].title : rose ? sample.captions[i] : '');
      if (rose && !cards.length) data.titles = [sample.titles[0]];
    }
    if (bundle) data.dates = data.dates.map((v, i) => lists.dates[i].validity.valid ? v : '');
    return storyConfig(data, url => url, original);
  }
  function live(parent, el) {
    const input = el || $('[name]', messages);
    const panel = input.closest('details');
    put(parent, 'p', panel ? $('summary', panel).textContent : heading, 'dedication');
    const value = field => field.value.trim() || (field.required ? field.dataset.example : '');
    const lines = panel && bundle ? all('[name]', panel).map(value) : [value(input)];
    put(parent, 'article', lines.filter(Boolean).join('\n\n') || input.placeholder, 'letter');
  }
  function check(page) {
    if (bundle && page === 'messages') {
      const invalid = lists.dates.find(el => !el.validity.valid);
      if (invalid) return [invalid, 'Choose a valid date within the six-month hosting period, or leave it blank.'];
    }
  }
  return {
    album, bundle, rose, sorry, personal: true, noMusic: bundle || rose, noPhotos: bundle || sorry,
    limit: album ? 12 : rose ? 4 : 0, minimum: album || rose ? 1 : 0,
    track: original.music, nextMessage: album ? 'Write invitation' : bundle ? 'Write letters' : rose ? 'Write story' : 'Write apology',
    nextLetter: album ? 'Write dedication' : bundle ? 'Write last note' : sorry ? 'Write reflection' : 'Write a letter',
    tip: album ? 'Keep the original waltz or choose a song for the album.' : 'Keep the original music or choose your own song.',
    photoHint: album ? 'Add 1–12 photos in reading order. The first becomes the cover. Photos are split across up to four chapters.'
      : 'Add 1–4 memories. Each one needs a title and a caption.',
    restore, save: writing, photo, syncPhotos, preview, live, check,
  };
}
