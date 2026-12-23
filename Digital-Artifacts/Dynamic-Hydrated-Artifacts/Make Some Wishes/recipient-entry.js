import { loadRecipientGift } from './gift-loader.js';

function mount(gift) {
  const frame = document.createElement('iframe');
  frame.title = 'Make Some Wishes';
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
  if (!text(p.message, 3000) || !Array.isArray(p.photos) || !Array.isArray(p.captions)) throw Error('Incomplete gift');
  const { age = '' } = p;
  if (typeof age !== 'string' || (age && !/^[1-9][0-9]{0,2}$/.test(age))) throw Error('Invalid birthday age');
  const photos = p.photos.map(resolveMedia);
  if (photos.length < 3 || photos.length > 5 || p.captions.length !== photos.length ||
      p.captions.some(s => typeof s !== 'string' || [...s].length > 40)) throw Error('Invalid photos');
  return mount({
    ...window.storySample, age, recipientName: p.recipient, senderName: p.sender, letter: p.message,
    memories: photos.map((photo, i) => ({ photo, caption: p.captions[i] })),
  });
}

loadRecipientGift({ templateKey: 'make-some-wishes', templateVersion: 2,
  mountDemo: () => mount(window.storySample), hydrate });
