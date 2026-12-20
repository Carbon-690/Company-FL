import { loadRecipientGift } from './gift-loader.js';

function mount(gift) {
  const frame = document.createElement('iframe');
  frame.title = 'Birthday Book';
  frame.referrerPolicy = 'no-referrer';
  frame.storyData = gift;
  frame.src = 'scene.html';
  document.getElementById('gift-content').replaceChildren(frame);
  return () => {
    delete frame.storyData;
    frame.remove();
  };
}

function hydrate(p, resolveMedia) {
  const text = (s, max) => typeof s === 'string' && s.trim() && [...s].length <= max;
  if (!text(p.recipient, 32) || !text(p.sender, 32)) throw Error('Missing names');
  if (p.music !== undefined && (!Array.isArray(p.music) || p.music.length > 1)) throw Error('Invalid music');
  const music = p.music?.length ? resolveMedia(p.music[0]) : window.storySample.music;
  if (!text(p.message, 3000) || !Array.isArray(p.photos) || !Array.isArray(p.captions)) throw Error('Incomplete gift');
  const photos = p.photos.map(resolveMedia);
  if (photos.length !== 8 || p.captions.length !== 6 || p.captions.some(s => !text(s, 40)) ||
      !text(p.opening_note, 240) || !Array.isArray(p.notes) || p.notes.length !== 6 ||
      p.notes.some(s => !text(s, 120))) throw Error('Incomplete book');
  return mount({
    ...window.storySample, recipientName: p.recipient, senderName: p.sender, music,
    portrait: photos[0], secondCover: photos[1], note: p.opening_note, reasons: p.notes,
    memories: photos.slice(2).map((photo, i) => ({ photo, caption: p.captions[i] })),
    letter: p.message,
  });
}

loadRecipientGift({ templateKey: 'birthday-book', templateVersion: 2,
  mountDemo: () => mount(window.storySample), hydrate });
