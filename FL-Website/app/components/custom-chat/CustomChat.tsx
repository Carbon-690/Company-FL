import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Gift, Ink } from './Artwork';
import { Chat } from './Chat';
import { PhoneTop } from './Phone';
import { conversation, stories, type Language } from './stories';
import styles from './CustomChat.module.css';
import phoneStyles from './Phone.module.css';

export function CustomChat({ requestOpen = false }: { requestOpen?: boolean }) {
  const { hash, search, state } = useLocation();
  const navigate = useNavigate();
  const phone = useRef<HTMLDivElement>(null);
  const [story, setStory] = useState(stories[0]);
  const [lang, setLang] = useState<Language>(0);
  const messages = useMemo(() => conversation(story, lang), [story, lang]);
  const [index, setIndex] = useState(2);
  const [playing, setPlaying] = useState(false);
  const [typing, setTyping] = useState(false);
  const [gift, setGift] = useState(false);
  const options = useRef<HTMLDialogElement>(null);
  const invitation = playing ? 'Pause the chat' : index === messages.length - 1 ?
    'Replay the chat' : index > 2 ? 'Resume the chat' : 'Play a sample chat';

  function pause() {
    setPlaying(false);
    setTyping(false);
  }

  function seek(i: number) {
    pause();
    setIndex(i);
  }

  function showPhone() {
    const device = phone.current;
    if (!device) return;
    const box = device.getBoundingClientRect();
    const header = parseFloat(getComputedStyle(device).scrollMarginTop);
    if (box.top < header || box.bottom > window.innerHeight) {
      device.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
  }

  function toggle() {
    if (playing) return pause();
    showPhone();
    if (index === messages.length - 1) setIndex(0);
    setPlaying(true);
  }

  useEffect(() => {
    if (!playing) return;
    const next = messages[index + 1];
    const current = messages[index];
    const lead = next.from === 'studio' ? 950 : 700;
    const extra = ['quote', 'photos', 'draft', 'revision', 'gift'].includes(current.attachment ?? '') ? 1500 : 0;
    const duration = Math.max(2300, current.body.length * 40) + extra;
    const dots = window.setTimeout(() => setTyping(true), duration - lead);
    const advance = window.setTimeout(() => {
      setTyping(false);
      setIndex(index + 1);
      if (index + 2 === messages.length) setPlaying(false);
    }, duration);
    return () => {
      window.clearTimeout(dots);
      window.clearTimeout(advance);
    };
  }, [playing, index, messages]);

  useEffect(() => {
    function onHide() { if (document.hidden) pause(); }
    const visibility = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < .25) pause();
    }, { threshold: .25 });
    visibility.observe(phone.current!);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      visibility.disconnect();
      document.removeEventListener('visibilitychange', onHide);
    };
  }, []);

  useEffect(() => {
    if (hash === '#gift' || requestOpen) pause();
    setGift(hash === '#gift' && !requestOpen);
  }, [hash, requestOpen]);

  function openGift() {
    pause();
    navigate({ search, hash: '#gift' }, { preventScrollReset: true, state: { fromSample: true } });
  }

  function closeGift() {
    if (state?.fromSample) navigate(-1);
    else navigate({ search, hash: '' }, { replace: true, preventScrollReset: true });
  }

  function openOptions() {
    pause();
    showPhone();
    options.current?.showModal();
  }

  return <section id="sample-gift" aria-label="Try a sample gift" className={styles.desk}>
    <button className={styles.invitation} type="button" onClick={toggle}>
      {invitation}
      <Ink viewBox="0 0 112 55">
        <path d="M3 13C32 44 68 53 105 17M84 20q15 1 23-7-1 12-4 23" />
      </Ink>
    </button>
    <div className={phoneStyles.phone} ref={phone}>
      <Ink className={styles.hearts} viewBox="0 0 66 49">
        <path d="M24 42C15 36-2 23 4 16c4-5 11-1 14 3 2-11 14-14 15-5 1 6-5 19-9 28ZM42 29C39 16 36 5 42 3q6-2 8 9C64 1 69 13 57 19Z" />
      </Ink>
      <div className={phoneStyles.screen}>
        <PhoneTop story={story} lang={lang} time={messages[index].time} openOptions={openOptions}
          typing={typing && messages[index + 1]?.from === 'studio'} />
        <Chat key={story.ticket} {...{ story, lang, messages, index, playing, typing, pause, openGift, toggle, seek }} />
      </div>
    </div>
    <dialog className={styles.choices} ref={options} aria-labelledby="options-title"
      onClick={event => { if (event.target === options.current) options.current.close(); }}>
      <div>
        <header>
          <h2 id="options-title">Sample chat</h2>
          <button onClick={() => options.current?.close()}>Done</button>
        </header>
        <div className={styles.occasions} role="group" aria-label="Sample stories">
          {stories.map(item => <button key={item.occasion} aria-pressed={story === item}
            onClick={() => { if (item !== story) { setStory(item); seek(2); } }}>
            {item.occasion}
            {story === item && <Ink><path d="m4 12 5 5L20 6" /></Ink>}
          </button>)}
        </div>
        <div className={styles.language} role="group" aria-label="Chat language">
          {(['English', 'Hinglish'] as const).map((label, i) => <button key={label} aria-pressed={i === lang}
            onClick={() => setLang(i as Language)}>
            {label}
            <Ink viewBox="0 0 95 42">
              <path d="M74 4C51-1 1 6 2 23c1 18 49 19 71 11 31-11 24-35-24-29" />
            </Ink>
          </button>)}
        </div>
      </div>
    </dialog>
    {gift && <Gift story={story} lang={lang} close={closeGift} />}
  </section>;
}
