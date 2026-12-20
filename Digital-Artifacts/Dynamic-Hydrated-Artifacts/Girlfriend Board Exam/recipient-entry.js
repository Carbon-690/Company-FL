import { loadRecipientGift } from './gift-loader.js';
import { storyConfig } from './story-config.js';

const templateKey = 'girlfriend-board-exam';

function mount(gift, privateGift = false) {
  const frame = document.createElement('iframe');
  frame.title = 'Girlfriend Board Exam';
  frame.referrerPolicy = 'no-referrer';
  frame.storyData = gift;
  const content = document.getElementById('gift-content');
  if (privateGift) {
    // Separate attempts even on a shared device with two identical exams.
    // Exclude expiring music URLs so a new session can resume a saved score.
    const data = new TextEncoder().encode(JSON.stringify([templateKey, location.hash, gift.questions]));
    const key = crypto.subtle?.digest('SHA-256', data);
    Promise.resolve(key).then(bytes => {
      if (bytes) frame.attemptKey = Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('');
    }).catch(() => {
      // If storage cannot be scoped, this attempt stays in memory.
    }).finally(() => {
      if (frame.isConnected) frame.src = 'scene.html';
    });
  } else {
    frame.attemptKey = 'demo';
    frame.src = 'scene.html';
  }
  content.replaceChildren(frame);
  return () => {
    delete frame.storyData;
    frame.remove();
  };
}

loadRecipientGift({
  templateKey,
  templateVersion: 2,
  mountDemo: () => mount(window.storySample),
  hydrate: (payload, resolveMedia) => mount(storyConfig(payload, resolveMedia, window.storySample), true),
});
