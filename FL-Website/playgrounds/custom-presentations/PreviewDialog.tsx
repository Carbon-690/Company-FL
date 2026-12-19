import { useLayoutEffect, useRef } from 'react';
import { Ink } from '../../app/components/custom-chat/Artwork';

export function PreviewDialog({ title, order, onClose }: { title: string; order?: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog className="previewNotice" ref={ref} aria-labelledby="notice-title"
    onCancel={onClose} onClick={event => { if (event.target === ref.current) onClose(); }}>
    <div>
      <h2 id="notice-title">{title}</h2>
      <p>{order
        ? 'On the website, you’ll sign in and accept the terms to get a free ticket. This preview won’t create a ticket or send a message.'
        : 'This preview covers the Custom Order page. Other parts of the site are available separately.'}</p>
      <button onClick={onClose}><Ink><path d="M20 12H4m7-7-7 7 7 7" /></Ink>Back to the studio</button>
    </div>
  </dialog>;
}

export function CustomRequestDialog({ onClose }: { onClose: () => void }) {
  return <PreviewDialog title="Start a custom order" order onClose={onClose} />;
}
