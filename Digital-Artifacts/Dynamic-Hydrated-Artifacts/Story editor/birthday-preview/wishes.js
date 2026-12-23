// Appended only to the editor's copy of the scene.
if (document.body.inert) {
  window.renderBirthday = (next, { target, index, caret }) => {
    birthdayGreeting(next.age);
    setText('.name', next.recipientName);
    setText('.sender', next.senderName);
    setText('.message', next.letter);
    document.body.classList.toggle('long-name', next.recipientName.length > 10);
    if (target === 'memories') {
      next.memories.forEach(({photo, caption}, i) => {
        const print = prints[i];
        if (!print) return;
        memories[i] = { photo, caption };
        const image = print.querySelector('img');
        if (image.getAttribute('src') !== photo) image.src = photo;
        const note = print.querySelector('.print-caption');
        note.textContent = caption;
        note.classList.toggle('long-caption', caption.length > 24);
      });
      selected = index;
      displayPhotos();
    }
    if (scene !== target) {
      show(target, true);
      // The still is silent and does not run the ocean or launch fireworks.
      timers.forEach(clearTimeout);
      timers.clear();
      effects.reset();
    }
    if (target === 'letter') {
      const sheet = document.scrollingElement.scrollHeight > innerHeight ? document.scrollingElement : $('#letter');
      const progress = (caret || 0) / next.letter.length;
      sheet.scrollTop = progress * (sheet.scrollHeight - sheet.clientHeight);
    }
  };
} else if (window.frameElement?.birthdayStart) {
  const { target, index } = window.frameElement.birthdayStart;
  if (target === 'memories') selected = index;
  show(target, true);
  document.addEventListener('pointerdown', () => audio.start(), {once:true});
}
