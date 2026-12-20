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
  const numeric = (name, label, max, pattern, optional) => {
    const el = add(names, name, label, max, optional);
    el.inputMode = 'numeric';
    el.pattern = pattern;
  };
  field('to').maxLength = field('from').maxLength = exam ? 32 : air ? 25 : 24;
  field('letter').maxLength = exam ? 600 : annual ? 2400 : 3000;
  optionLabel(names, exam ? 'Use sample names' : 'Use sample details');
  if (air || picnic) numeric('age', 'Age on their birthday', 3, '[1-9][0-9]{0,2}', picnic);
  if (annual) {
    numeric('year', 'Year together', 4, '[1-9][0-9]{3}');
    numeric('days', 'Days spent together', 3, '0|[1-9][0-9]{0,2}');
    add(names, 'track', 'Record title', 36);
    numeric('plays', 'Times you played it', 6, '0|[1-9][0-9]{0,5}');
    add(names, 'artist', 'Line beneath the title', 55, true);
    $('.track-info span').textContent = 'Your record';
  }
  if (picnic) {
    $('.track-info span').textContent = 'Voice note (optional)';
    $('#song-file').setAttribute('aria-label', 'Upload a voice note');
    $('#original-song').textContent = 'Remove voice note';
    $('.soundtrack').setAttribute('aria-label', 'Voice note');
    $('.writing', letter).before($('.soundtrack'));
  }
  const advanced = group(letter, 'More personal touches (optional)');
  if (air || picnic) add(advanced, 'sign', 'Sign-off', air ? 100 : 80, true);
  if (air) add(advanced, 'goodbye', 'Last wish', 68, true);
  if (picnic) {
    add(advanced, 'ps', 'P.S.', 270, true);
    add(advanced, 'caption', 'Instant photo caption', 52, true);
    add(advanced, 'ticket_title', 'Invitation title', 35, true);
    add(advanced, 'ticket_note', 'Invitation details', 110, true);
  }
  if (annual) {
    add(advanced, 'closing', 'Sign-off', 30, true);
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
    add(groups, 'intro', 'Opening note', 180);
    add(groups, 'day_note', 'Calendar note', 145);
    put(groups, 'p', 'Use {rest} to show how many days you spent apart.', 'hint');
    count(6, i => {
      const panel = group(groups, 'Highlight ' + (i+1), !i);
      line(panel, 'stat_values', 'Number', i, 8);
      line(panel, 'stat_labels', 'What you counted', i, 30);
      line(panel, 'stat_notes', 'The story behind it', i, 210);
    });
    const vows = group(groups, 'Four promises');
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
  function writing(preview = false) {
    const d = Object.fromEntries(scalar.map(k => [k, field(k).disabled ? '' : val(field(k), preview)]));
    for (const [k, items] of Object.entries(lists)) d[k] = items.map(el => val(el, preview));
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
    advanced.open = false;
    if (exam) {
      groups.replaceChildren();
      (d.questions?.length ? d.questions : [null]).forEach(q => question(q));
      updateQuiz();
    }
  }

  function photo(slot, card, i) {
    if (annual && i === 5) {
      put(slot, 'p', 'The sixth photo is a surprise inside the letter. Add a note under Letter.', 'hint');
      return;
    }
    if (annual) {
      const title = entry(slot, 'memory'+i, 'Memory title', 29, sample.titles[i]);
      title.value = card.memory || '';
      const month = entry(slot, 'month'+i, 'Month', 9, sample.months[i], false, months);
      month.value = card.month || '';
      for (const el of [title, month]) if (card.samples?.includes(el.name.replace(/\d+$/, ''))) sampleFields.add(el.name);
    }
    const caption = entry(slot, 'title'+i, (air ? 'Caption' : 'Photo note') + ' · ' + (i+1),
      annual ? 150 : air ? 62 : 110, sample.captions[i % sample.captions.length], picnic);
    caption.value = card.title;
    if (card.titleSample) sampleFields.add(caption.name);
  }
  function photoWriting(cards, preview = false) {
    const countPhotos = Math.max(cards.length, preview ? minimum : 0);
    const photos = count(countPhotos, i => cards[i]?.url || sample.photos[i]);
    const memoryCount = annual ? Math.min(countPhotos, 5) : countPhotos;
    const gather = (key, attr) => count(memoryCount, i => cards[i]?.[attr]?.trim() ? cards[i][attr]
      : preview && !picnic ? sample[key][i % sample[key].length] : '');
    return { photos, captions: gather('captions', 'title'), ...(annual && { titles: gather('titles', 'memory'), months: gather('months', 'month') }) };
  }
  function save(cards) {
    const d = writing();
    if (annual) {
      const { titles, months } = photoWriting(cards);
      Object.assign(d, { titles, months });
    }
    return d;
  }
  function preview(cards, song, read) {
    const d = { ...writing(true), recipient: read('to'), sender: read('from'), message: read('letter') };
    if (!exam) Object.assign(d, photoWriting(cards, true));
    if (song) d[picnic ? 'voice' : 'music'] = [song.url];
    if (picnic && d.ticket_note && !d.ticket_title.trim()) d.ticket_title = sample.ticket_title;
    if (air || picnic) {
      if (d.age && !field('age').validity.valid) d.age = sample.age;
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
      if ((air || picnic) && !field('age').validity.valid) return [field('age'), 'Enter an age from 1 to 999.'];
      if (annual) {
        if (!field('year').validity.valid || Number(field('year').value) > 9998) return [field('year'), 'Enter a year from 1000 to 9998.'];
        const days = maxDays(field('year').value);
        if (!field('days').validity.valid || Number(field('days').value) > days) return [field('days'), 'Enter 0 to ' + days + ' days.'];
        if (!field('plays').validity.valid) return [field('plays'), 'Enter a play count from 0 to 999999.'];
      }
    }
    if (picnic && name === 'letter' && field('ticket_note').value.trim() && !field('ticket_title').value.trim())
      return [field('ticket_title'), 'Add a title for this invitation.'];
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
    photoHint: annual ? 'Add five memories with a title, month and note. An optional sixth photo goes inside the letter.'
      : picnic ? 'Add up to 8 photos or skip this step. Each photo can have a note.' : 'Add 1–8 photos with a caption for each.',
    tip: annual ? 'Choose the song for your record. The background score stays the same.'
      : exam ? 'Keep the original waltz or add a song of your own.' : '',
    restore, save, photo, preview, live, check,
  };
};
