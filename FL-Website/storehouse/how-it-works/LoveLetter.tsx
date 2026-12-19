import { useRef, useState } from 'react';
import { Art, Diamond, GiftLink, Heading, stepArt, steps } from './Art';
import s from './LoveLetter.module.css';

function Postmark() {
  return <svg className={s.postmark} viewBox="0 0 134 80" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
    <circle cx="44" cy="41" r="32" strokeDasharray="39 1 62 1 13 2" />
    <circle cx="44" cy="41" r="27.5" strokeWidth=".9" />
    <g transform="rotate(-8 44 41)" strokeLinejoin="round" strokeLinecap="round">
      <path d="M28 31l31 1v20l-31-1ZM29 32l14 12 16-11m-30 17 10-9m10 0 9 10" />
      <path fill="currentColor" d="M44 46c-10-6-4-12 0-7 6-5 9 2 0 7Z" />
    </g>
    <path d="M70 33c21 11 33-15 62-2M68 41c21 11 33-15 62-2M68 49c21 11 33-15 62-2" />
  </svg>;
}

export function LoveLetter() {
  const [selected, setSelected] = useState(0);
  const book = useRef<HTMLDivElement>(null);

  function open(index: number) {
    setSelected(index);
    // On narrow screens the preceding picture collapses above the new step.
    requestAnimationFrame(() => {
      const row = book.current?.querySelector<HTMLElement>('[aria-expanded=true]');
      if (row && row.getBoundingClientRect().top < 125) row.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  }

  return <div className={s.stationery}>
    <div className={s.book} ref={book}>
      <Postmark />
      <div className={s.letter}>
        <Heading accent="works.">How it</Heading>
        <ol className={s.lines}>
          {steps.map(({ title, text, caption }, i) => {
            const active = i === selected;
            return <li key={title}>
              <button type="button" aria-expanded={active} aria-controls={'letter-' + i} onClick={() => open(i)}>
                <span className={s.num}>0{i + 1}</span>
                <span>{title}</span>
                {active ? <Diamond index={i} /> : <span className={s.plus} aria-hidden="true">+</span>}
              </button>
              <div id={'letter-' + i} hidden={!active}>
                <p>{text}</p>
                {active && <figure className={s.page}>
                  <Art name={stepArt[i]} className={s.picture} />
                  <figcaption>{caption}</figcaption>
                </figure>}
              </div>
            </li>;
          })}
        </ol>
        <GiftLink />
      </div>
    </div>
  </div>;
}
