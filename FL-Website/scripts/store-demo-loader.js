// This module replaces the recipient loader only inside public Store samples.
export function loadRecipientGift({ mountDemo }) {
  const notify = event => window.parent.postMessage(event, location.origin);
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('dialog[open]')) {
      event.preventDefault();
      notify('store-demo:close');
    }
  });
  try {
    mountDemo();
    document.getElementById('gift-content').hidden = false;
    document.getElementById('demo-label').hidden = false;
    document.getElementById('finalCredit')?.addEventListener('click', event => {
      event.preventDefault();
      notify('store-demo:close');
    });
    notify('store-demo:ready');
  } catch (error) {
    notify('store-demo:error');
    throw error;
  }
}
