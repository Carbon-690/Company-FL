import { useLayoutEffect, useRef, useState } from 'react';
import { Sketch } from '../CustomSketchbook';
import { Ink, Quote, type StoryProps } from './Artwork';
import { artwork, stages, type Message } from './stories';
import styles from './Phone.module.css';

type BubbleProps = StoryProps & { message: Message; openGift: () => void };

function Attachment({ story, lang, message, openGift }: BubbleProps) {
  switch (message.attachment) {
    case 'memory':
      return <span className={styles.memory}><Sketch art={story.memory} alt={artwork[story.memory]} /></span>;
    case 'idea':
      return <span className={styles.memory}><Sketch art={story.object} alt={artwork[story.object]} /></span>;
    case 'quote':
      return <Quote story={story} lang={lang} />;
    case 'receipt':
      return <span className={styles.receipt}>
        <Ink><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></Ink>
        {story.price} · {lang ? 'Payment verify ho gayi' : 'Payment verified'}
      </span>;
    case 'photos':
      return <span className={styles.photos} role="img" aria-label="Two reference photos from the customer">
        <Sketch art={story.memory} /><Sketch art={story.object === 'house' ? 'house' : story.notes[0].art} />
      </span>;
    case 'draft':
    case 'revision':
      return <span className={styles.draft}>
        <Sketch art={story.notes[0].art} />
        <span>{story[message.attachment][lang]}</span>
      </span>;
    case 'gift':
      return <button className={styles['gift-link']} aria-haspopup="dialog" onClick={openGift}>
        <Sketch art={story.object} />
        <b>{story.title[lang]}</b>
        <span>{lang ? 'Gift kholo' : 'Open gift'}<Ink><path d="M3 12h18m-7-7 7 7-7 7" /></Ink></span>
      </button>;
    default:
      return null;
  }
}

function Bubble(props: BubbleProps) {
  const { message } = props;
  const mine = message.from === 'me';
  return <div className={styles.exchange} data-side={message.from}>
    {message.date && <div className={styles.date}>{message.stage === 0 && 'Sample chat · '}{message.date}</div>}
    <div className={styles.bubble}>
      <span className="sr-only">{mine ? props.story.name : 'Forever Link'} </span>
      <Attachment {...props} />
      {message.body}
      <span className={styles.stamp} aria-hidden="true">{message.time}
        {mine && <Ink viewBox="0 0 21 12"><path d="m1 6 4 4q6-7 9-9M9 8l2 2 9-9" /></Ink>}
      </span>
    </div>
  </div>;
}

type ChatProps = StoryProps & {
  messages: Message[];
  index: number;
  playing: boolean;
  typing: boolean;
  pause: () => void;
  openGift: () => void;
  toggle: () => void;
  seek: (index: number) => void;
};

