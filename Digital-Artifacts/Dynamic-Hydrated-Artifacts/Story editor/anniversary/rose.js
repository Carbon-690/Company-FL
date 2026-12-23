// Store editor only. Use the recipient's print stack, petal artwork,
// stationery and pressed bookmark, with no progress shared between views.
(() => {
  const still = document.body.inert;
  const start = window.frameElement?.anniversaryStart;
  const chapters = {cover:0, pullout:0, origin:1, print:2, zoom:2, petal:3, sealed:4, letter:4, invite:5, bookmark:5};
  function show({target, section, index, reasons: petal, field, caret}) {
    document.body.dataset.placement = target;
    photo = index;
    const chapter = chapters[target];
    if (chapter === 4) setFolded(target === 'sealed');
    if (chapter === page && chapter === 2) renderPhotos();
    go(chapter, true);
    if (target === 'zoom') {
      if (!still) return zoomPhoto();
      $('#full').src = memories[photo].picture;
      $('#full').alt = memories[photo].alt;
      $('#zoom').open = true;
    } else $('#zoom').open = false;
    if (target === 'petal') {
      resetPetals();
      if (!still) return void pick(petal);
      petals[petal].hidden = true;
      row[petal].disabled = false;
      row[petal].innerHTML = petalSvg(petal);
      textAt('#pluckHint', 'Pick another, or revisit a petal below.');
      showReason(petal);
    }
    if (chapter === 5) {
      if (still) roseButton.classList.add('fixed');
      fitLabel();
    }
    if (still) {
      if (target === 'pullout') fitLabel(['#pullout .script']);
      for (const animation of document.getAnimations()) animation.cancel();
    }
    window.scrollTo(0,0);
    const active = {
      cover: field === 'from' ? '.sender' : field === 'date' && STORY.date ? '.gilded' : '.recipient',
      letter: '#letterpaper .prose', origin: field === 'opening' ? '.firstWords h2' : '.firstWords .prose',
      print: field?.startsWith('title') ? '#memoryText' : '.print.front',
      petal: '#reason', invite: field === 'closing' ? '#invite h2' : '#invite .prose', bookmark: '.quote',
    }[target];
    if (target === 'cover' && !still) return;
    if (target === 'origin' && section === 'photos') $('#prints').scrollIntoView({block:'nearest'});
    else if (target === 'origin' && !field) window.scrollTo(0,0);
    else if (target === 'bookmark' && section === 'names' && field === 'date') $('.markDate').scrollIntoView({block:'center'});
    else if (active) {
      const el = $(active);
      const bounds = el.getBoundingClientRect();
      if (bounds.bottom > innerHeight - 12) {
        const offset = el.offsetHeight * Math.min(1, (caret || 0) / Math.max(1, el.textContent.length));
        window.scrollTo(0, bounds.top + offset - innerHeight * .45);
      }
    }
  }

  if (still) {
    // Reuse the array captured by renderPhotos, even when a print is removed.
    window.renderPlacement = (data, state) => {
      memories.splice(0, memories.length, ...data.memories);
      Object.assign(STORY, data, {memories});
      $$('[data-field]').forEach(el => el.textContent = STORY[el.dataset.field]);
      $$('.gilded,.letterdate,.markDate').forEach(el => el.hidden = !STORY.date);
      $('#bookmark').classList.toggle('long', STORY.date.length > 14 || STORY.to.length + STORY.from.length > 24 || STORY.inscription.length > 35);
      $('#unfoldPaper').classList.toggle('longName', STORY.to.length > 15);
      $('.bottom .miniInk').textContent = STORY.letter.trim().split(/\n+/).at(-1);
      $('#peek').src = memories[0].picture;
      show(state);
    };
  } else if (start) {
    if (start.target === 'pullout') openStory();
    else show(start);
  }
})();
