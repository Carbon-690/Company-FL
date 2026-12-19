import { useState } from 'react';
import { Sketch } from '../../app/components/CustomSketchbook';
import styles from './CustomSketchbook.module.css';

const examples = [
  {
    occasion: 'Birthday',
    idea: '“It’s my sister’s first birthday away from home. Can we take her back to our old room?”',
    photo: 'sisters', alt: 'Two sisters reading by torchlight under a blanket.',
    title: 'A house full of memories', gift: 'house', action: 'Open the door',
    surprises: [
      { art: 'book', note: 'You always said “one more page” and read me the whole book. Happy birthday, Didi.', action: 'Close the door' },
    ],
  },
  {
    occasion: 'Anniversary',
    idea: '“I still have both tickets from our first trip. Could we relive it for our anniversary?”',
    photo: 'couple', alt: 'A couple sharing a window seat on a train.',
    title: 'Our first trip, unpacked', gift: 'suitcase', action: 'Open the suitcase',
    surprises: [
      { art: 'hills', note: 'You woke me up to see the sunrise. I pretended to sleep so you’d keep holding my hand.', action: 'Pack it up again' },
    ],
  },
  {
    occasion: 'Just because',
    idea: '“My best friend’s had a hard week. I want to leave her little notes to open whenever she likes.”',
    photo: 'friends', alt: 'Two friends laughing and hugging each other.',
    title: 'A jar of little pick-me-ups', gift: 'jar', action: 'Pick a note',
    surprises: [
      { art: 'socks', note: 'Remember when we wore odd socks to school on purpose? Still my favourite pair.', action: 'Pick another note' },
      { art: 'bike', note: 'Sunday ride? I’ll bring breakfast. You pick the long way home, like you always do.', action: 'Put the notes back' },
    ],
  },
] as const;

function Binding() {
  return <span aria-hidden="true" className={styles.binding}>
    {Array.from({ length: 12 }, (_, i) => <i key={i} />)}
  </span>;
}

export function CustomSketchbook() {
  const [selected, setSelected] = useState(0);
  const [opened, setOpened] = useState(0);
  const example = examples[selected];
  const surprise = example.surprises[opened - 1];
  const action = surprise?.action ?? example.action;

  return <section className={styles.studio} aria-label="Try a sample gift">
    <Sketch art="stationery" className={styles.tools} />
    <div className={styles.index}>
      <div className={styles.tabs} role="group" aria-label="Gift examples">
        {examples.map(({ occasion }, index) =>
          <button type="button" key={occasion} aria-pressed={selected === index} aria-controls="sample-gift"
            onClick={() => { setSelected(index); setOpened(0); }}>{occasion}</button>)}
      </div>
      <p className={styles.hint} aria-hidden="true">
        <svg viewBox="0 0 90 26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M88 13Q51 -6 3 20m9-16L3 20l19 3" />
        </svg>
        Try a sample gift
      </p>
    </div>
    <div id="sample-gift" className={styles.book}>
      <div className={styles.left}>
        <div className={styles.brief} key={example.occasion}>
          <h2 className={styles.caption}>Sample idea</h2>
          <div className={styles.photo}><Sketch className={styles.sketch} art={example.photo} alt={example.alt} /></div>
          <p>{example.idea}</p>
        </div>
      </div>
      <Binding />
      <div className={styles.right}>
        <h2 id="sample-title" className={styles.giftTitle}>{example.title}</h2>
        <button type="button" className={styles.gift} aria-label={action} aria-describedby="sample-title"
          onClick={() => setOpened((opened + 1) % (example.surprises.length + 1))}>
          <span key={selected} className={styles.stage} data-gift={example.gift} data-step={opened}>
            <span aria-hidden="true" className={styles.object}>
              <Sketch className={styles.sketch} art={example.gift} />
              <span className={styles.detail} />
            </span>
            {surprise && <span key={surprise.art} className={styles.surprise}>
              <Sketch className={styles.sketch} art={surprise.art} />
              <span>{surprise.note}</span>
            </span>}
          </span>
          <span className={styles.prompt}>{action}
            <svg aria-hidden="true" viewBox="0 0 48 32" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 25C28 30 42 18 43 4m-11 8 11-9 3 13" />
            </svg>
          </span>
        </button>
      </div>
    </div>
    <span role="status" className="sr-only">{surprise?.note ?? `${example.idea} ${example.title}. ${example.action}.`}</span>
  </section>;
}
