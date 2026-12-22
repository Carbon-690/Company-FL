import { storyConfig } from './story-config.js';
import { bank } from './questions.js';

const girlfriend = document.body.dataset.key === 'girlfriend-board-exam';
const subject = girlfriend ? 'she' : 'he';
const object = girlfriend ? 'her' : 'him';
const pickHint = `Tap the answer ${subject} should pick.`;
const greeting = girlfriend ? window.storySample.letter : 'I have a little challenge for you. Let’s see how well you know me.\n\nEvery right answer gets you a hug. Get one wrong and I get to dare you. Ready, love?';
const letters = 'ABCDEF';
const goal = 5;
const max = 20;
const hugs = ['I owe you a hug!', 'You remembered! Come collect your hug.', 'How do you know me so well?', girlfriend ? 'That’s my girl. One big hug for you!' : 'That’s my boy. One big hug for you!'];
const dares = [
  'Give me a nickname and tell me why it fits.', 'Send me a voice note that will make me blush.',
  'Describe me in three emojis and let me guess what they mean.', 'Tell me your favourite memory of us in one sentence.',
  'Draw a tiny portrait of us in thirty seconds.', 'Make up a silly little rhyme about me.',
  'Tell me something you noticed about me when we first met.', 'Send me a photo of something around you that reminds you of me.',
  'Name three things we should do on our next date.', 'Tell me the worst pickup line you can think of.',
  'Give me an award and make a tiny speech about why I won.', 'Send me a song that could play over our end credits.',
  'Invent a secret handshake for us.', 'Write a review of our relationship as if it were a movie.',
  'Tell me the first thing you’d do if I knocked on your door right now.', 'Find a GIF that shows how you feel when you see my name.',
  'Make up a holiday just for us. How would we celebrate?', 'Give our love story a very dramatic title.',
  'Tell me one thing about me that still surprises you.', 'Make up a new way to say “I love you” without using those words.',
];

const correct = q => letters.indexOf(q.answer || '?');
const sourceOf = q => bank.find(card => card.question === q?.question &&
  card.choices.length === q.choices.length && card.choices.every((v, i) => q.choices[i] === v));
const blank = value => !value?.trim();
function problem(q) {
  if (blank(q.question)) return ['prompt', `What would you like to ask ${object}?`];
  if (correct(q) < 0 || correct(q) >= q.choices.length || blank(q.choices[correct(q)]))
    return ['right', `Add the answer ${subject} should pick.`];
  const guesses = q.choices.filter((_, i) => i !== correct(q));
  const seen = new Set([q.choices[correct(q)].trim().toLowerCase()]);
  if (!guesses.length) return ['guess0', `Give ${object} one other answer to choose from.`];
  for (const [i, guess] of guesses.entries()) {
    if (blank(guess)) return ['guess' + i, 'Fill in this guess or remove it.'];
    const key = guess.trim().toLowerCase();
    if (seen.has(key)) return ['guess' + i, `Make the answers different so ${subject} can tell them apart.`];
    seen.add(key);
  }
  if (blank(q.dare)) return ['dare', 'Add a dare or use the suggested one.'];
}

