import { useEffect, useRef } from 'react';
import { Art, Diamond, GiftLink, Heading, Kicker, stepArt, steps } from './Art';
import s from './RedThread.module.css';

function Thread() {
  return <>
    <svg className={s.wide} aria-hidden="true" viewBox="0 0 1200 76" preserveAspectRatio="none">
      <path pathLength="1" d="M2 46 Q57 13 150 41 C200 56 267 66 305 36 C337 4 287 3 300 32 Q316 63 450 41 C552 12 571 31 587 41 C600 51 615 42 608 30 C599 17 583 33 609 45 Q650 65 750 41 C810 24 868 26 890 46 C916 69 926 35 902 37 C869 42 900 82 1050 41 Q1110 17 1163 37 C1170 39 1181 45 1188 34 C1205 10 1179 9 1179 28 C1161 2 1151 24 1180 44" />
    </svg>
    <svg className={s.tall} aria-hidden="true" viewBox="0 0 40 400" preserveAspectRatio="none">
      <path d="M19 0Q8 20 20 50C29 75 8 90 14 105C26 126 38 86 18 99Q5 112 20 150Q33 174 18 200Q8 218 20 250C30 280 12 305 9 295C2 275 33 288 20 320Q12 336 20 350Q34 379 18 399" />
    </svg>
  </>;
}

export function RedThread() {
  const row = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = row.current!;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    const paint = () => {
      frame = 0;
      const { top, height } = list.getBoundingClientRect();
      const travel = Math.min(innerHeight * .52, height * .75);
      // On a phone the line follows the reader down the list. The final few
      // inches of a desktop scroll complete the full horizontal drawing.
      const distance = Math.max(travel, height - innerHeight * .12);
      const value = (innerHeight - top) / distance;
      list.style.setProperty('--draw', String(reduce.matches ? 1 : Math.min(1, Math.max(0, value))));
    };
    const update = () => { if (!frame) frame = requestAnimationFrame(paint); };
    const resize = new ResizeObserver(update);
    resize.observe(list);
    paint();
    window.addEventListener('scroll', update, { passive: true });
    reduce.addEventListener('change', update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', update);
      reduce.removeEventListener('change', update);
      resize.disconnect();
    };
  }, []);

  return <div className={s.thread}>
    <header><Kicker /><Heading accent="a smile.">From a thought to</Heading></header>
    <ol ref={row} className={s.list}>
      {steps.map(({ title, text }, i) => <li key={title}>
        <Art name={stepArt[i]} className={s.drawing} />
        <div className={s.marker}>{i === 0 && <Thread />}<Diamond index={i} numbered /></div>
        <div className={s.copy}><h3>{title}</h3><p>{text}</p></div>
      </li>)}
    </ol>
    <GiftLink />
  </div>;
}
