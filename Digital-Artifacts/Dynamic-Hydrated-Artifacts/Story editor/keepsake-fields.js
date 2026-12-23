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
    const until = new Date();
    const day = until.getDate();
    until.setMonth(until.getMonth() + 7, 0);
    until.setDate(Math.min(day, until.getDate()));
    const limit = [until.getFullYear(), until.getMonth() + 1, until.getDate()].map(n => String(n).padStart(2, '0')).join('-');
    original.letters.forEach((_, i) => {
      const panel = group(messages, 'Letter ' + (i + 1), !i);
      line(panel, 'occasions', i, 'Open when…', 46);
      line(panel, 'letters', i, 'Letter ' + (i + 1), 2400).rows = 8;
      const date = line(panel, 'dates', i, 'Keep sealed until', 10, true);
      date.type = 'date';
      date.max = limit;
      date.min = '0001-01-01';
    });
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
    if (album) {
      let end = 0;
      const chapter = original.chapters.find((_, j) => {
        end += Math.floor(total / 4) + Number(j < total % 4);
        return i < end;
      });
      put(slot, 'p', chapter.name + (i === 0 ? ' · Album cover' : ''), 'hint');
    }
    const caption = entry(slot, 'title' + i, 'Caption · ' + ((card.slot ?? i) + 1), album ? 55 : 250, sample.captions[card.slot ?? i], album);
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
  // Keep the existing order format and any words saved before these fields were retired.
  let fixed = {};
  function restore(data) {
    if (bundle) {
      // Refresh only untouched examples from the previous editor.
      if (sampleFields.has('letter')) field('letter').value = original.closing;
      fixed = {
        intro: sampleFields.delete('intro') || !data.intro?.trim() ? original.opening : data.intro,
        sign: sampleFields.delete('sign') ? '' : data.sign || '',
        postscripts: original.letters.map((_, i) => sampleFields.delete('postscripts' + i) ? '' : data.postscripts?.[i] || ''),
      };
    }
    for (const [k, input] of Object.entries(scalars)) input.value = data[k] || '';
    for (const [k, inputs] of Object.entries(lists)) inputs.forEach((el, i) => el.value = data[k]?.[i] || '');
  }
  function writing(preview = false) {
    const read = el => el.value.trim() ? el.value : preview && el.required ? el.dataset.example : '';
    const data = { ...fixed };
    for (const [k, el] of Object.entries(scalars)) data[k] = read(el);
    for (const [k, inputs] of Object.entries(lists)) data[k] = inputs.map(read);
    return data;
  }
  function preview(cards, song, read) {
    const data = { ...writing(true), recipient: read('to'), sender: read('from'), message: read('letter') };
    if (song) data.music = [song.url];
    if (album || rose) {
      data.photos = cards.length ? cards.map(c => c.url) : [sample.photos[0]];
      data.captions = data.photos.map((_, i) => cards[i]?.title.trim() ? cards[i].title : rose ? sample.captions[cards[i]?.slot ?? i] : '');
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
      : 'Add 1–4 photos and a caption for each.',
    // Only the local draft remembers gaps. Checkout sends the occupied photos in order.
    restore, save: cards => rose ? { ...writing(), photoSlots: cards.map(c => c.slot).join('') } : writing(),
    photo, syncPhotos, preview, live, check,
  };
}
