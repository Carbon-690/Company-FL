import { keepsakeForm } from './keepsake-fields.js';
import { storyConfig } from './story-config.js';

// The common editor owns files, the PIN, preview and navigation. These controls
// write only the extra story fields. Example values never enter a saved draft
// unless the buyer explicitly turns on the sample option.
window.createStoryForm = function ({ key, $, all, put, action, field, changed, sampleFields }) {
  const sample = window.storyFields;
  const annual = key === 'a-year-together', exam = key.endsWith('-board-exam');
  const picnic = key === 'birthday-picnic', air = key === 'birthday-airmail';
  const page = name => $('[data-page="' + name + '"]');
  const names = page('names'), messages = page('messages'), letter = page('letter');
  const months = 'January February March April May June July August September October November December'.split(' ');
  const count = (n, fn) => Array.from({length: n}, (_, i) => fn(i));
  const optionLabel = (area, label) => $('.sample-option', area).lastChild.textContent = label;
  const select = (input, options) => {
    input.replaceChildren(new Option('Choose…', ''), ...options.map(v => new Option(v, v)));
  };
  function entry(parent, name, label, max, example, optional = false, options) {
    const wrap = put(parent, 'label', label + (optional ? ' (optional)' : ''), 'story-field');
    const el = put(wrap, options ? 'select' : max > 70 ? 'textarea' : 'input');
    el.name = name;
    el.required = !optional;
    if (options) select(el, options);
    else {
      el.maxLength = max;
      if (el.tagName === 'TEXTAREA') el.rows = max > 140 ? 4 : 2;
    }
    el.dataset.example = el.placeholder = example || '';
    return el;
  }
  const group = (parent, title, open = false) => {
    const el = put(parent, 'details', '', 'story-group');
    el.open = open;
    put(el, 'summary', title);
    return el;
  };
  const keepsake = keepsakeForm({ key, $, all, put, field, entry, group, sampleFields, optionLabel });
  if (keepsake) return keepsake;
  const scalar = [];
  function add(parent, name, label, max, optional = false) {
    scalar.push(name);
    return entry(parent, name, label, max, sample[name], optional);
  }
  const numeric = (parent, name, label, max, pattern, optional) => {
    const el = add(parent, name, label, max, optional);
    el.inputMode = 'numeric';
    el.pattern = pattern;
  };
  field('to').maxLength = field('from').maxLength = exam ? 32 : air ? 25 : 24;
  field('letter').maxLength = exam ? 600 : annual ? 2400 : 3000;
  optionLabel(names, exam ? 'Use sample names' : 'Use sample details');
  if (air || picnic) numeric(names, 'age', picnic ? 'Age on their birthday (required)' : 'Age on their birthday', 3, '[1-9][0-9]{0,2}');
  if (annual) {
    numeric(names, 'year', 'Year together', 4, '[1-9][0-9]{3}');
    numeric(names, 'days', 'Days spent together', 3, '0|[1-9][0-9]{0,2}');

    const songTab = put($('nav'), 'button', 'Song');
    songTab.dataset.go = 'song';
    const note = $('.music-note').cloneNode(true);
    note.removeAttribute('class');
    note.setAttribute('aria-hidden', 'true');
    songTab.prepend(note);
    $('[data-go=letter]').before(songTab);

    const song = put($('form'), 'section', '', 'page');
    song.dataset.page = 'song';
    song.hidden = true;
    letter.before(song);
    put(put(song, 'h1', 'Our '), 'i', 'song');
    song.append($('.soundtrack'), $('#track-tip'));
    $('.track-info span').textContent = 'Your record';
    $('.soundtrack').setAttribute('aria-label', 'Record player music');
    $('#song-file').setAttribute('aria-label', 'Upload a song for the record player');
    add(song, 'track', 'Record title', 36);
    numeric(song, 'plays', 'Times you played it', 6, '0|[1-9][0-9]{0,5}');
    add(song, 'artist', 'Line beneath the title', 55, true);
    song.append($('.sample-option', names).cloneNode(true));
    optionLabel(song, 'Fill blank song details with examples');
  }
  if (picnic) {
    $('.track-info span').textContent = 'Voice note (optional)';
    $('#song-file').setAttribute('aria-label', 'Upload a voice note');
    $('#original-song').textContent = 'Remove voice note';
    $('.soundtrack').setAttribute('aria-label', 'Voice note');
    $('.writing', letter).before($('.soundtrack'));
  }
  const advanced = picnic ? null : group(letter, 'More personal touches (optional)');
  if (air) add(advanced, 'sign', 'Sign-off', 100, true);
  if (air) add(advanced, 'goodbye', 'Last wish', 68, true);
  if (annual) {
    add(advanced, 'postscript', 'Note on the sixth photo', 29, true);
  }
  if (exam) {
    $('h1', letter).textContent = 'Opening letter';
    add(advanced, 'closing_note', 'Note after the exam', 300, true);
  }
  all('label:not(.sample-option), p, #envelopes', messages).forEach(el => el.remove());
  const title = exam ? 'Your questions' : annual ? 'Your year' : 'Balloons & plans';
  $('h1', messages).textContent = title;
  optionLabel(messages, exam ? 'Use sample questions' : 'Use sample messages');
  if (exam) $('[data-go=messages]').lastChild.textContent = 'Questions';
  const groups = put(messages, 'div');
  const lists = {};
  function line(parent, name, label, i, max, optional = false) {
    (lists[name] ||= []).push(entry(parent, name + i, label, max, sample[name][i], optional));
  }
  if (air) {
    put(groups, 'p', 'Write 1–5 reasons to celebrate them. Each one goes inside a balloon.', 'hint');
    count(5, i => line(groups, 'notes', 'Balloon ' + (i+1), i, 108, i > 0));
    put(groups, 'p', 'They’ll choose one of these three birthday plans.', 'tip');
    count(3, i => {
      const panel = group(groups, 'Plan ' + (i+1), !i);
      line(panel, 'plan_titles', 'Plan title', i, 32);
      line(panel, 'plan_details', 'What you’ll do', i, 71);
    });
  }
  if (annual) {
    const counts = put(groups, 'div', '', 'year-counts');
    count(6, i => {
      line(counts, 'stat_values', sample.stat_labels[i], i, 8);
      lists.stat_values[i].inputMode = 'numeric';
    });
    const vows = put(groups, 'div', '', 'year-promises');
    put(vows, 'h2', 'Promises for next year');
    count(4, i => line(vows, 'promises', 'Promise ' + (i+1), i, 88));
  }

  // Keep each question's answer in range when adding or removing choices.
  const letters = 'ABCDEF';
  const questions = () => all('.question', groups);
  let addQuestion;
  function question(data, focus = false) {
    const i = questions().length;
    const hint = sample.questions[i % sample.questions.length];
    const panel = group(groups, 'Question ' + (i + 1), !i || focus);
    panel.classList.add('question');
    const prefix = 'q' + i + '_';
    const part = (key, label, max, optional, options) => {
      const el = entry(panel, prefix + key, label, max, hint[key], optional, options);
      el.value = data?.[key] || '';
      return el;
    };
    const prompt = part('question', 'Question', 120);
    const answers = put(panel, 'div');
    const tools = put(panel, 'div', '', 'story-actions');
    const more = action(tools, '+ Choice', () => { choice(); update(); changed(); $('label:last-child input', answers).focus(); });
    const less = action(tools, 'Remove last choice', () => {
      sampleFields.delete($('label:last-child input', answers).name);
      answers.lastElementChild.remove();
      update();
      changed();
    });
    const right = part('answer', 'Correct answer', 1, false, []);
    part('reaction', 'When they get it right', 120, true);
    part('dare', 'Dare if they miss', 120);
    function choice(v = '') {
      const j = answers.children.length;
      const el = entry(answers, prefix + 'choice' + j, 'Choice ' + letters[j], 60, hint.choices[j] || 'Another guess ' + letters[j]);
      el.value = v;
    }
    function update() {
      const n = answers.children.length;
      more.disabled = n >= 6;
      less.disabled = n <= 2;
      const previous = right.value;
      select(right, [...letters.slice(0, n)]);
      right.value = previous;
      if (!right.value) sampleFields.delete(right.name);
      right.dataset.example = n >= letters.indexOf(hint.answer)+1 ? hint.answer : 'A';
    }
    (data?.choices || ['', '', '', '']).forEach(choice);
    update();
    right.value = data?.answer || '';
    if (focus) {
      questions().slice(0,-1).forEach(el => el.open = false);
      prompt.focus();
    }
  }
  function updateQuiz() {
    const n = questions().length;
    addQuestion.disabled = n >= 20;
    $('#remove-question').disabled = n <= 1;
    $('#question-count').textContent = n + (n === 1 ? ' question' : ' questions') + ' of 20';
  }
  if (exam) {
    put(messages, 'p', 'Give each question 2–6 choices. A correct answer earns a hug.', 'hint').after(groups);
    const actions = put(messages, 'div', '', 'story-actions');
    addQuestion = action(actions, '+ Question', () => { question(null, true); updateQuiz(); changed(); });
    addQuestion.id = 'add-question';
    action(actions, 'Remove last question', () => {
      const last = questions().at(-1);
      all('[name]', last).forEach(el => sampleFields.delete(el.name));
      last.remove();
      questions().at(-1).open = true;
      updateQuiz();
      changed();
    }).id = 'remove-question';
    put(messages, 'p', '', 'hint').id = 'question-count';
  }
  const val = (input, preview) => input.value.trim() ? input.value : preview && input.required ? input.dataset.example : '';
  // Keep earlier buyers' endings intact without adding them to new letters.
  let legacyEnding = {}, restoredPoses;
  const poses = Array(4).fill(null);
  function syncPhotos(cards) {
    if (!picnic) return;
    poses.forEach((card, i) => {
      if (restoredPoses) {
        const slot = restoredPoses[i];
        poses[i] = slot === '0' ? 'art:'+i : /^art:[0-3]$/.test(slot) ? slot : cards[Number(slot)-1] || null;
      } else if (typeof card !== 'string' && !cards.includes(card)) poses[i] = null;
    });
    restoredPoses = null;
  }
  function cameraPhotos(cards) {
    if (!picnic || !poses.some(Boolean)) return {};
    // A blank is skipped. Old drafts used zero for the original illustration.
    return { pose_photos: poses.map(card => !card ? '' : typeof card === 'string' ? card : String(cards.indexOf(card)+1)) };
  }
  // Fixed copy still travels in the original gift payload. Keep any wording
  // the buyer wrote before these fields were retired, including custom units.
  let yearCopy;
  function setYearCopy(d) {
    const keep = (value, fallback) => value?.trim() ? value : fallback;
    const lines = key => sample[key].map((text, i) => keep(d[key]?.[i], text));
    yearCopy = {
      intro: keep(d.intro, sample.intro),
      day_note: keep(d.day_note, sample.day_note),
      closing: keep(d.closing, sample.closing),
      stat_labels: lines('stat_labels'),
      stat_notes: lines('stat_notes'),
    };
    lists.stat_values.forEach((input, i) => {
      const unit = yearCopy.stat_labels[i];
      input.parentElement.firstChild.textContent = unit[0].toUpperCase() + unit.slice(1);
    });
  }
  if (annual) setYearCopy({});
  function writing(preview = false) {
    const d = Object.fromEntries(scalar.map(k => [k, field(k).disabled ? '' : val(field(k), preview)]));
    for (const [k, items] of Object.entries(lists)) d[k] = items.map(el => val(el, preview));
    if (annual) Object.assign(d, yearCopy);
    if (air && preview) d.notes = d.notes.filter(Boolean);
    if (exam) d.questions = questions().map((panel,i) => {
      const read = k => val(field('q'+i+'_'+k), preview);
      return { question: read('question'), choices: all('input', panel).map(el => val(el, preview)),
        answer: read('answer'), reaction: read('reaction'), dare: read('dare') };
    });
    return d;
  }
  function restore(d) {
    scalar.forEach(k => field(k).value = d[k] || '');
    for (const [k, items] of Object.entries(lists)) items.forEach((el, i) => el.value = d[k]?.[i] || '');
    if (advanced) advanced.open = false;
    if (annual) setYearCopy(d);
    if (picnic) {
      legacyEnding = Object.fromEntries(['sign', 'ps'].filter(k => d[k]?.trim()).map(k => [k,d[k]]));
      restoredPoses = d.pose_photos || [];
    }
    if (exam) {
      groups.replaceChildren();
      (d.questions?.length ? d.questions : [null]).forEach(q => question(q));
      updateQuiz();
    }
  }

  function photo(slot, card, i) {
    const position = card.slot ?? i;
    if (annual && position === 5) {
      put(slot, 'p', 'They’ll uncover this photo inside your letter. It also appears on the card with photo 1.', 'hint');
      return;
    }
    if (annual) {
      const month = entry(slot, 'month'+i, 'Month', 9, sample.months[position], false, months);
      month.value = card.month || '';
      if (card.samples?.includes('month')) sampleFields.add(month.name);
    }
    const caption = entry(slot, 'title'+i, (air ? 'Caption' : 'Photo note') + ' · ' + (position+1),
      annual ? 150 : air ? 62 : 110, sample.captions[position % sample.captions.length], picnic);
    caption.value = card.title;
    if (card.titleSample) sampleFields.add(caption.name);
  }
  function photoWriting(cards, preview = false) {
    const countPhotos = Math.max(cards.length, preview ? minimum : 0);
    const photos = count(countPhotos, i => cards[i]?.url || sample.photos[i]);
    const memoryCount = annual ? Math.min(countPhotos, 5) : countPhotos;
    const gather = (key, attr) => count(memoryCount, i => cards[i]?.[attr]?.trim() ? cards[i][attr]
      : preview && !picnic ? sample[key][i % sample[key].length] : '');
    return { photos, captions: gather('captions', 'title'), ...(annual && { months: gather('months', 'month') }) };
  }
  function save(cards) {
    const d = { ...writing(), ...legacyEnding, ...cameraPhotos(cards) };
    if (annual) {
      d.months = photoWriting(cards).months;
      d.photoSlots = cards.map(card => card.slot).join('');
    }
    return d;
  }
  function preview(cards, song, read) {
    const d = { ...writing(true), ...legacyEnding, ...cameraPhotos(cards), recipient: read('to'), sender: read('from'), message: read('letter') };
    if (!exam) Object.assign(d, photoWriting(cards, true));
    if (song) d[picnic ? 'voice' : 'music'] = [song.url];
    if (air || picnic) {
      if (!field('age').validity.valid) d.age = picnic ? '' : sample.age;
    }
    if (annual) {
      for (const k of ['year','plays','days']) if (!field(k).validity.valid) d[k] = sample[k];
      if (Number(d.year) > 9998) d.year = sample.year;
      if (Number(d.days) > maxDays(d.year)) d.days = sample.days;
    }
    return storyConfig(d, url => url, window.storySample);
  }
  const maxDays = y => new Date(Number(y), 1, 29).getMonth() === 1 ? 366 : 365;
  function check(name) {
    if (name === 'names') {
      if (picnic && (!field('to').value.trim() || !field('from').value.trim())) return;
      if ((air || picnic) && !field('age').validity.valid) return [field('age'), 'Enter an age from 1 to 999.'];
      if (annual) {
        if (!field('year').validity.valid || Number(field('year').value) > 9998) return [field('year'), 'Enter a year from 1000 to 9998.'];
        const days = maxDays(field('year').value);
        if (!field('days').validity.valid || Number(field('days').value) > days) return [field('days'), 'Enter 0 to ' + days + ' days.'];
      }
    }
    if (annual && name === 'song' && field('track').value.trim() && !field('plays').validity.valid)
      return [field('plays'), 'Enter a play count from 0 to 999999.'];
  }
  function live(parent, el) {
    const panel = el?.closest('details');
    const root = panel || (exam ? questions()[0] : messages);
    const current = panel || exam ? all('[name]',root) : [el || $('[name]', root)];
    put(parent,'p', panel || exam ? $('summary', root).textContent : title, 'dedication');
    if (exam) {
      const card = put(parent, 'article', '', 'letter quiz-copy');
      const [prompt, ...fields] = current;
      put(card, 'p', val(prompt, true));
      const labels = { answer: 'Correct answer', reaction: 'If they get it right', dare: 'Dare if they miss' };
      for (const input of fields) {
        const name = input.name.split('_')[1];
        if (name.startsWith('choice')) put(card, 'p', letters[Number(name.at(-1))] + '. ' + val(input, true));
        else {
          put(card, 'strong', labels[name]);
          put(card, 'p', val(input, true) || (name === 'reaction' ? 'I owe you a hug!' : ''));
        }
      }
      return;
    }
    const lines = current.map(input => val(input, true)).filter(Boolean);
    put(parent,'article',lines.join('\n'), 'letter');
  }
  const minimum = annual ? 5 : air ? 1 : 0;
  return {
    minimum, limit: annual ? 6 : 8, annual, picnic, exam, air,
    track: annual ? 'assets/song.mp3' : window.storySample.music,
    photoHint: annual ? 'Choose a month and write a note for each of your five photos. An optional sixth photo goes inside the letter.'
      : picnic ? 'Add up to 8 photos or skip this step. Each photo can have a note.' : 'Add 1–8 photos with a caption for each.',
    tip: annual ? 'Keep the original song or upload yours. The title and play count also appear on the saved card.'
      : exam ? 'Keep the original waltz or add a song of your own.' : '',
    restore, save, photo, preview, live, check, ...(picnic && { poses, syncPhotos }),
  };
};
