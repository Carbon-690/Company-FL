import { loadRecipientGift } from './gift-loader.js';

function mount(gift) {
  const frame = document.createElement('iframe');
  frame.title = 'Missing You O’Clock';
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
  return mount({ recipient: p.recipient, sender: p.sender, music, letter: '' });
}

loadRecipientGift({ templateKey: 'missing-you-oclock', templateVersion: 2,
  mountDemo: () => mount(window.storySample), hydrate });
