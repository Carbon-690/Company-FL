import { loadRecipientGift } from './gift-loader.js';

// The same static scene runs in the full editor preview. Its entire browsing
// context (including sound, gestures and timers) goes away on loss of access.
function mount(evening) {
  const frame = document.createElement('iframe');
  frame.title = 'Our evening';
  frame.referrerPolicy = 'no-referrer';
  frame.evening = evening;
  frame.src = 'scene.html';
  document.getElementById('gift-content').replaceChildren(frame);
  return () => {
    delete frame.evening;
    frame.remove();
  };
}

function hydrate(p, resolveMedia) {
  const text = (value, max) => typeof value === 'string' && value.trim() && [...value].length <= max;
  const list = (values, count, max) => Array.isArray(values) && values.length === count && values.every(value => text(value, max));
  if (!text(p.recipient, 32) || !text(p.sender, 32) || !text(p.message, 3000) || !text(p.final_message, 160) ||
      !list(p.messages, 5, 100) || !list(p.times, 5, 5) || !p.times.every(time => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) ||
      !list(p.captions, 3, 32) || !list(p.notes, 3, 240) || !list(p.promises, 3, 140) ||
      !Array.isArray(p.photos) || p.photos.length !== 3 || new Set(p.photos.map(file => file.id)).size !== 3) {
    throw new Error('Incomplete gift');
  }
  const { introduction, embrace, postscript } = window.sameSky;
  if (p.music !== undefined && (!Array.isArray(p.music) || p.music.length > 1)) throw new Error('Invalid music');
  const music = p.music?.length ? resolveMedia(p.music[0]) : window.sameSky.music;
  return mount({
    introduction, embrace, music, postscript,
    to: p.recipient, from: p.sender,
    messages: p.messages.map((line, i) => {
      const [hour, minute] = p.times[i].split(':');
      return [(Number(hour) % 12 || 12) + ':' + minute + (Number(hour) < 12 ? ' am' : ' pm'), line];
    }),
    photos: p.photos.map((file, i) => ({
      src: resolveMedia(file), title: p.captions[i], alt: p.captions[i], note: p.notes[i],
    })),
    letter: p.message.split(/\n\s*\n/), promises: p.promises, closing: p.final_message,
  });
}

loadRecipientGift({
  templateKey: 'our-evening', templateVersion: 2,
  mountDemo: () => mount(window.sameSky), hydrate,
});
