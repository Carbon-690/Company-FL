'use strict';

const wide = matchMedia(
  '(min-width: 820px) and (min-aspect-ratio: 11/10), (min-width: 640px) and (max-height: 540px) and (min-aspect-ratio: 3/2)'
);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const compactEffects = matchMedia('(pointer: coarse), (max-width: 819px)');
const book = $('#book');
const chapterNames = {
  cover: document.title,
  present: 'Happy birthday',
  intro: 'A note for you',
  photos: 'Us, in pictures',
  notes: 'What I love about you',
  wish: 'Birthday wishes',
  letter: 'A letter for you',
  pocket: 'The back pocket'
};
const chapters = () => Object.keys(chapterNames).filter((key) => key !== 'intro' || !wide.matches);
function newStory() {
  return {
    unwrapped: false,
    photo: 0,
    read: new Set(),
    note: null,
    out: new Map(),
    wished: false,
    wishStarted: null,
    hearts: new Set(),
    unsealed: false,
    revealed: false
  };
}
let story = newStory();
let current = 'cover';
let spread;
const complete = {
  present: () => story.unwrapped,
  wish: () => story.wished && story.wishStarted === null,
  letter: () => story.unsealed,
  pocket: () => false
};
const canTurn = () => !complete[current] || complete[current]();
const onPage = (selector) => $(selector, spread);
const action = (label, act = 'next', icon = act === 'next' ? arrow : '') =>
  `<button class="action" data-act="${act}">${label}${icon}</button>`;
const nextLabel = () => (wide.matches ? 'See our photos' : 'Read my note');
const print = (src, caption, alt = caption) =>
  `<span class="print">${art(src, alt)}<span>${text(caption)}</span></span>`;