export function Chat({ story, lang, messages, index, playing, typing, pause, openGift, toggle, seek: setPosition }: ChatProps) {
  const log = useRef<HTMLDivElement>(null);
  const anchor = useRef({ index: 0, top: 0 });
  const previousLang = useRef(lang);
  const opening = useRef(true);
  const manualScroll = useRef(false);
  const [reading, setReading] = useState(false);
  const [preview, setPreview] = useState<number | null>(null);
  const current = messages[index];
  const next = messages[index + 1];
  const chapter = current.stage;
  const displayChapter = preview ?? chapter;
  const label = !next ? (lang ? 'Gift kholo' : 'Open gift') : playing ? 'Pause' : index <= 2 ? 'Play chat' : 'Resume';
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function seek(target: number) {
    opening.current = false;
    manualScroll.current = false;
    setReading(false);
    setPosition(target);
  }

  function goToLatest(smooth = false) {
    const thread = log.current!;
    manualScroll.current = false;
    setReading(false);
    thread.scrollTo({ top: thread.scrollHeight, behavior: smooth && !reduced() ? 'smooth' : 'instant' });
  }

  function jumpToChapter(stage: number) {
    const thread = log.current!;
    // Leave the proposal or payment instructions on screen before the reply
    // if the viewport cannot fit a full exchange at the current text size.
    const compact = thread.clientHeight < 14 * parseFloat(getComputedStyle(thread).lineHeight);
    const positions = messages.map(message => message.stage);
    const first = compact && (stage === 2 || stage === 3);
    const target = first ? positions.indexOf(stage) : positions.lastIndexOf(stage);
    if (index === target) goToLatest();
    setPreview(null);
    seek(target);
  }

  // Keep the original ticket visible. When space grows, try the full
  // three-message greeting again before the visitor starts navigating.
  function fitOpening(allowMore: boolean) {
    if (!opening.current) return;
    const thread = log.current!;
    thread.scrollTop = 0;
    const entries = Array.from(thread.children) as HTMLElement[];
    const overflow = entries.findIndex(entry => entry.offsetTop + entry.offsetHeight > thread.clientHeight + 2);
    if (overflow >= 0) setPosition(Math.max(0, overflow - 1));
    else if (allowMore && entries.length < 3) setPosition(2);
  }

  useLayoutEffect(() => {
    const thread = log.current!;
    let { clientWidth: width, clientHeight: height } = thread;
    const observer = new ResizeObserver(() => {
      if (width === thread.clientWidth && height === thread.clientHeight) return;
      width = thread.clientWidth;
      height = thread.clientHeight;
      if (opening.current) fitOpening(true);
      else if (!manualScroll.current) goToLatest();
    });
    // The website can hydrate before the studio fonts finish loading.
    const onFontsLoaded = () => fitOpening(true);
    document.fonts.addEventListener('loadingdone', onFontsLoaded);
    observer.observe(thread);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener('loadingdone', onFontsLoaded);
    };
  }, []);

  useLayoutEffect(() => {
    const thread = log.current!;
    const translating = previousLang.current !== lang;
    previousLang.current = lang;
    if (opening.current) {
      fitOpening(translating);
    } else if (translating && reading) {
      const target = thread.children[anchor.current.index] as HTMLElement;
      if (target) thread.scrollTop = target.offsetTop - anchor.current.top;
    } else if (index === 0 || (translating && index < 3)) {
      thread.scrollTop = 0;
    } else if (current.attachment === 'quote' && !typing) {
      // A long quote can take up the entire window in landscape.
      thread.scrollTop = (thread.children[index] as HTMLElement).offsetTop - 5;
    } else {
      goToLatest(playing);
    }
  }, [index, typing, lang]);

  // Both the handwritten invitation and the player can start the same chat.
  useLayoutEffect(() => {
    if (!playing) return;
    opening.current = false;
    if (reading) goToLatest();
  }, [playing]);

  function readHistory() {
    manualScroll.current = true;
    pause();
  }

  return <>
    <div className={styles.inbox}>
      <div className={styles.thread} tabIndex={0} aria-label="Sample conversation" role="region"
        ref={log} lang={lang ? 'hi-Latn' : 'en'}
        onWheel={event => { if (event.deltaY < 0) readHistory(); }} onTouchStart={pause}
        onPointerDown={readHistory}
        onKeyDown={event => { if (['PageUp', 'ArrowUp', 'Home'].includes(event.key)) readHistory(); }}
        onScroll={event => {
          const el = event.currentTarget;
          const away = el.scrollHeight - el.clientHeight - el.scrollTop > 24;
          // A keyboard scroll starts with small steps inside the bottom margin.
          if (!away && reading) manualScroll.current = false;
          if (away && manualScroll.current) {
            const entries = Array.from(el.children) as HTMLElement[];
            const i = entries.findIndex(child => child.offsetTop + child.offsetHeight > el.scrollTop);
            if (i >= 0) anchor.current = { index: i, top: entries[i].offsetTop - el.scrollTop };
          }
          setReading(away && manualScroll.current);
        }}>
        {messages.slice(0, index + 1).map((message, i) =>
          <Bubble key={i} message={message} story={story} lang={lang} openGift={openGift} />)}
        {typing && next && <div aria-hidden="true" className={styles.dots} data-side={next.from}><i /><i /><i /></div>}
      </div>
      {reading && !playing && <button className={styles.latest} aria-label="Jump to latest message" onClick={() => goToLatest(true)}>
        <Ink><path d="m6 9 6 6 6-6" /></Ink>
      </button>}
    </div>
    <div className={styles.player}>
      <div className={styles.chapter}>
        <span className={displayChapter === chapter ? undefined : styles.preview}>
          <b>{displayChapter + 1}/{stages.length}</b> {stages[displayChapter]}
        </span>
        {next ? <button onClick={openGift} aria-haspopup="dialog">
          Skip to gift<Ink><path d="M4 12h15m-6-6 6 6-6 6" /></Ink>
        </button> : <button onClick={toggle}>
          Replay chat<Ink><path d="M4 4v6h6M4 10a8.5 8.5 0 1 1 1 6" /></Ink>
        </button>}
      </div>
      <div className={styles.segments} role="group" aria-label="Jump to a chapter">
        {stages.map((stage, i) => <button key={stage} aria-label={stage}
          aria-current={i === chapter ? 'step' : undefined} data-done={i <= chapter}
          onPointerEnter={event => { if (event.pointerType === 'mouse') setPreview(i); }}
          onPointerLeave={() => setPreview(null)}
          onFocus={event => { if (event.currentTarget.matches(':focus-visible')) setPreview(i); }}
          onBlur={() => setPreview(null)}
          onClick={() => jumpToChapter(i)} />)}
      </div>
      <div className={styles.playback}>
        <button onClick={() => seek(index - 1)} disabled={!index} aria-label="Previous message" title="Previous message">
          <Ink><path d="M5 5v14m14-13L9 12l10 6Z" fill="currentColor" /></Ink>
        </button>
        <button onClick={next ? toggle : openGift} className={styles.play} aria-haspopup={next ? undefined : 'dialog'}>
          <Ink>{!next ? <path d="M2 8h20v4H2Zm2 4v9h16v-9M12 8v13M12 8C0 8 5-4 12 8c7-12 12 0 0 0Z" /> :
            playing ? <path d="M6 5h3v14H6Zm9 0h3v14h-3Z" fill="currentColor" /> : <path d="M6 4.5 19 12 6 19.5Z" fill="currentColor" />}</Ink>
          {label}
        </button>
        <button onClick={() => seek(index + 1)} disabled={!next} aria-label="Next message" title="Next message">
          <Ink><path d="M19 5v14M5 6l10 6-10 6Z" fill="currentColor" /></Ink>
        </button>
      </div>
    </div>
    <div role="status" className="sr-only" lang={lang ? 'hi-Latn' : 'en'}>
      {current.from === 'me' ? story.name : 'Forever Link'} {current.body}
      {current.attachment === 'quote' && <Quote story={story} lang={lang} />}
      {current.attachment === 'receipt' && ' ' + story.price + ' payment verified'}
      {(current.attachment === 'draft' || current.attachment === 'revision') && ' ' + story[current.attachment][lang]}
    </div>
  </>;
}
