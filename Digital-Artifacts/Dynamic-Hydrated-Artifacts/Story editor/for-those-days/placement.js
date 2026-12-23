// Included inside the editor copy of gift.js. An inspection gets its own
// postmarks in memory. Neither opening a proof nor typing touches storage.
const still = document.body.inert;
function place({target, index, name, caret}) {
  const view = {sleeve:'letters', autograph:'reading', signature:'closing'}[target] || target;
  const item = letters[index];
  document.body.dataset.placement = target;
  if (still) sleeves.forEach((b, i) => b.classList.toggle('selected', i === index));
  if (view === 'reading' && locked(item)) opened[item.art] = item.date;
  if (view === 'closing' || view === 'reply') {
    for (const l of letters) if (!locked(l)) opened[l.art] = dateKey();
    lastNoteReady = true;
  }
  show(view, index);
  const focus = {
    letters:$('introduction'), sleeve:sleeves[index], sealed:$('waiting').hidden ? $('breakSeal') : $('date'),
    reading:$('message'), autograph:$('reading').querySelector('.autograph'),
    closing:name === 'letter' ? $('endNote') : $('closing').querySelector('.closing-print'), signature:$('closing').querySelector('.autograph'), reply:$('card'),
  }[target];
  if (!focus || (!still && !['sleeve','autograph','signature'].includes(target))) return;
  let rect = focus.getBoundingClientRect();
  const follows = {letter:'closing', ['letters'+index]:'reading'};
  if (still && follows[name] === target && focus.firstChild?.nodeType === Node.TEXT_NODE && caret != null) {
    const range = document.createRange();
    range.setStart(focus.firstChild, Math.min(caret, focus.firstChild.length));
    range.collapse(true);
    const line = range.getBoundingClientRect();
    if (line.height) rect = line;
  }
  const offset = focus.matches('.closing-print') ? rect.height / 2 : Math.min(rect.height, innerHeight * .7) / 2;
  window.scrollTo(0, scrollY + rect.top + offset - innerHeight / 2);
}

if (still) {
  let position;
  window.renderBundle = (draft, state) => {
    // Sleeve click handlers close over these objects. Preserve their identity.
    letters.forEach((l, i) => Object.assign(l, draft.letters[i]));
    Object.assign(story, draft, {letters});
    address(story);
    sleeves.forEach((button, i) => button.querySelector('strong').textContent = letters[i].when);
    opened = {};
    lastNoteReady = false;
    screen = '';
    position = state;
    place(state);
  };
  document.fonts.ready.then(() => { if (position) place(position); });
} else {
  const start = window.frameElement?.bundleStart;
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.isComposing) return;
    const dialog = window.frameElement?.closest('dialog[open]');
    if (!dialog) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    dialog.close();
  }, true);
  if (start) place(start);
  else go('cover',0,true);
}