function cover() {
  return `<div class="binding" aria-hidden="true"><i></i><i></i></div>
    <div class="label"></div>${garland}
    <button class="cover-art" data-act="next" aria-label="Open ${chapterNames.cover}">
      <span class="cover-title"><span class="name">${rays}${recipient}’s${rays}</span>
      <span class="title">${chapterNames.cover}</span></span>
      <span class="collage">
        ${mini(gift.portrait, 'first')}${mini(gift.secondCover || gift.memories[0].photo, 'second')}
        <span class="teddy">${art(bear)}</span>${handHeart}${gold}${gold}${spark}${curl}${flower}
      </span>
      <span class="byline">Handmade by ${sender} ${heart}</span>
    </button>
    <button class="ribbon" data-act="next"><span>Open the book ${arrow}</span></button>`;
}
function intro() {
  return `<article class="note paper pop">
    ${tape}<h2>Hey ${recipient},</h2><p>${text(gift.note)}</p>
    <p class="sign">Love, ${sender} ${handHeart}</p>${flower}</article>
    <div class="airmail">${plane}</div>
    ${wide.matches ? '' : action('See our photos')}`;
}
function present() {
  return `${garland}<h1>Happy birthday,<br><em>${recipient}!${underline}</em></h1>
    <div class="present-wrap ${story.unwrapped ? 'open' : ''}">
      <div class="package-photo">${print(gift.portrait, gift.portraitCaption)}${tape}</div>
      <button class="box" data-act="untie" aria-label="Untie the bow" ${story.unwrapped ? 'disabled' : ''}>
        <span class="box-base"></span>
        <span class="lid"><span class="bow"><span class="tail"></span><span class="tail"></span>
            <i></i><i></i><b></b></span>
          <span class="tag">${heart}</span></span>
      </button>${rays}${rays}
    </div>
    <div class="controls">${story.unwrapped ? action(nextLabel()) : action('Pull the ribbon', 'untie')}</div>`;
}
const lastPhoto = () => story.photo === gift.memories.length - 1;
const photoPosition = () => `Photo ${story.photo + 1} of ${gift.memories.length}`;
const photoLabel = () => `${photoPosition()}. ${gift.memories[story.photo].caption}`;
function photoCard(offset = 0) {
  const { photo, caption } = gift.memories[story.photo + offset];
  const attrs = offset ? 'disabled aria-hidden="true"' : `aria-label="Enlarge ${text(photoLabel())}"`;
  return `<button class="card" data-act="photo" ${attrs}>
    ${print(photo, caption)}${offset ? '' : tape + handHeart}</button>`;
}
// Only the remaining prints sit under the current one.
function nextPrints() {
  return repeat(Math.min(2, gift.memories.length - story.photo - 1), (i) => photoCard(i + 1));
}
function album() {
  return `<h2>Us, <em>in pictures${underline}</em></h2>
    <div class="lineup">${gift.memories
      .map(
        ({ photo, caption }, i) => `
      <button data-act="pick" data-id="${i}" aria-label="View ${text(caption)}" aria-pressed="${i === story.photo}"
        style="--i:${i};--tilt:${[-6, 3, -3, 5, -4, 6][i % 6]}deg">${art(photo)}</button>`
      )
      .join('')}
    </div>`;
}
function gallery() {
  return `${wide.matches ? '' : album()}
    <div class="stack">${photoCard()}${nextPrints()}</div>
    ${action('Little notes')}`;
}
const envelopePaper = `<span class="env-paper"></span><span class="env-front"></span><span class="flap"></span>`;
const noteLabel = (i) => `${story.read.has(i) ? 'Reread' : 'Open'} note ${i + 1}`;
function letters() {
  return `<h2>What I love<br><em>about you${underline}</em></h2>
    <div class="mailbox">${gift.reasons
      .map(
        (_, i) => `
      <button class="env ${story.read.has(i) ? 'read' : ''}" data-act="note" data-id="${i}"
        aria-label="${noteLabel(i)}" aria-pressed="${story.note === i}" style="--i:${i}">
        ${envelopePaper}${heart}
      </button>`
      )
      .join('')}</div>`;
}
function reason() {
  return story.note === null
    ? `<div class="invitation">${wide.matches ? art(envelope) : ''}<span>Open any envelope</span></div>`
    : `<div class="reason paper">${tape}${heart}<p>${text(gift.reasons[story.note])}</p>${flower}</div>`;
}
function reasons() {
  return `${wide.matches ? '' : letters()}<div class="display-note">${reason()}</div>
    <div class="controls">${action('Time for cake')}</div>`;
}
const dangling = `<div class="hanging">${gold}${gold}${gold}${gold}</div>`;
const candleHint = '<h2 class="wish-title">Tap each candle<br><em>to blow it out</em></h2>';
function night() {
  return `${sky}${cutHills}${dangling}<div class="moon"></div>
    ${candleHint}
    <div class="constellation">${repeat(3, (i) => `<i class="${story.out.has(i) ? 'lit' : ''}">${spark}</i>`)}
      ${svg('trail', '300 180', '<path d="M19 52L120 150 260 28"/>')}</div>`;
}
function party() {
  return `${sky}${cutHills}${wide.matches ? '' : dangling}
    ${wide.matches ? '' : candleHint}
    <div class="light-box">
      <div class="cake pop">${art(cake)}
        ${repeat(
          3,
          (
            i
          ) => `<button class="candle" data-act="blow" data-id="${i}" aria-label="Blow out candle ${i + 1}" ${story.out.has(i) ? 'disabled' : ''}>
          <i><b></b></i></button>`
        )}
        <canvas class="smoke" width="400" height="300" aria-hidden="true"></canvas>
      </div>
    </div>
    <div class="controls"></div>`;
}
const heartsDone = () => story.hearts.size === 5;
function balloons() {
  return `${skyline}<i class="cloud"></i><i class="cloud"></i>
    <h2>Catch my <em>hearts</em></h2>
    <div class="game">${repeat(
      5,
      (
        i
      ) => `<button data-act="catch" data-id="${i}" aria-label="Catch heart ${i + 1}" style="--i:${i}" ${story.hearts.has(i) ? 'disabled' : ''}>
      <span class="balloon">${heart}${heart}${svg('thread', '30 88', '<path d="M16 1Q-1 25 15 41T8 85"/>')}</span>
    </button>`
    )}</div>
    ${wide.matches ? '' : stampRow()}`;
}
function stampRow() {
  return `<div class="stamps" aria-label="${story.hearts.size} of 5 caught">${repeat(
    5,
    (i) => `
    <i class="${story.hearts.has(i) ? 'filled' : ''}">${heart}</i>`
  )}</div>`;
}
function sealed() {
  return `<h2>For your <em>eyes only</em></h2>
    <button class="env seal" data-act="unseal" aria-label="Break the seal" ${heartsDone() ? '' : 'disabled'}>
      ${envelopePaper}<span class="wax">${heart}</span><span class="address">To ${recipient}</span>${flower}${flower}
    </button>
    <div class="controls">${heartsDone() ? action('Break the seal', 'unseal') : stampRow()}</div>`;
}
function letter() {
  return `<article class="letter paper"><h2>Dear ${recipient},</h2><div>${text(gift.letter)}</div>
    <p class="sign">Yours, ${sender} ${handHeart}</p></article>${action('P.S. One last thing')}`;
}
function postscript() {
  return `<div class="postscript pop">${art(envelope)}${plane}</div>`;
}
function ending() {
  return `<h1>Happy birthday,<br><em>${recipient}!${underline}</em></h1>
    ${wide.matches ? `<div class="fan pop">${mini(gift.secondCover || gift.memories[0].photo, 'under')}${mini(gift.portrait, 'over')}${art(bear)}${flower}</div>` : ''}
    <p class="hand">${text(gift.closingNote)}</p><p class="sign">Love, ${sender} ${handHeart}</p>`;
}
function pocket() {
  const { image, caption, alt } = gift.keepsake;
  return `<div class="final-words">${wide.matches ? '' : ending()}</div>
    <div class="tuck ${story.revealed ? 'revealed' : ''}">
      <button class="souvenir" data-act="pull" aria-label="${story.revealed ? 'Enlarge keepsake' : 'Pull the card out of the pocket'}">
        <span class="keepsake"><span class="reverse">${handHeart}<span>For ${recipient}</span></span>
          ${print(image, caption, alt)}</span>
      </button>
      <button class="pocket" data-act="pull" aria-label="Open the back pocket" ${story.revealed ? 'disabled' : ''}>${heart}</button>
    </div>
    <div class="controls">${story.revealed ? action('Read again', 'replay', replay) : action('Pull it out', 'pull', arrow)}</div>`;
}

