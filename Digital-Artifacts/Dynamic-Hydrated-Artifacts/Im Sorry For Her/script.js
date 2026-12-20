(() => {
  'use strict';
  const story = window.frameElement?.storyData || window.storySample;
  const gift = story.messages;
  const $ = selector => document.querySelector(selector);
  const sound = createLetterAudio($('#sound'), story.music);
  const noteLevels = [0.4, 0.28, 0.36];
  const scenes = Array.from(document.querySelectorAll('.scene'));
  const [COVER, MOOD, NOTES, OFFER, LETTER, CHOOSE, REPLY] = scenes;
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  $('.flower').src = 'assets/daisy.webp';
  $('.small-bow').src = $('.bow').src;
  $('#byline bdi').textContent = story.sender;
  $('#addressee').textContent = story.recipient;
  $('#greeting').textContent = story.recipient + ',';
  $('#signature bdi').textContent = story.sender;
  $('#replySignature bdi').textContent = story.sender;
  $('#draftLabel').textContent = 'Your reply to ' + story.sender;
  document.title = 'I’m sorry, ' + story.recipient + '.';
  $('#recipient').textContent = story.recipient + '.';
  $('#intro').textContent = gift.introduction;
  $('#sign').textContent = '— ' + story.sender;

  const LATER = -1, WRITE = -2;
  let page = COVER, note = 0, selected = LATER;
  let skipped = false, replyFrom = CHOOSE, opening = null;
  const drafts = new Map();
  const mood = $('#mood');
  const draft = $('#draft');
  const preview = window.frameElement?.canReply !== true;
  const status = $('#status');
  const focus = node => { node.tabIndex = -1; node.focus({preventScroll:true}); };
  function change(scene, silent = false) {
    const previous = page;
    page.hidden = true;
    OFFER.classList.remove('opening');
    LETTER.classList.toggle('unfold', scene === LETTER && previous === OFFER);
    opening = null;
    page = scene;
    page.hidden = false;
    const offeringAfterNotes = page === OFFER && previous === NOTES;
    $('.balloons').hidden = page !== NOTES && !offeringAfterNotes;
    $('.letterbox').dataset.page = scenes.indexOf(scene);
    $('#back').hidden = page === COVER;
    window.scrollTo(0,0);
    focus(scene.querySelector('h1,h2:not([hidden]),#answer'));
    if (silent) return;
    if (page === COVER) sound.rewind();
    else if (page === MOOD) sound.mix(0.5);
    else if (page === NOTES) sound.mix(noteLevels[note]);
    else if (page === OFFER) sound.mix(0.33);
    else if (page === LETTER) sound.mix(0.23);
    else if (page === CHOOSE) sound.mix(0.35);
    else sound.mix(selected === LATER || selected === 0 ? 0 : 0.3, 1500);
    if (scene !== LETTER || previous !== OFFER) sound.click();
  }
  $('#start').onclick = () => change(MOOD);
  $('#back').onclick = () => {
    if (page === REPLY) change(replyFrom);
    else if (page === OFFER && skipped) change(MOOD);
    else change(scenes[scenes.indexOf(page)-1]);
  };

  // The expression follows the range, including taps and keyboard changes.
  const faces = document.querySelectorAll('#face img');
  function setMood(chosen = true) {
    const value = Number(mood.value);
    const current = chosen ? gift.moods[value] : {
      name: 'Take your time',
      response: 'Slide or tap to choose a feeling. Your choice stays private.'
    };
    $('#confirm').disabled = !chosen;
    $('#moodName').classList.toggle('receiver', chosen);
    $('#ack').classList.toggle('sender', chosen);
    $('#moodName').textContent = chosen ? `“${current.name}”` : current.name;
    $('#ack').textContent = current.response;
    mood.setAttribute('aria-valuetext',chosen ? current.name : 'No selection. Use arrow keys, or press Space for a bit mixed up.');
    faces.forEach((face, i) => { face.hidden = i !== value; });
  }
  mood.oninput = () => setMood();
  // Choosing the initial middle tick doesn't fire input or change.
  function selectMiddle() {
    if ($('#confirm').disabled) {
      setMood();
      sound.click();
    }
  }
  mood.onclick = selectMiddle;
  mood.onpointerup = selectMiddle;
  mood.onkeydown = event => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      selectMiddle();
    }
  };
  mood.onchange = sound.click;
  setMood(false);

  function showNote(index, turning=true) {
    if (index === 3 && note === 2) return change(OFFER);
    if (index < 0 || index > 2) return;
    const notes = [
      {title:'I got it wrong.', body:story.apology, image:'assets/couple/apology.webp', alt:'He bows his head over the broken heart.'},
      {title:'I hear you.', body:gift.moods[Number(mood.value)].note, image:'assets/couple/listen.webp', alt:'He settles down to listen.'},
      {title:'My promise.', body:story.promise, image:'assets/couple/mend.webp', alt:'He begins stitching the heart back together.'}
    ];
    const direction = index > note ? 1 : -1;
    note = index;
    $('#pose').src = notes[note].image;
    $('#pose').alt = notes[note].alt;
    $('#number').textContent = ['One','Two','Three'][note] + ' of three';
    $('#noteTitle').textContent = notes[note].title;
    $('#note').textContent = notes[note].body;
    document.querySelectorAll('.dots i').forEach((dot,i) => dot.classList.toggle('current',i === note));
    $('#prev').disabled = note === 0;
    $('#next').hidden = note === 2;
    $('#after').hidden = note !== 2;
    if (!turning) return;
    window.scrollTo(0,0);
    sound.mix(noteLevels[note]);
    sound.click();
    if (motion.matches) {
      $('#messages').animate([{opacity:.05,transform:'translateX(' + direction*26 + 'px)'},{opacity:1,transform:'none'}],{duration:330,easing:'ease-out'});
    }
    if (note === 2) $('#after').focus({preventScroll:true});
    else if (note === 0) $('#next').focus({preventScroll:true});
  }
  $('#confirm').onclick = () => { skipped = false; showNote(0,false); change(NOTES); };
  $('#skip').onclick = () => { skipped = true; change(OFFER); };
  $('#prev').onclick = () => showNote(note - 1);
  $('#next').onclick = () => showNote(note + 1);
  $('#after').onclick = () => change(OFFER);
  $('#openLetter').onclick = async () => {
    if (opening) return;
    const turn = {};
    opening = turn;
    sound.click();
    sound.mix(0.23,900);
    // If the check-in was skipped, the letter is the whole story.
    const paragraphs = skipped ? [story.apology, story.reflection, story.promise] : [story.reflection];
    $('#handwriting').replaceChildren(...paragraphs.map(text => {
      const line = document.createElement('p');
      line.dir = 'auto';
      line.textContent = text;
      return line;
    }));
    if (motion.matches && OFFER.getAnimations) {
      // An early tap completes the reach from its current pose, without
      // skipping to the last frame or making her wait for the full bow.
      const reach = $('.delivery').getAnimations()[0];
      if (reach && reach.playState !== 'finished') {
        const remaining = reach.effect.getComputedTiming().endTime - reach.currentTime;
        const rate = Math.max(1, remaining / 240);
        for (const anim of OFFER.getAnimations({subtree:true})) {
          if (anim.effect.getTiming().iterations !== Infinity) anim.playbackRate = rate;
        }
        try { await reach.finished; } catch { /* Back or reduced motion. */ }
        if (opening !== turn) return;
      }
      OFFER.classList.add('opening');
      const pull = $('.insert').getAnimations()[0];
      if (pull) {
        try { await pull.finished; }
        catch { /* Back or a change in motion preference can cancel the fold. */ }
      }
    }
    if (opening === turn && page === OFFER) change(LETTER);
  };
  $('#respond').onclick = () => change(CHOOSE);
  $('#finish').onclick = () => finish(LATER);
  document.addEventListener('keydown',event => {
    if (page !== NOTES || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowRight') showNote(note + 1);
    if (event.key === 'ArrowLeft') showNote(note - 1);
  });
  let start;
  $('.notes').addEventListener('pointerdown',e => {
    start = e.isPrimary && e.button === 0 && !e.target.closest('button') ? e : null;
  });
  $('.notes').addEventListener('pointercancel',() => start=null);
  $('.notes').addEventListener('pointerup',e => {
    if (!start || e.pointerId !== start.pointerId) return;
    const dx = e.clientX - start.clientX;
    const dy = e.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > 52 && Math.abs(dx) > 1.65*Math.abs(dy)) showNote(note + (dx < 0 ? 1 : -1));
  });

  const preset = choice => choice.title + ' ' + choice.detail;
  function updateDraft() {
    const empty = !draft.value.trim();
    $('#send').disabled = empty;
    status.textContent = '';
  }
  function showReplyArt(illustration) {
    for (const scene of REPLY.querySelectorAll('.reply-art')) {
      scene.toggleAttribute('hidden', scene.id !== illustration);
    }
  }
  function finish(index) {
    const choice = gift.choices[index];
    replyFrom = page;
    selected = index;
    const later = index === LATER;
    showReplyArt(choice?.illustration ?? (later ? 'quiet' : 'writing'));
    REPLY.classList.toggle('signed', !later);
    $('#replyTitle').hidden = !later;
    $('#replyTitle').classList.toggle('sender', later);
    $('#answer').classList.add('sender');
    $('#answer').textContent = choice?.answer ?? (later ? gift.laterAnswer : gift.writeAnswer);
    $('#composer').hidden = later;
    $('#sign').hidden = !later;
    draft.value = drafts.get(index) ?? (choice ? preset(choice) : '');
    updateDraft();
    change(REPLY);
  }
  gift.choices.forEach((choice,i) => {
    const button = document.createElement('button');
    const img = document.createElement('img');
    img.alt = '';
    // Only the repair changes from work in progress to a finished heart.
    if (choice.illustration === 'mend') img.src = 'assets/couple/mend.webp';
    else img.src = $('#' + choice.illustration + ' image').getAttribute('href');
    const span = document.createElement('span');
    span.textContent = `“${choice.title} `;
    const detail = document.createElement('small');
    detail.textContent = `${choice.detail}”`;
    span.append(detail);
    button.append(img,span);
    button.onclick = () => finish(i);
    $('#choices').append(button);
  });
  $('#write').onclick = () => finish(WRITE);
  $('#later').onclick = () => finish(LATER);
  draft.oninput = () => { drafts.set(selected,draft.value); updateDraft(); };
  $('#send').onclick = () => {
    const text = draft.value.trim();
    if (!text) return;
    sound.click();
    status.textContent = '';
    if (preview) {
      status.textContent = 'Sharing is off in this preview.';
      return;
    }
    const link = document.createElement('a');
    link.href = 'https://wa.me/?text=' + encodeURIComponent(text);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.click();
  };
  $('#again').onclick = () => {
    mood.value = 2;
    setMood(false);
    $('#back').hidden = true;
    change(COVER);
  };
})();
