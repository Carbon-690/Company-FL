import { useEffect, useRef, useState } from 'react';
import { formatMoney, type BackendProduct } from '../../lib/backend';
import { Icon } from './icons';
import { toPersonalizationData, usesExistingSongs, validatePersonalisation, type Draft } from './model';

type Props = {
  draft: Draft;
  product: BackendProduct;
  urls: Record<string, string>;
  busy: boolean;
  index: number;
  onSelect: (index: number) => void;
  onMissing: (errors: Record<string, string>) => void;
};

// Match the recipient adapters' media shape. Neither signed URLs nor order
// credentials, PINs or contact fields belong in the child document.
function snapshot(draft: Draft, urls: Props['urls']) {
  const data = toPersonalizationData(draft);
  // A rehearsal should never open the recipient's external reply destination.
  delete data.instagram;
  const media: Record<string, string> = {};
  const reference = (id: string) => {
    if (!urls[id]?.startsWith('blob:')) throw Error('Missing media');
    media[id] = urls[id];
    return { id };
  };
  const music = usesExistingSongs(draft) ? [] : draft.musicIds.filter(Boolean);
  return {
    content: { ...data, photos: draft.photos.filter(Boolean).map(reference), music: music.map(reference) },
    media,
  };
}

function Playback({ draft, urls, close }: Pick<Props, 'draft' | 'urls'> & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => {
    if (status !== 'loading') return;
    const timer = setTimeout(() => setStatus('error'), 15000);
    return () => clearTimeout(timer);
  }, [status]);
  return <dialog className="draft-playback" ref={dialog} aria-label="Your gift preview" onClose={close}>
    <header>
      <span>Gift preview</span>
      <button type="button" onClick={() => dialog.current?.close()}><Icon name="close" /> Back to editing</button>
    </header>
    {status === 'loading' && <p role="status">Opening your gift…</p>}
    {status === 'error' ? <p role="alert">We couldn’t open this preview. Check that your files have loaded, then try again.
      <button type="button" onClick={() => setStatus('loading')}>Try again</button>
    </p> : <iframe title="Your personalised gift" src={`/gift-editors/${draft.giftKey}/`} data-draft-preview={draft.giftKey}
      referrerPolicy="no-referrer" onLoad={event => {
        try {
          const child = event.currentTarget.contentWindow as Window & { playDraft: (data: ReturnType<typeof snapshot>) => void };
          child.playDraft(snapshot(draft, urls));
          setStatus('ready');
        } catch { setStatus('error'); }
      }} />}
  </dialog>;
}

export function DraftPreview({ draft, product, urls, busy, index, onSelect, onMissing }: Props) {
  const [playing, setPlaying] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const key = draft.giftKey;
  const promises = key === 'promises-i-made';
  const melody = key === 'melody-secret';
  const stars = key === 'night-sky-love';
  const kiss = key === 'warm-of-kiss';
  const artwork = stars ? 'constellation-love' : key;
  const count = promises ? draft.promises.length : draft.photos.length;
  const slot = Math.min(index, Math.max(count - 1, 0));
  const photo = urls[draft.photos[slot]];
  const note = promises ? draft.promises[slot] : stars ? draft.story : draft.message;
  const songs = usesExistingSongs(draft) ? 'Samjho Na · Paro' : draft.musicNames.filter(Boolean).join(' · ');
  const title = kiss ? 'A kiss for you' : draft.recipient.trim() ? 'For ' + draft.recipient : 'For someone special';
  const dates = (stars ? draft.specialDates || [] : Object.values(draft.dates)).filter(Boolean);
  function play() {
    const errors = validatePersonalisation(draft);
    if (Object.keys(errors).length) { setExpanded(false); onMissing(errors); return; }
    setPlaying(true);
  }

  return <section className="draft-preview" aria-label="Selected gift" data-expanded={expanded}>
    <div className="draft-title"><h2>{product.title}</h2><span>{product.kind === 'free' ? 'Free' : formatMoney(product.price_minor, product.currency)}</span></div>
    <div className="draft-tools">
      <button type="button" className="draft-fold" aria-expanded={expanded} aria-controls="draft-paper" onClick={() => setExpanded(!expanded)}>
        <Icon name="eye" size={17} /> Live preview <Icon name="chevron" size={15} />
      </button>
      <span><Icon name="eye" size={17} /> Live preview</span>
      <button type="button" className="draft-play" onClick={play} disabled={busy} aria-haspopup="dialog">
        <svg viewBox="0 0 14 16" width="11" height="13" aria-hidden="true"><path d="M1 1v14l12-7Z" fill="currentColor" /></svg>
        Play gift
      </button>
    </div>
    <div id="draft-paper" className="draft-paper" data-template={key}>
      <img className="draft-picture" src={photo || `/assets/store/tickets/${artwork}.webp`} alt={photo ? 'Selected memory' : ''} />
      <div className="draft-note">
        <strong>{title}</strong>
        {note?.trim() && <p>{note}</p>}
        {draft.sender.trim() && <em>From {draft.sender}</em>}
        {melody && songs && <small><Icon name="music" size={15} /> Music · {songs}</small>}
        {dates.length > 0 && <small>{dates.join(' · ')}</small>}
      </div>
      {count > 0 && <div className="draft-strip" role="group" aria-label="Preview photos">
        {Array.from({ length: count }, (_, i) => {
          const src = urls[draft.photos[i]];
          return <button key={i} type="button" aria-label={`Preview ${promises ? 'promise' : 'photo'} ${i + 1}`}
            aria-pressed={slot === i} onClick={() => onSelect(i)}>
            {src ? <img src={src} alt="" /> : i + 1}
          </button>;
        })}
      </div>}
    </div>
    {playing && <Playback draft={draft} urls={urls} close={() => setPlaying(false)} />}
  </section>;
}
