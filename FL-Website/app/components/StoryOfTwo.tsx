import { Link } from 'react-router';
import s from './StoryOfTwo.module.css';

const stepsArt = '/assets/story/gift-steps.webp';
const storyArt = '/assets/story/couple-story.webp';

const drawings = {
  write: [stepsArt, 'topRight', 'He writes a note to go with their photos.'],
  link: [stepsArt, 'bottomLeft', 'The gift link arrives on his phone.'],
  smile: [stepsArt, 'bottomRight', 'She opens his gift with a smile.'],
  think: [storyArt, 'topLeft', 'He smiles at the thought of her.'],
  read: [storyArt, 'topRight', 'She reads a book over a cup of tea.'],
  send: [storyArt, 'bottomLeft', 'He sends her the gift link.'],
  receive: [storyArt, 'bottomRight', 'She puts down her book to open his surprise.'],
};

type Drawing = keyof typeof drawings;
type Scene = {
  id: string;
  title: string;
  accent: string;
  him: Drawing;
  her: Drawing;
  copy: string;
  color: string;
};

export const scenes: Scene[] = [
  { id: 'feeling', title: 'He thinks', accent: 'of her.', him: 'think', her: 'read', color: '#c4565d',
    copy: 'It’s just another day, until he decides to surprise her with a digital gift.' },
  { id: 'personalization', title: 'He makes it', accent: 'personal.', him: 'write', her: 'read', color: '#5d846e',
    copy: 'He adds a photo of them laughing and writes a love note for her.' },
  { id: 'delivery', title: 'The link comes', accent: 'to him.', him: 'link', her: 'read', color: '#cc792b',
    copy: 'He checks his details and completes his order. His gift link arrives by email or WhatsApp.' },
  { id: 'connection', title: 'He shares it.', accent: 'She smiles.', him: 'send', her: 'smile', color: '#916584',
    copy: 'He sends her the link. She opens it and laughs all over again.' },
];

function Art({ name, notification = false }: { name: Drawing; notification?: boolean }) {
  const [src, position, alt] = drawings[name];
  return <span className={s.art + (notification ? ' ' + s.notification : '')}>
    <img src={src} className={s[position]} alt={notification ? '' : alt} width="1254" height="1254"
      loading="lazy" fetchPriority="low" decoding="async" />
  </span>;
}

function Arrow() {
  return <svg width="26" height="17" viewBox="0 0 28 18" fill="none" stroke="currentColor" strokeLinecap="round"
    strokeLinejoin="round" strokeWidth="1.8" aria-hidden="true"><path d="M2 10Q14 8 26 9M17 2l9 7-10 7" /></svg>;
}

function Parcel({ end }: { end: boolean }) {
  return <div className={s.string} aria-hidden="true">
    <svg viewBox="0 0 480 120" preserveAspectRatio="none">
      <path d="M4 58C83 37 95 98 145 81C183 69 163 40 150 56C119 93 205 101 244 61S337 15 372 45Q423 87 477 46" />
    </svg>
    <span className={s.parcel}>
      {end ? <svg key="heart" viewBox="0 0 60 50">
        <path d="M38 45C32 40 8 34 6 21 4 8 19 8 27 22 26 14 29 1 37 3c13 4 5 25 1 40-1 3-1 4-2 4" fill="#e8909a" />
        <path d="M10 15C14 10 23 17 27 23M37 5c9 4 5 19 3 25" />
      </svg> : <svg viewBox="0 0 60 54">
        <path fill="#f6c6b3" d="M9 24l42-1-1 25-41 1Z" />
        <path fill="#ffdfb7" d="M5 16l49-1v10L5 26Z" />
        <path fill="#dc7281" d="M26 16l8-1v34l-8 1Z M30 16C-4 14 20-9 30 16C37-9 59 13 30 16Z" />
      </svg>}
    </span>
  </div>;
}

function ScenePanel({ scene, index, active }: { scene: Scene; index: number; active: boolean }) {
  const last = index === scenes.length - 1;
  return <article id={'chapter-' + scene.id} className={s.scene} data-story-scene data-index={index}
    data-aura-section={scene.id} data-active={active}>
    <header data-scene-copy>
      <div className={s.words}>
        <h2 className={s.heading}>{scene.title}{' '}<em>{scene.accent}
          <svg aria-hidden="true" viewBox="0 0 220 15" preserveAspectRatio="none">
            <path d="M2 14Q82 -6 218 8Q130 3 2 14M34 13Q125 1 201 11Q106 6 34 13" />
          </svg>
        </em></h2>
        <p>{scene.copy}</p>
      </div>
    </header>
    <div className={s.pair} data-scene-art>
      <figure><Art name={scene.him} /><figcaption>His side</figcaption></figure>
      <figure>
        {last && <Art name="receive" notification />}
        <Art name={scene.her} />
        <figcaption>Her side</figcaption>
      </figure>
    </div>
  </article>;
}

export function StoryOfTwo({ index, visit }: { index: number; visit: (next: number) => void }) {
  const end = index === scenes.length - 1;
  return <section className={s.story} id="discover" aria-label="How it works">
    <div className={s.track} data-story-track>
      <span className={s.start} data-story-start aria-hidden="true" />
      <div className={s.stage} data-story-stage data-scene={index + 1}>
        <div className={s.frames} aria-live="polite">
          {scenes.map((scene, i) => <ScenePanel key={scene.id} scene={scene} index={i} active={i === index} />)}
          <div className={s.bridge}><Parcel end={end} /></div>
        </div>
        <div className={s.foot} data-story-actions>
          <div className={s.controls} role="group" aria-label="Story scenes">
            <button type="button" aria-label="Previous scene" disabled={!index} onClick={() => visit(index - 1)}><Arrow /></button>
            {scenes.map(({ id, title, accent, color }, i) => <button type="button" key={id}
              aria-label={title + ' ' + accent} aria-controls={'chapter-' + id} aria-pressed={i === index} onClick={() => visit(i)}>
              <span className={s.diamond} style={{ backgroundColor: color }} />
            </button>)}
            <button type="button" aria-label="Next scene" disabled={end} onClick={() => visit(index + 1)}><Arrow /></button>
          </div>
          <Link to="/gifts" className={s.giftLink}>Create a gift <Arrow /></Link>
        </div>
      </div>
    </div>
  </section>;
}
