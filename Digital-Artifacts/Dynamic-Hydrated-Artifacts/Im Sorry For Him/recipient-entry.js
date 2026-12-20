import { loadRecipientGift } from './gift-loader.js';
import { storyConfig } from './story-config.js';

function mount(gift, canReply = false) {
  const frame = document.createElement('iframe');
  frame.title = 'I’m Sorry — For Him';
  frame.referrerPolicy = 'no-referrer';
  frame.storyData = gift;
  frame.canReply = canReply;
  frame.src = 'scene.html';
  document.getElementById('gift-content').replaceChildren(frame);
  return () => {
    delete frame.storyData;
    frame.remove();
  };
}

loadRecipientGift({
  templateKey: 'im-sorry-for-him', templateVersion: 2,
  mountDemo: () => mount(window.storySample),
  hydrate: (payload, resolveMedia) => mount(storyConfig(payload, resolveMedia, window.storySample), true),
});