// Each spread has a pair of physical faces. A phone folds the supporting material
// into the active page, with a separate leaf for the opening note.
function faces(key) {
  switch (key) {
    case 'cover':
      return [null, ['front', cover]];
    case 'present':
      return [
        ['introduction', intro],
        ['birthday', present]
      ];
    case 'intro':
      return [null, ['introduction', intro]];
    case 'photos':
      return [
        ['album', album],
        ['gallery', gallery]
      ];
    case 'notes':
      return [
        ['stationery', letters],
        ['reasons', reasons]
      ];
    case 'wish':
      return [
        ['night', night],
        ['party', party]
      ];
    case 'letter':
      return [
        heartsDone() ? ['post', postscript] : ['balloons', balloons],
        story.unsealed
          ? ['message', letter]
          : !wide.matches && !heartsDone()
            ? ['balloons', balloons]
            : ['sealed', sealed]
      ];
    case 'pocket':
      return [
        ['closing', ending],
        ['back-cover', pocket]
      ];
  }
}
function sheet(side, [kind, render], edge) {
  const back =
    edge && kind !== 'front'
      ? `<button class="back" data-act="back" aria-label="Previous page">${arrow}</button>`
      : '';
  return `<section class="sheet ${side} ${kind}"><div class="stock"></div>
    ${back}<div class="content">${render()}</div><div class="shade"></div></section>`;
}
function makeSpread(key) {
  const node = document.createElement('div');
  node.className = 'spread';
  node.dataset.key = key;
  node.setAttribute('aria-label', chapterNames[key]);
  const [left, right] = faces(key);
  const two = left && wide.matches;
  node.innerHTML = (two ? sheet('left', left, true) : '') + sheet('right', right, !two);
  if (key === 'wish') {
    setWishScene(node);
    if (story.out.size) drawSmoke($('.smoke', node), performance.now());
  }
  return node;
}
