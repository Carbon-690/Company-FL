// Bundled only into the six private editor previews. The parent hands over
// one in-memory snapshot, without a recipient token, PIN or delivery contact.
export function loadRecipientGift({ templateKey, hydrate }) {
  const frame = window.frameElement;
  if (!frame || frame.dataset.draftPreview !== templateKey) return;
  window.playDraft = ({ content, media }) => {
    delete window.playDraft;
    hydrate(content, ({ id }) => {
      const url = media[id];
      if (!url?.startsWith('blob:')) throw new Error('Preview media unavailable');
      return url;
    });
    document.getElementById('gift-content').hidden = false;
    document.getElementById('finalCredit')?.addEventListener('click', event => {
      event.preventDefault();
      frame.closest('dialog')?.close();
    });
    window.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('dialog[open]')) {
        event.preventDefault();
        frame.closest('dialog')?.close();
      }
    });
  };
}
