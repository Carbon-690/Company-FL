import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Sketch } from '../../app/components/CustomSketchbook';
import { Gift, Ink, type StoryProps } from '../../app/components/custom-chat/Artwork';
import { Chat } from '../../app/components/custom-chat/Chat';
import { PhoneTop } from '../../app/components/custom-chat/Phone';
import { conversation, stories, type Language } from '../../app/components/custom-chat/stories';
import studio from '../../app/components/custom-chat/CustomChat.module.css';
import phone from '../../app/components/custom-chat/Phone.module.css';

type Story = StoryProps['story'];
const layout = document.body.dataset.layout || new URLSearchParams(location.search).get('layout');
const inline = layout === 'a';

function Arrow() {
  return <Ink viewBox="0 0 112 55">
    <path d="M3 13C32 44 68 53 105 17M84 20q15 1 23-7-1 12-4 23" />
  </Ink>;
}

function PlayIcon() {
  return <Ink><path fill="currentColor" d="M6.5 4.6a1 1 0 0 1 1.6-.8l11 7.4a1 1 0 0 1 0 1.6l-11 7.4a1 1 0 0 1-1.6-.8Z" /></Ink>;
}

function Hearts() {
  return <Ink className="hearts" viewBox="0 0 66 49">
    <path d="M24 42C15 36-2 23 4 16c4-5 11-1 14 3 2-11 14-14 15-5 1 6-5 19-9 28ZM42 29C39 16 36 5 42 3q6-2 8 9C64 1 69 13 57 19Z" />
  </Ink>;
}

function Memories({ start, resume }: { start: (story: Story) => void; resume?: Story }) {
  const excerpts = {
    house: 'Can we take Didi back to our old room?',
    suitcase: 'I still have both tickets.',
    jar: 'Could we tuck a few good days in a jar?',
  };
  return <div className="memories">
    <h2>Pick a sample chat <Arrow /></h2>
    <div className="photos">
      {stories.map(item => <button className="print" key={item.ticket} onClick={() => start(item)}
        aria-haspopup="dialog" aria-describedby={'memory-' + item.object}
        aria-label={(resume === item ? 'Resume ' : 'Play ') + item.occasion + ' chat'}>
        <span className="tape"/>
        <span className="snapshot"><Sketch art={item.memory} /></span>
        <span className="thought" id={'memory-' + item.object}>
          <span>“{item.caption[0]}”</span>
          <span>“{excerpts[item.object]}”</span>
        </span>
        <span className="listen"><span><PlayIcon /></span>{resume === item ? 'Resume ' : ''}{item.occasion}</span>
      </button>)}
    </div>
  </div>;
}

function Keepsake({ story, lang, change, start, resume }: StoryProps & {
  change: (story: Story) => void; start: () => void; resume: boolean;
}) {
  const [step,setStep] = useState(0);
  useEffect(() => setStep(0), [story]);
  const note = story.notes[step-1];
  const again = step === story.notes.length;
  const action = !step ? story.action[lang] : again
    ? (lang ? 'Phir se dekho' : 'See it again') : (lang ? 'Agla note padho' : 'Pick another note');
  const move = (by: number) => {
    setStep(0);
    change(stories[(stories.indexOf(story) + by + stories.length) % stories.length]);
  };
  return <div className="keepsake">
    <div className="browse">
      <button aria-label="Previous sample gift" onClick={() => move(-1)}><Ink><path d="m15 5-7 7 7 7" /></Ink></button>
      <span aria-live="polite">{story.occasion} gift</span>
      <button aria-label="Next sample gift" onClick={() => move(1)}><Ink><path d="m9 5 7 7-7 7" /></Ink></button>
    </div>
    <h2>{story.title[lang]}</h2>
    <button className="reveal" onClick={() => setStep(again ? 0 : step+1)} aria-label={action}>
      <span key={story.ticket+step} className="drawing" data-note={Boolean(note)}>
        <Sketch art={note ? note.art : story.object} />
        {note && <span>{note.text[lang]}</span>}
      </span>
      <span className="open">{action}
        {!note && <Ink viewBox="0 0 101 48"><path d="M87 41C108 4 31 27 6 6M9 21 5 5l19-2" /></Ink>}
      </span>
    </button>
    <span className="sr-only" role="status">{note?.text[lang]}</span>
    <button className="behind" onClick={start} aria-haspopup="dialog">
      <span><PlayIcon /></span>{resume ? 'Resume the chat' : 'Play the chat behind this gift'}
    </button>
  </div>;
}

