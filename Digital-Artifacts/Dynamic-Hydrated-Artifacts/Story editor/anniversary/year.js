// Store editor only. These functions and variables belong to the real gift.js.
// The inert frame stays mounted. The player always gets a separate fresh draft.
(() => {
  const still = document.body.inert;
  const chapters = { cover:0, intro:1, calendar:2, tiles:3, highlight:3, print:4, note:4,
    front:5, back:5, record:6, promises:7, sealed:8, letter:8, surprise:8, card:9, picked:9 };
  const start = window.frameElement?.anniversaryStart;
  if (still) {
    sound.toggle();
    // A modal in the live frame would move focus away from the buyer's input.
    sheet.showModal = () => sheet.setAttribute('open', '');
    sheet.onclose = null;
  } else {
    // A buyer can try the reply prompt without opening a share sheet or
    // writing to their clipboard. The gift's own reply is unchanged.
    document.addEventListener('click', event => {
      if (!event.target.closest('#reply')) return;
      $('#share').onclick = null;
      $('#share').hidden = true;
      $('#feedback').textContent = 'Preview only. Their reply starts blank.';
    });
  }

  function show({target, index, stat, promises: vow, field, caret}) {
    document.body.dataset.placement = target;
    if (sheet.open) sheet.close();
    film = Math.min(4, index);
    pick = target === 'picked' ? index : -1;
    reverse = target === 'back';
    opened = target === 'letter' || target === 'surprise';
    post = target === 'surprise';
    if (opened) usedChapterActions.add(letterChapter);
    go(chapters[target], true);
    let anchor;
    if (target === 'highlight') $('[data-stat="'+stat+'"]').click();
    if (target === 'note') readMemory(index);
    if (target === 'tiles') anchor = $('[data-stat="'+stat+'"]');
    if (target === 'promises') anchor = $('[data-v="'+vow+'"]');
    if (target === 'surprise') anchor = $('#last');
    if (target === 'record') anchor = field === 'plays' ? $('.p6 .hint') : $('.p6 h1');
    if (target === 'letter' && field === 'letter') {
      const text = $('.paper p');
      if (text.offsetHeight > innerHeight * .65) {
        const progress = Math.min(1, (caret || 0) / S.letter.length);
        const bounds = text.getBoundingClientRect();
        window.scrollBy(0, bounds.top + progress * bounds.height - innerHeight * .45);
      }
    }
    if (still && target === 'cover' && field === 'from') anchor = $('.greeting .script');
    if (still && target === 'cover' && field === 'to') anchor = $('.greeting h1');
    if (anchor) {
      if (target === 'promises' || target === 'tiles') {
        anchor.classList.add('chosen');
        if (!still) anchor.focus({preventScroll:true});
      }
      // Keep the record centred inside its own frame. Scrolling an element
      // into view can also move the buyer's form when the upload row grows.
      if (still && target === 'record') {
        const bounds = anchor.getBoundingClientRect();
        window.scrollBy(0, bounds.top + (bounds.height - innerHeight) / 2);
      } else anchor.scrollIntoView({block:'center'});
    }
    if (still) {
      for (const animation of document.getAnimations()) animation.cancel();
      if (sheet.open && caret) {
        const line = $('.verse', sheet);
        if (line) sheet.scrollTop = line.offsetTop + line.offsetHeight * caret / Math.max(1, line.textContent.length) - sheet.clientHeight / 2;
      }
    }
  }
  if (still) {
    window.renderPlacement = (data, state) => {
      Object.assign(S, data);
      to = safe(S.to);
      from = safe(S.from);
      year = S.year;
      show(state);
    };
  } else if (start) {
    show(start);
  }
})();
