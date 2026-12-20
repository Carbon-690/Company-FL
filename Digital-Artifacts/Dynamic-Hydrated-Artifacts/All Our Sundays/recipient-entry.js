import { loadRecipientGift } from './gift-loader.js';
import { storyConfig } from './story-config.js';

function mount(gift) {
  const frame = document.createElement('iframe');
  frame.title = 'All Our Sundays';
  frame.referrerPolicy = 'no-referrer';
  frame.dataset.source = 'recipient';
  frame.storyData = gift;
  frame.src = 'scene.html';
  document.getElementById('gift-content').replaceChildren(frame);
  return () => {
    delete frame.storyData;
    frame.remove();
  };
}

loadRecipientGift({
  templateKey: 'all-our-sundays',
  templateVersion: 2,
  mountDemo: () => mount(window.storySample),
  hydrate: (payload, resolveMedia) => mount(storyConfig(payload, resolveMedia, window.storySample)),
});
