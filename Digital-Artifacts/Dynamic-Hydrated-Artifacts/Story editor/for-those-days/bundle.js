'use strict';

window.createBundlePreview = function ({ $, all, field, put, action, render, story, changed, sampleFields, clearFieldError }) {
  const form = $('form');
  const names = $('[data-page=names]'), letters = $('[data-page=messages]'), ending = $('[data-page=letter]');
  const hint = (parent, text) => put(parent, 'p', text, 'bundle-hint');
  const label = input => input.closest('label');
  const filled = input => !!input.value.trim();
  const examples = (page, text) => {
    const option = $('.sample-option', page);
    option.lastChild.textContent = text;
    return option;
  };
  const heading = (page, html, text) => {
    const title = $('h1', page);
    title.innerHTML = html;
    title.after(hint(page, text));
  };
  $('[data-go=messages]').lastChild.textContent = 'Letters';
  $('[data-go=letter]').lastChild.textContent = 'Last note';
  $('#preview span').textContent = 'Play gift';
  $('#preview').setAttribute('aria-label', 'Play gift from the start');
  heading(names, 'Address the <i>bundle</i>', 'They’ll untie five letters from you. We add your names to the notes and their reply postcard.');
  names.append(examples(names, 'Try the example names'));
  heading(letters, 'Five <i>letters</i>', 'Choose a moment for each letter, then write what you’d like them to hear.');
  examples(letters, 'Fill blank occasions and letters with examples');
  heading(ending, 'One last <i>note</i>', 'They’ll see this after folding the last letter they can open that day.');
  examples(ending, 'Use the example note');
  field('letter').rows = 6;

  let section, index = 0, target, current, returning, inspect = false;
  const picker = put(letters, 'div', '', 'letter-picker');
  const row = put(picker, 'div', '', 'picker-title');
  put(row, 'h2', 'Choose a letter');
  const progress = put(row, 'span');
  progress.setAttribute('role', 'status');
  const buttons = put(picker, 'div', '', 'letter-tabs');
  buttons.setAttribute('role', 'group');
  buttons.setAttribute('aria-label', 'Choose a letter to edit');
  const panels = all('details', letters).map((group, i) => {
    const [when, body, date] = all('[name]', group);
    const title = 'Letter ' + (i+1);
    const pick = action(buttons, String(i+1), () => {
      choose(i);
      picker.scrollIntoView({block:'start'});
    });
    const panel = put(letters, 'section', '', 'letter-panel');
    panel.setAttribute('aria-label', title);
    const bar = put(panel, 'div', '', 'picker-title');
    put(bar, 'h2', title);
    const suggest = action(bar, '', () => {
      const blanks = [when, body].filter(input => !filled(input));
      for (const input of blanks) {
        input.value = input.dataset.example;
        sampleFields.add(input.name);
      }
      current = blanks.at(-1);
      target = current === when ? 'sleeve' : 'reading';
      current.focus({preventScroll:true});
      changed();
    }, 'use-example');
    body.rows = 6;
    label(body).firstChild.textContent = 'Your letter';
    panel.append(label(when), label(body), label(date));
    const help = hint(panel, 'Leave blank to open right away. Pick a date to keep this letter sealed until midnight on their device. This won’t delay delivery or protect the text.');
    help.id = 'date-help-' + i;
    date.setAttribute('aria-describedby', help.id);
    group.remove();
    return {when, body, date, title, panel, pick, suggest};
  });
  const more = action(letters, '', () => {
    const next = panels.findIndex((slot, i) => i > index && !complete(slot));
    choose(next < 0 ? panels.findIndex(slot => !complete(slot)) : next);
    panels[index].pick.focus({preventScroll:true});
    picker.scrollIntoView({block:'start'});
  }, 'next-letter');
  function complete(slot) {
    return filled(slot.when) && filled(slot.body) && slot.date.validity.valid;
  }
  function update() {
    const count = panels.filter(complete).length;
    progress.textContent = count + ' of 5 ready';
    panels.forEach(({panel, pick, title, suggest, when, body}, i) => {
      panel.hidden = i !== index;
      pick.setAttribute('aria-pressed', String(i === index));
      pick.classList.toggle('ready', complete(panels[i]));
      pick.setAttribute('aria-label', [title, when.value.trim(), complete(panels[i]) ? 'ready' : 'unfinished'].filter(Boolean).join(', '));
      suggest.hidden = filled(when) && filled(body);
      suggest.textContent = !filled(when) && !filled(body) ? 'Use example' : filled(when) ? 'Use example letter' : 'Use example occasion';
    });
    more.hidden = !panels.some((slot, i) => i !== index && !complete(slot));
    more.textContent = 'Next unfinished letter →';
  }
  function choose(i) {
    clearFieldError();
    index = i;
    current = null;
    target = 'sleeve';
    render();
  }

  const pane = $('#moment');
  const tools = put(pane, 'div', '', 'bundle-tools');
  const choices = put(tools, 'select');
  choices.setAttribute('aria-label', 'Preview scene');
  choices.onchange = () => { target = choices.value; render(); };
  const play = action(tools, 'Play here →', () => {
    inspect = true;
    try { $('#preview').click(); } finally { inspect = false; }
  });
  play.id = 'inspect';
  const live = put(pane, 'iframe');
  live.title = 'Live letter preview';
  live.tabIndex = -1;
  live.inert = true;
  const status = put(pane, 'p', '', 'bundle-status');
  const banner = put($('#review'), 'p', '', 'bundle-banner');
  $('#review .toolbar').after(banner);
  const place = name => ({
    occasions:'sleeve', letters:'reading', dates:'sealed',
    letter:'closing', to:'cover', from:'cover',
  })[name.replace(/\d+$/, '')];
  function options() {
    if (section === 'names') return {cover:'Tied bundle', letters:'Greeting', autograph:'Signature', closing:'Last note', reply:'Reply postcard'};
    if (section === 'letter') return {closing:'Last note', signature:'Last note sign-off', autograph:'Letter ' + (index+1) + ' signature', reply:'Reply postcard'};
    const n = index+1;
    return {letters:'Opening note', sleeve:'Envelope ' + n, sealed:'Seal ' + n, reading:'Letter ' + n, autograph:'Signature ' + n};
  }
  function data() {
    return story.preview([], null, name => filled(field(name)) ? field(name).value :
      {to:'[Their name]', from:'[Your name]', letter:'[Your last note]'}[name]);
  }
  const state = () => ({target, index, caret:current?.selectionStart, name:current?.name});
  function note() {
    if (story.check('messages')) return 'Draft · Invalid dates are left out of playback.';
    if (all('[data-page] [name]:required', form).some(input => !filled(input))) return 'Draft · Blanks show examples in preview only.';
    return '';
  }
  let pending;
  function paint() {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => {
      if (section && section !== 'secure') live.contentWindow?.renderBundle?.(data(), state());
    });
  }
  live.onload = paint;
  new ResizeObserver(() => {
    // When a keyboard shortens a long textarea the browser can leave the
    // last half-line below its edge even though the caret is at the end.
    const input = document.activeElement;
    if (input.tagName === 'TEXTAREA' && input.selectionStart === input.value.length)
      input.scrollTop = input.scrollHeight;
    paint();
  }).observe(live);
  form.addEventListener('input', event => {
    if (event.target === current) target = place(current.name);
  }, true);
  for (const event of ['keyup', 'select', 'click']) form.addEventListener(event, e => {
    if (e.target === current && current.tagName === 'TEXTAREA') paint();
  });
  return {
    data,
    reset() { index = 0; current = returning = section = null; update(); },
    enter(page) {
      section = page;
      current = null;
      target = {names:'cover', messages:'sleeve', letter:'closing'}[page];
    },
    focus(input) {
      if (!input.name || !place(input.name)) return;
      current = input;
      target = place(input.name);
      render();
    },
    reveal(input) {
      const i = panels.findIndex(slot => slot.panel.contains(input));
      if (i >= 0) { index = i; update(); }
    },
    missing(input) {
      if (input.name.startsWith('letters')) return 'Write letter ' + (index+1) + ' or use its example.';
      if (input.name.startsWith('occasions')) return 'Finish “Open when…” for letter ' + (index+1) + '.';
      if (input.name === 'letter') return 'Write the last note or use the example.';
      return 'Enter a name or nickname.';
    },
    render() {
      if (!section || section === 'secure') return;
      if (section === 'messages') update();
      const list = Object.entries(options());
      if (list.length !== choices.length || list.some(([,text], i) => choices[i].label !== text))
        choices.replaceChildren(...list.map(([id, text]) => new Option(text, id)));
      choices.value = target;
      play.setAttribute('aria-label', 'Play here · ' + options()[target]);
      status.textContent = note();
      status.hidden = !status.textContent;
      if (!live.hasAttribute('src')) {
        live.storyData = data();
        live.src = 'still.html';
      } else paint();
    },
    review(frame) {
      const focus = current && current.getClientRects().length ? current : document.activeElement;
      returning = {focus, target, section, top:form.scrollTop, y:scrollY};
      frame.bundleStart = inspect ? state() : null;
      const today = new Date();
      today.setHours(0,0,0,0);
      const future = inspect && ['reading', 'autograph'].includes(target) &&
        new Date(frame.storyData.letters[index].date + 'T00:00:00') > today;
      banner.textContent = [future && 'Proofreading only · Your opening date stays set.', note()].filter(Boolean).join(' ');
      banner.hidden = !banner.textContent;
    },
    returnToForm() {
      if (!returning || section !== returning.section) return;
      const {focus, top, y} = returning;
      if (focus?.isConnected && focus.getClientRects().length) focus.focus({preventScroll:true});
      target = returning.target;
      form.scrollTop = top;
      window.scrollTo(0, y);
      render();
    },
  };
};
