import { Sketch } from '../CustomSketchbook';
import { Ink, type StoryProps } from './Artwork';
import styles from './Phone.module.css';

type PhoneTopProps = StoryProps & { time: string; typing: boolean; openOptions: () => void };

export function PhoneTop({ time, typing, story, lang, openOptions }: PhoneTopProps) {
  const selection = story.occasion + ' · ' + (lang ? 'Hinglish' : 'English');
  return <>
    <div className={styles.status} aria-hidden="true">
      <span>{time}</span><i />
      <svg viewBox="0 0 67 14" fill="currentColor">
        <rect y="8" width="3.5" height="5" rx=".8" /><rect x="5" y="6" width="3.5" height="7" rx=".8" />
        <rect x="10" y="3" width="3.5" height="10" rx=".8" /><rect x="15" width="3.5" height="13" rx=".8" />
        <path d="M22 4Q30-3 39 4L37 6Q30.5 1 24 6ZM25 7Q30 2 36 7L34 9Q30 6 27 9ZM28 10Q30.5 8 33 10L30.5 13Z" />
        <rect x="43" y="1.5" width="21" height="11" rx="3" stroke="currentColor" strokeOpacity=".6" fill="none" />
        <rect x="44.5" y="3" width="18" height="8" rx="2" /><path d="M65.5 5q3 2 0 4Z" />
      </svg>
    </div>
    <header className={styles.profile}>
      <button className={styles.options} onClick={openOptions} aria-haspopup="dialog"
        aria-label={'Forever Link · ' + selection + ' · Change story and language'} title="Change story and language">
        <span className={styles.avatar}><Sketch art="designer" /></span>
        <span>
          <b>Forever Link</b>
          <span className={typing ? styles.typing : undefined}>
            {typing ? 'typing…' : selection}<Ink><path d="m6 9 6 6 6-6" /></Ink>
          </span>
        </span>
      </button>
      <svg className={styles.wa} aria-label="WhatsApp" role="img" viewBox="0 0 32 32">
        <path d="M4.8 22.3a13 13 0 1 1 5 5L3 29l1.8-6.7Z" stroke="currentColor" strokeWidth="2.4" fill="none"/>
        <path fill="currentColor" d="M11 8.6c.6-.1 1 0 1.3.7l1.5 3.4c.2.5-.3 1-1.3 2.2-.3.3-.2.6 0 1 1 1.7 3.1 3.5 4.9 4.2.6.2.7.2 1.1-.3l1.4-1.7c.3-.3.5-.5 1.1-.2l3.2 1.6c.5.2.4 1.1.2 1.8-.6 2.3-3.3 3-5.3 2.4-4.8-1.4-8.3-4.9-10-8.3-.7-1.4-1.1-3.8.1-5.5.7-1 1.1-1.3 1.8-1.3Z" />
      </svg>
    </header>
  </>;
}