export function CustomChat({ requestOpen }: { requestOpen: boolean }) {
  const [story, setStory] = useState(stories[0]);
  const [lang, setLang] = useState<Language>(0);
  const [index,setIndex] = useState(2);
  const [playing,setPlaying] = useState(false);
  const [typing,setTyping] = useState(false);
  const options = useRef<HTMLDialogElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const device = useRef<HTMLDivElement>(null);
  const startOnOpen = useRef(false);
  const { hash, search, state } = useLocation();
  const navigate = useNavigate();
  const gift = hash === '#gift';
  const expanded = !inline && (hash === '#sample' || (gift && state?.returnTo === '#sample'));
  const messages = useMemo(() => conversation(story,lang),[story,lang]);
  const [ready,setReady] = useState(inline);
  const resume = index > 2 && index < messages.length - 1;
  const visible = inline || expanded;

  function pause() {
    setPlaying(false);
    setTyping(false);
  }
  function seek(position: number) {
    pause();
    setIndex(position);
  }
  function change(item: Story) {
    if (item !== story) {
      setStory(item);
      seek(2);
    }
  }
  function open(target: '#sample' | '#gift') {
    navigate({ search, hash: target }, { preventScrollReset: true, state: {returnTo: hash} });
  }
  function close() {
    if (state?.returnTo !== undefined) navigate(-1);
    else navigate({search, hash: ''}, {replace: true});
  }
  function launch(item: Story = story) {
    if (item !== story || index === messages.length-1) setIndex(2);
    setStory(item);
    pause();
    startOnOpen.current = true;
    open('#sample');
  }
  // Route alternate entry points through Chat's play control so that its
  // opening layout, reading position and playback state stay in sync.
  function pressPlay() {
    device.current?.querySelector<HTMLButtonElement>('.' + phone.play)?.click();
  }
  function toggle() {
    if (playing) return pause();
    if (index === messages.length-1) setIndex(0);
    if (inline) {
      const box = device.current?.getBoundingClientRect();
      if (box && (box.top < 64 || box.bottom > innerHeight)) device.current?.scrollIntoView({block:'center', behavior:'instant'});
    }
    setPlaying(true);
  }
  function openOptions() {
    pause();
    options.current?.showModal();
  }
  function openGift() {
    pause();
    open('#gift');
  }
  useEffect(() => {
    if (requestOpen || gift || !visible) pause();
  }, [requestOpen, gift, visible]);
  // Measure the other studies' players only after opening their dialogs.
  useLayoutEffect(() => {
    if (!expanded) return;
    const dialog = modal.current!;
    dialog.showModal();
    setReady(true);
    return () => dialog.close();
  }, [expanded]);
  useEffect(() => {
    if (expanded && ready && startOnOpen.current && !gift) {
      startOnOpen.current = false;
      pressPlay();
    }
  }, [expanded, ready, gift]);
  useEffect(() => {
    if (!visible) return;
    const hide = () => { if (document.hidden) pause(); };
    document.addEventListener('visibilitychange', hide);
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < .25) pause();
    }, {threshold:.25});
    if (device.current) observer.observe(device.current);
    return () => {
      document.removeEventListener('visibilitychange',hide);
      observer.disconnect();
    };
  }, [visible, ready]);
  useEffect(() => {
    const next = messages[index+1];
    if (!playing || !next || !visible) return;
    const current = messages[index];
    const delay = Math.max(2300, current.body.length * 40) +
      (['quote','photos','draft','revision','gift'].includes(current.attachment ?? '') ? 1500 : 0);
    const dots = window.setTimeout(() => setTyping(true), delay - (next.from === 'studio' ? 950 : 700));
    const advance = window.setTimeout(() => {
      setTyping(false);
      setIndex(index+1);
      if (index+2 === messages.length) setPlaying(false);
    },delay);
    return () => { window.clearTimeout(dots); window.clearTimeout(advance); };
  }, [playing, visible, index, messages]);

  const picker = <dialog className={studio.choices} ref={options} aria-labelledby="choices-title"
    onClick={event => { if (event.target === options.current) options.current.close(); }}>
    <div>
      <header><h2 id="choices-title">Sample chat</h2><button onClick={() => options.current?.close()}>Done</button></header>
      <div className={studio.occasions} role="group" aria-label="Sample stories">
        {stories.map(item => <button key={item.ticket} aria-pressed={story === item} onClick={() => change(item)}>
          {item.occasion}{story === item && <Ink><path d="m4 12 5 5L20 6" /></Ink>}
        </button>)}
      </div>
      <div className={studio.language} role="group" aria-label="Chat language">
        {(['English','Hinglish'] as const).map((label,i) => <button key={label} aria-pressed={i===lang}
          onClick={() => setLang(i as Language)}>{label}
          <Ink viewBox="0 0 95 42"><path d="M74 4C51-1 1 6 2 23c1 18 49 19 71 11 31-11 24-35-24-29" /></Ink>
        </button>)}
      </div>
    </div>
  </dialog>;
  const player = <div className={phone.phone} ref={device}>
    <div className={phone.screen}>
      <PhoneTop {...{story,lang,openOptions}} time={messages[index].time} typing={typing && messages[index+1]?.from === 'studio'} />
      <Chat key={story.ticket} {...{story,lang,messages,index,playing,typing,pause,openGift,toggle,seek}} />
    </div>
  </div>;

  return <section className={studio.desk + ' stage'} id="sample-gift" aria-label="Try a sample gift">
    {inline && <>
      <button className="invitation" onClick={index === messages.length-1 ? toggle : pressPlay}>
        {playing ? 'Pause the chat' : index === messages.length-1 ? 'Replay the chat' : resume ? 'Resume the chat' : 'Play a sample chat'}
        <Arrow />
      </button>
      <div className="live"><Hearts />{player}</div>
    </>}
    {layout === 'b' && <Memories start={launch} resume={resume ? story : undefined} />}
    {layout === 'c' && <Keepsake {...{story,lang,change,resume}} start={() => launch()} />}
    {!inline && <dialog ref={modal} className="theatre" aria-label="Sample conversation" onCancel={event => {
      event.preventDefault();
      close();
    }} onClick={event => { if (event.target === modal.current) close(); }}>
      <button className="exit" aria-label="Back to studio" onClick={close}>
        <Ink><path d="M6 6l12 12M18 6 6 18" /></Ink>
      </button>
      {ready && player}
    </dialog>}
    {picker}
    {gift && <Gift {...{story,lang,close}} />}
  </section>;
}
