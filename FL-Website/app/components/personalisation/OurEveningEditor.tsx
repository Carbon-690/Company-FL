import { useEffect, useRef, useState } from 'react';
import type { Draft } from './model';

type EveningDraft = Pick<Draft, 'recipient' | 'sender' | 'message' | 'messages' | 'captions' | 'notes' |
  'promises' | 'finalMessage' | 'photos' | 'pin' | 'sampleFields' | 'sampleOrder'>;
type Props = {
  draft: Draft;
  files: Record<string, File>;
  mediaUrls: Record<string, string>;
  saveState: string;
  error: string;
  onEdit: (patch: EveningDraft, added: { id: string; blob: Blob }[]) => void;
  onContinue: () => void;
};
type Editor = {
  open: (draft: EveningDraft, local: Props['files'], urls: Props['mediaUrls'], update: Props['onEdit'], next: Props['onContinue']) => void;
  sync: (urls: Props['mediaUrls'], status: string, error: string) => void;
};

// The editor is a same-origin, static site asset. Pass the fields in memory,
// keeping order credentials, contact details and draft storage in the journey.
export function OurEveningEditor(props: Props) {
  const editor = useRef<Editor | undefined>(undefined);
  const latest = useRef(props);
  latest.current = props;
  const [failed, setFailed] = useState(false);
  const status = props.saveState === 'saved' ? 'Saved on this device' :
    props.saveState === 'error' ? 'Unable to save draft' : 'Saving…';

  useEffect(() => {
    editor.current?.sync(props.mediaUrls, status, props.error);
  }, [props.mediaUrls, status, props.error]);

  if (failed) return <p role="alert">Couldn’t load the editor. Check your connection and <button onClick={() => setFailed(false)}>try again</button>.</p>;
  return <iframe title="Personalise Our evening" src="/gift-editors/our-evening/" referrerPolicy="no-referrer"
    style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', border: 0, background: '#fcf8f2' }}
    onLoad={event => {
      const win = event.currentTarget.contentWindow as (Window & { eveningEditor?: Editor }) | null;
      if (!win?.eveningEditor) { setFailed(true); return; }
      const { recipient, sender, message, messages, captions, notes, promises, finalMessage, photos, pin, sampleFields, sampleOrder } = props.draft;
      editor.current = win.eveningEditor;
      editor.current.open({ recipient, sender, message, messages, captions, notes, promises, finalMessage, photos, pin, sampleFields, sampleOrder },
        props.files, props.mediaUrls, (patch, added) => latest.current.onEdit(patch, added), () => latest.current.onContinue());
      editor.current.sync(props.mediaUrls, status, props.error);
    }} />;
}
