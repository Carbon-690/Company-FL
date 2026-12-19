import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Sketch } from '../CustomSketchbook';
import { artwork, type Language, type stories } from './stories';
import styles from './Gift.module.css';
import phoneStyles from './Phone.module.css';

export type StoryProps = { story: (typeof stories)[number]; lang: Language };

export function Ink({ children, viewBox = '0 0 24 24', className }: { children: ReactNode; viewBox?: string; className?: string }) {
  return <svg className={className} viewBox={viewBox} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
}

export function Quote({ story, lang }: StoryProps) {
  return <div className={phoneStyles.quote}>
    <b>{story.title[lang]}</b>
    <p>{story.scope[lang]}</p>
    <div><span>{lang ? 'Friday tak · 1 revision' : 'By Friday · 1 revision'}</span><strong>{story.price}</strong></div>
  </div>;
}

function RevealDetail({ object }: { object: StoryProps['story']['object'] }) {
  if (object === 'house') {
    return <span className={styles.door} aria-hidden="true">
      <span><Sketch art="house" /></span>
      <span><Sketch art="house" /></span>
    </span>;
  }
  if (object === 'suitcase') {
    return <Ink className={styles.ticket} viewBox="0 0 102 48">
      <path d="M3 3h96v15a6 6 0 0 0 0 12v15H3V30a6 6 0 0 0 0-12Z" fill="#ffefcf" stroke="#9c482e" />
      <path d="M12 9h57m-57 29h57" stroke="#c55c48" strokeWidth="3.5" />
      <path d="M75 4v40" strokeDasharray="2 4" stroke="#9c482e" />
      <path d="M83 11v25m4-25v25m4-25v25" stroke="#744029" />
      <circle cx="46" cy="20" r="6" stroke="none" fill="#ff9952" />
      <path d="m13 32 15-17 13 14 9-7 16 10Z" stroke="#526854" fill="#aabe95" />
      <path d="m24 20 4-5 4 5-5-1Z" stroke="none" fill="white" />
    </Ink>;
  }
  return <Ink className={styles.envelope} viewBox="0 0 80 56">
    <rect x="2" y="2" width="76" height="52" rx="2" fill="#ffe195" stroke="#b17136" />
    <path d="m3 53 35-29 39 29" stroke="#cf8931" fill="#fbd171" />
    <path d="M2 3 40 34 78 3Z" stroke="#c6813e" fill="#fff0be" />
    <path d="M40 39c-18-12-5-18 0-11 6-8 18 0 0 11Z" stroke="#b94146" fill="#e56166" />
  </Ink>;
}

export function Gift({ story, lang, close }: StoryProps & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const note = story.notes[step - 1];
  const another = step < story.notes.length;
  const action = !note ? story.action[lang] : another ?
    (lang ? 'Agla note padho' : 'Pick another note') : (lang ? 'Phir se dekho' : 'See it again');

  useLayoutEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    return () => modal.close();
  }, []);

  return <dialog className={styles.gift} ref={dialog} aria-labelledby="gift-title"
    onCancel={event => { event.preventDefault(); close(); }}
    onClick={event => { if (event.target === dialog.current) close(); }}>
    <button className={styles.close} onClick={close} aria-label="Back to chat" title="Back to chat">
      <Ink><path d="M6 6l12 12M6 18 18 6" /></Ink>
    </button>
    <div className={styles.keepsake} lang={lang ? 'hi-Latn' : 'en'}>
      <span className={styles.dedication}>{story.to[lang]}</span>
      <h2 id="gift-title">{story.title[lang]}</h2>
      <button className={styles.unwrap} autoFocus aria-label={action} onClick={() => setStep(another ? step + 1 : 0)}>
        <span className={styles.scene} data-object={story.object} data-open={step}>
          <span className={styles.cover}>
            <Sketch art={story.object} />
            {step === 1 && <RevealDetail object={story.object} />}
          </span>
          {note && <span key={step} className={styles.note}>
            <Sketch art={note.art} />
            <span>{note.text[lang]}</span>
          </span>}
        </span>
        <span key={step} className={styles.prompt}>{action}<Ink viewBox="0 0 55 40"><path d="M4 34Q43 37 48 5M37 13 48 4l4 14" /></Ink></span>
      </button>
      <span className="sr-only" role="status">{note ? artwork[note.art] + '. ' + note.text[lang] : artwork[story.object]}</span>
    </div>
  </dialog>;
}