// Keep the saved question structure identical to the recipient's. Browsing
// suggestions never adds an answer or a fictional memory to the order.
window.createStoryForm = ({ $, put, action, field, changed, report, clearFieldError }) => {
  const names = $('[data-page=names]'), quiz = $('[data-page=messages]'), note = $('[data-page=letter]');
  const form = $('form'), next = $('#next span');
  const image = (area, path, style) => {
    const img = put(area, 'img', '', style);
    img.alt = '';
    img.src = 'assets/' + path + '.webp';
    return img;
  };
  const icon = (button, name) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const use = document.createElementNS(svg.namespaceURI, 'use');
    use.setAttribute('href', '#' + name);
    svg.setAttribute('aria-hidden', 'true');
    svg.append(use);
    button.prepend(svg);
    return button;
  };
  const jump = () => {
    clearFieldError();
    form.scrollTop = 0;
    window.scrollTo(0, 0);
    const h = $('h1', quiz);
    h.tabIndex = -1;
    h.focus({preventScroll:true});
  };
  $('[data-go=messages]').lastChild.textContent = 'Quiz';
  $('[data-go=letter]').remove();
  $('.sample-option', names).remove();
  const front = put(names, 'div', '', 'intro');
  names.prepend(front);
  image(front, 'cover', 'cover');
  front.append($('h1', names));
  put(front, 'p', `Pick five answers. See how many ${subject} gets right.`, 'caption');
  field('to').closest('label').firstChild.textContent = girlfriend ? 'Her name' : 'His name';
  field('to').maxLength = field('from').maxLength = 32;
  const music = put(document.body, 'dialog', '', 'music-settings');
  music.setAttribute('aria-label', 'Background music');
  const openMusic = () => { if (!music.open) music.showModal(); };
  const settings = action($('.preview-actions'), '', openMusic, 'icon music-settings-button');
  settings.setAttribute('aria-label', 'Background music');
  settings.append($('.music-note').cloneNode(true));
  $('.preview-actions').prepend(settings);
  music.append($('.soundtrack'), $('#track-tip'));
  action(music, 'Done', () => music.close(), 'main');

  note.remove();

  let questions, mode, index, card, reviewing, undo, cancelEdit, queue;
  const count = () => questions.filter(q => !problem(q)).length;
  const defaults = () => ({
    reaction: hugs[index % hugs.length],
    dare: dares.find(item => !questions.some((q, i) => i !== index && q.dare === item)),
  });
  function showMode(name) {
    mode = name;
    quiz.dataset.mode = name;
    quiz.replaceChildren();
    labels();
  }
  function position() {
    $('.progress', quiz)?.remove();
    const row = put(quiz, 'div', '', 'progress');
    quiz.prepend(row);
    const n = count();
    const target = Math.max(goal, questions.length, index + 1);
    const step = put(row, 'span', 'Question ' + (index + 1) + (target === goal ? ' of 5' : ''));
    if (target === goal) {
      const hearts = put(step, 'span', '', 'hearts');
      hearts.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < goal; i++) put(hearts, 'span', '♥', questions[i] && !problem(questions[i]) ? 'filled' : '');
    }
    if (n) action(row, 'Review (' + n + ') ›', () => { undo = null; summary(); jump(); }, 'ready');
  }
  function suggested() {
    // Show the starter set in order, then rotate the remaining questions.
    const used = q => questions.some(item => item.question === q.question);
    const at = queue.findIndex(q => q !== card && !used(q));
    const [pick] = queue.splice(at, 1);
    queue.push(pick);
    return pick;
  }
  function play(i, review = false, suggestion) {
    index = i;
    reviewing = review;
    const saved = suggestion ? null : questions[index];
    if (saved && !sourceOf(saved)) return edit(saved);
    const q = saved?.answer ? saved : null;
    card = saved ? sourceOf(saved) : suggestion || suggested();
    showMode('play');
    position();
    const main = put(quiz, 'div', '', 'challenge');
    const lead = put(main, 'div', '', 'intro');
    const art = image(lead, 'exam/' + (index+1) + (q ? '-hug' : '-question'), 'pose');
    const h = put(lead, 'h1', card.question);
    h.id = 'question';
    put(lead, 'p', '', 'caption cue');
    cue();
    const panel = put(main, 'div', '', 'answer-panel');
    const answers = put(panel, 'div', '', 'answers');
    answers.setAttribute('role', 'group');
    answers.setAttribute('aria-labelledby', 'question');
    const buttons = card.choices.map((choice, i) => {
      const b = action(answers, choice, () => choose(i), 'option');
      b.setAttribute('aria-pressed', String(!!q && correct(q) === i));
      const label = put(b, 'span', letters[i]);
      label.setAttribute('aria-hidden','true');
      b.prepend(label);
      return b;
    });
    const options = put(panel, 'div', '', 'options');
    const questionAction = (area, text, click, style) => {
      const button = action(area, '', click, style);
      const label = put(button, 'span', text);
      put(label, 'span', ' question', 'long-label');
      button.setAttribute('aria-label', label.textContent);
      return button;
    };
    icon(questionAction(options, 'Swap', swap), 'turn');
    icon(action(options, 'Edit', () => {
      edit(sourceOf(questions[index]) === card ? questions[index] : null);
      jump();
    }), 'edit');
    if (undo) action(options, 'Undo swap', restoreRemoved);
    const reveal = put(panel, 'div', '', 'reveal');
    if (q) feedback(reveal, q, card.replies[correct(q)], card.dare);
    if (!q && !reviewing && !undo) questionAction(panel, '+ Write my own', () => { edit(null, true); jump(); }, 'own');

    function choose(i) {
      const current = questions[index];
      const old = current?.answer && sourceOf(current) === card ? current : null;
      if (old && correct(old) === i) return;
      const reaction = old && old.reaction !== card.replies[correct(old)] ? old.reaction : card.replies[i];
      const chosen = { question: card.question, choices: [...card.choices], answer: letters[i], reaction, dare: old?.dare || card.dare };
      questions[index] = chosen;
      buttons.forEach((button,j) => button.setAttribute('aria-pressed', String(i === j)));
      art.src = 'assets/exam/' + (index+1) + '-hug.webp';
      art.classList.remove('celebrate');
      void art.offsetWidth;
      art.classList.add('celebrate');
      position();
      $('.own', panel)?.remove();
      feedback(reveal, chosen, card.replies[i], card.dare);
      changed();
    }
  }
  function cue() {
    const hint = $('.cue', quiz);
    if (hint) hint.textContent = 'Tap the answer ' + (field('to').value.trim() || subject) + ' should pick.';
  }
  function feedback(area, q, hug, dare) {
    area.replaceChildren();
    const details = put(area, 'details', '', 'extra');
    put(details, 'summary', 'Hug reply & dare');
    details.ontoggle = () => {
      if (details.open) details.scrollIntoView({block:'nearest'});
    };
    for (const [name, label, fallback] of [['reaction', `If ${subject} gets it right`, hug], ['dare', `If ${subject} misses`, dare]]) {
      const wrap = put(details, 'label', label);
      const input = put(wrap, 'textarea');
      input.name = name;
      input.rows = 2;
      input.maxLength = 120;
      input.placeholder = name === 'reaction' ? 'I owe you a hug!' : fallback;
      input.value = q[name] || '';
      input.oninput = () => {
        q[name] = input.value.trim() ? input.value : '';
        if (mode === 'play') position();
      };
      action(details, 'Use suggestion', () => {
        q[name] = input.value = fallback;
        if (mode === 'play') position();
        changed();
      }, 'suggest');
    }
  }
  function swap() {
    // Browse without changing the saved answer until another is picked.
    if (questions[index] && !undo) undo = {index, question: questions[index], replacing: true};
    play(index, reviewing, suggested());
    jump();
  }
  function edit(original, custom = false) {
    const before = questions[index];
    const from = mode;
    const fallback = defaults();
    const base = original || (custom ? null : card);
    const source = sourceOf(base);
    const draft = {
      question: base?.question || '', choices: [...(base?.choices || ['', ''])], answer: original?.answer || '',
      reaction: original ? original.reaction || '' : fallback.reaction, dare: original?.dare ?? fallback.dare,
    };
    const key = correct(draft);
    const needsPick = base && key < 0;
    const entered = draft.choices[key];
    showMode('edit');
    questions[index] = draft;
    put(quiz, 'h1', custom ? 'An inside joke?' : 'Edit question');
    put(quiz, 'p', needsPick ? 'Tap the circle beside the right answer.' : `Write it the way ${subject}’ll read it.`, 'caption');
    const editField = (area, name, label, value, hint, multiline = false) => {
      const wrap = put(area, 'label', label);
      const input = put(wrap, multiline ? 'textarea' : 'input');
      input.name = name;
      input.value = value;
      input.placeholder = hint;
      input.maxLength = multiline ? 120 : 60;
      if (multiline) input.rows = 2;
      input.oninput = sync;
      return input;
    };
    const prompt = editField(quiz, 'prompt', 'Your question', draft.question, 'What do I always say before we hang up?', true);
    const right = needsPick ? null : editField(quiz, 'right', 'The right answer', entered || '', 'One more minute');
    const guesses = put(quiz, 'div', '', 'guesses');
    const more = action(quiz, '+ Another guess', () => {
      addGuess('');
      sync();
      changed();
      $('div:last-child input', guesses).focus();
    }, 'more');
    let chosen;
    function addGuess(value) {
      const row = put(guesses, 'div');
      const input = editField(row, '', 'Other guess', value, `Another answer ${subject} might pick`);
      if (needsPick) {
        const pick = action(row, '✓', () => {
          chosen = input;
          sync();
          changed();
        }, 'choose-right');
        row.prepend(pick);
      }
      action(row, '×', () => {
        row.remove();
        sync();
        changed();
        more.focus();
      }, 'remove-guess');
    }
    draft.choices.forEach((v, i) => {
      if (needsPick || i !== (key < 0 ? 0 : key)) addGuess(v);
    });
    const box = put(quiz, 'div', '', 'reveal');
    feedback(box, draft, fallback.reaction, fallback.dare);
    // Keep a custom answer in the same place across preview, reload and delivery.
    // When the number of choices changes, include every position in the draw.
    let slot = key;
    function sync() {
      const inputs = [...guesses.querySelectorAll('input')];
      const size = inputs.length + (needsPick ? 0 : 1);
      if (needsPick) slot = inputs.indexOf(chosen);
      else if (slot < 0 || size !== draft.choices.length) slot = Math.floor(Math.random() * size);
      let other = 0;
      inputs.forEach((el, i) => {
        const row = el.closest('div');
        el.name = chosen === el ? 'right' : 'guess' + other++;
        el.parentNode.firstChild.textContent = needsPick ? 'Answer ' + (i + 1) : 'Other guess' + (inputs.length > 1 ? ' ' + (i + 1) : '');
        const remove = $('.remove-guess', row);
        remove.hidden = size === 2;
        remove.setAttribute('aria-label', 'Remove guess ' + (i + 1));
        if (needsPick) {
          const pick = $('.choose-right', row);
          pick.setAttribute('aria-pressed', String(chosen === el));
          pick.setAttribute('aria-label', 'Mark answer ' + (i+1) + ' as correct');
        }
      });
      more.hidden = size >= 6;
      draft.question = prompt.value;
      draft.choices = inputs.map(el => el.value);
      if (right) draft.choices.splice(slot, 0, right.value);
      draft.answer = letters[slot] || '';
      if (!source) return;
      // Only replace generated feedback. Preserve the sender’s own words.
      const answer = source.question === draft.question ? source.choices.indexOf(draft.choices[slot]) : -1;
      if (source.replies.includes(draft.reaction) || draft.reaction === fallback.reaction)
        draft.reaction = field('reaction').value = source.replies[answer] || fallback.reaction;
      if (draft.dare === source.dare || draft.dare === fallback.dare)
        draft.dare = field('dare').value = answer >= 0 ? source.dare : fallback.dare;
    }
    cancelEdit = () => {
      if (before) questions[index] = before;
      else questions.splice(index, 1);
      if (from === 'list' || (before && !sourceOf(before))) summary();
      else play(index, reviewing, before && sourceOf(before) === card ? undefined : card);
      changed();
      jump();
    };
    sync();
    changed();
  }
  function summary() {
    showMode('list');
    const intro = put(quiz, 'div', '', 'intro');
    image(intro, 'exam/3-hug', 'pose');
    const n = count();
    put(intro, 'h1', n === 1 ? '1 question ready' : n + ' questions ready');
    put(intro, 'p', questions.length ? 'Tap a question to change it.' : 'Pick a question or write your own.', 'caption');
    if (undo && !undo.replacing) action(quiz, 'Undo removal', restoreRemoved, 'undo');
    const list = put(quiz, 'ol', '', 'selected');
    questions.forEach((q, i) => {
      const row = put(list, 'li');
      const entry = action(row, '', () => {
        undo = null;
        play(i, true);
        jump();
      }, 'open-card');
      put(entry, 'span', q.question || 'Your question');
      put(entry, 'strong', problem(q) ? 'Finish this question' : '✓ ' + q.choices[correct(q)]);
      entry.setAttribute('aria-label', 'Edit question ' + (i+1) + '. ' + q.question);
      action(row, '×', () => {
        undo = {index: i, question: questions.splice(i, 1)[0]};
        summary();
        changed();
        $('.undo', quiz).focus();
      }, 'remove').setAttribute('aria-label', 'Remove question ' + (i+1));
    });
    if (questions.length < max) {
      const plus = put(quiz, 'div', '', 'add');
      list.before(plus);
      action(plus, '+ Pick another', () => {
        undo = null;
        play(questions.length, true);
        jump();
      }, 'subtle');
      action(plus, '+ Write my own', () => {
        undo = null;
        reviewing = true;
        index = questions.length;
        edit(null, true);
        jump();
      }, 'subtle');
    }
  }
  function restoreRemoved() {
    questions.splice(undo.index, undo.replacing ? 1 : 0, undo.question);
    const i = undo.index, swap = undo.replacing;
    undo = null;
    if (swap) play(i, reviewing);
    else summary();
    changed();
    jump();
  }
  function check(page) {
    if (page !== 'messages') return;
    if (!questions.length) {
      if (mode === 'list') return [$('.add button', quiz), `Pick at least one question for ${object}.`];
      return [$('.option', quiz), pickHint];
    }
    const i = questions.findIndex(problem);
    if (i < 0) return;
    if (mode === 'list' || i !== index) {
      undo = null;
      play(i, true);
    }
    if (mode === 'play' && !questions[i].answer) return [$('.option', quiz), pickHint];
    const [input, text] = problem(questions[i]);
    const target = field(input) || $('.choose-right', quiz) || $('.option', quiz);
    return [target, target.classList.contains('choose-right') ? 'Choose the right answer.' : text];
  }
  function advance() {
    if (mode === 'list') return false;
    if (mode === 'play' && (!questions[index]?.answer || sourceOf(questions[index]) !== card)) {
      report($('.option', quiz), pickHint);
      return true;
    }
    const error = check('messages');
    if (error) { report(...error); return true; }
    undo = null;
    if (reviewing || index+1 >= goal) summary();
    else play(index+1);
    jump();
    return true;
  }
  function previous() {
    if (mode === 'edit') { cancelEdit(); return true; }
    if (undo?.replacing && sourceOf(questions[index]) !== card) { restoreRemoved(); return true; }
    undo = null;
    if (mode === 'list' && questions.length) play(questions.length-1);
    else if (mode === 'play' && reviewing) summary();
    else if (mode === 'play' && index > 0) play(index-1);
    else return false;
    jump();
    return true;
  }
  function restore(data) {
    questions = structuredClone(data.questions || []);
    undo = null;
    queue = bank.slice();
    card = null;
    if (questions.length >= goal || questions.some(problem)) summary();
    else play(questions.length);
  }
  function save() {
    // Include the fixed sign-off for existing recipient versions.
    return { questions: structuredClone(questions), closing_note: window.storySample.closingNote };
  }
  function preview(cards, song, read) {
    return storyConfig({
      ...save(), recipient: read('to'), sender: read('from'), message: greeting,
      ...(song && {music:[song.url]}),
    }, url => url, window.storySample);
  }
  function labels() {
    $('#previous').lastChild.textContent = mode === 'edit' ? 'Cancel' : 'Back';
    next.textContent = mode === 'list' ? 'Secure your gift' : mode === 'edit' ? 'Save question'
      : reviewing || index + 1 >= goal ? 'Review quiz' : 'Next question';
  }
  function enter(page) {
    if (page === 'messages') {
      cue();
      labels();
    } else {
      $('#previous').lastChild.textContent = 'Back';
    }
  }
  return {
    exam: true, guided: true, fixedLetter: greeting, minimum: 0, limit: 0, track: window.storySample.music,
    tip: 'Keep the original waltz or choose your own song.',
    save, restore, previous, advance, enter, check, preview, openMusic,
  };
};
