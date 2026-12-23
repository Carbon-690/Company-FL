
// Inside the Store copy of the scene closure only. The recipient's stamp
// and pose are not settings, so any example here dies with this frame.
function birthdayMoment({ target, index, stamp, pose = 0 }) {
  // An empty slot is omitted from the recipient's choices.
  chosen = gift.poses?.[pose] === '' ? 0 : gift.poses?.slice(0, pose).filter(Boolean).length || 0;
  pictures = cameraPictures();
  photo = target === 'album' || stamp ? index : 0;
  favourite = stamp ? index : -1;
  if (target === 'camera') return body.inert ? end() : poses();
  if (target === 'cover') mode('cover');
  if (target === 'album') album();
  if (target === 'envelope') envelope();
  if (target === 'cake' || target === 'plate') {
    cake = bites = target === 'plate' ? 3 : 0;
    birthdayCake();
  }
  if (target === 'letter') letter();
  if (target === 'print') end();
}
if (body.inert) {
  window.renderBirthday = (next, state) => {
    const { target, index, field, caret } = state;
    const oldPhoto = memories[photo]?.src;
    memories.splice(0, memories.length, ...next.memories);
    Object.assign(gift, next, {memories});
    ageDigits = gift.age;
    if (target === 'cover') {
      $('#who').textContent = gift.to + '!';
      $('#sender').textContent = 'With love, ' + gift.from;
      $('.salute').classList.toggle('extended', gift.to.length > 7 || gift.from.length > 10);
    }
    if (target === 'album' && scene === 'album' && index === photo &&
        oldPhoto === memories[index]?.src && $$('#tabs button').length === memories.length) {
      const note = memories[index].note;
      $('.pos0 span').textContent = note;
      $('.pos0').classList.toggle('silent', !note);
      fitNote();
      return;
    }
    if (target === 'letter' && scene === 'letter') {
      $('#bodyText').textContent = gift.letter;
      $('#sign').textContent = gift.sign;
      $('#sign').hidden = !gift.sign;
      $('#ps').textContent = 'P.S. ' + gift.ps;
      $('#ps').hidden = !gift.ps;
      $('#voice').hidden = !gift.voice;
    } else {
      birthdayMoment(state);
      for (const animation of document.getAnimations()) animation.cancel();
    }
    if (target === 'letter') {
      const sheet = $('.reading');
      const progress = field === 'letter' ? (caret || 0) / gift.letter.length : field ? 1 : 0;
      sheet.scrollTop = progress * (sheet.scrollHeight - sheet.clientHeight);
    }
  };
} else if (window.frameElement?.birthdayStart) {
  birthdayMoment(window.frameElement.birthdayStart);
  document.addEventListener('pointerdown', () => sound.begin(), {once:true});
}
