import { loadRecipientGift } from './gift-loader.js';
import { storyConfig } from './story-config.js';

function mount(gift, source = 'recipient') {
  const frame = document.createElement('iframe');
  frame.title = 'For Those Days';
  frame.referrerPolicy = 'no-referrer';
  frame.storyData = gift;
  frame.dataset.source = source;
  frame.src = 'scene.html';
  document.getElementById('gift-content').replaceChildren(frame);
  return () => {
    delete frame.storyData;
    frame.remove();
  };
}

loadRecipientGift({
  templateKey: 'for-those-days', templateVersion: 2,
  mountDemo: () => mount(window.storySample, 'demo'),
  hydrate: (payload, resolveMedia) => mount(storyConfig(payload, resolveMedia, window.storySample)),
});
