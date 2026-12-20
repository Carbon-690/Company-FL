import { loadRecipientGift } from './gift-loader.js';
import { storyConfig } from './story-config.js';

function mount(gift) {
  const frame = document.createElement('iframe');
  frame.title = 'Birthday Picnic';
  frame.referrerPolicy = 'no-referrer';
  frame.storyData = gift;
  frame.src = 'scene.html';
  document.getElementById('gift-content').replaceChildren(frame);
  return () => {
    delete frame.storyData;
    frame.remove();
  };
}

loadRecipientGift({
  templateKey: 'birthday-picnic', templateVersion: 2,
  mountDemo: () => mount(window.storySample),
  hydrate: (payload, resolveMedia) => mount(storyConfig(payload, resolveMedia, window.storySample)),
});
