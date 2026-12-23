'use strict';

// Register before the scene can take focus. Images and fonts can continue
// loading after the letter has opened. Inner dialogs get Escape first.
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || event.isComposing || document.querySelector('dialog[open]')) return;
  const review = window.frameElement?.closest('dialog[open]');
  if (!review) return;
  event.preventDefault();
  event.stopPropagation();
  review.close();
}, true);
