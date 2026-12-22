// The single pen stroke draws both loops of the bow as the shop comes into view.
export function GiftRibbon() {
  return <svg data-gift-ribbon aria-hidden="true" viewBox="0 0 520 76" width="520" height="76"
    fill="none" strokeLinecap="round" strokeLinejoin="round">
    <g stroke="#673b34" strokeWidth="1.9">
      <path fill="#ffdbab" d="m239 39 42-2-1 31-39 2Z" />
      <path fill="#edaa73" stroke="none" d="m240 45 39-2-1 5-36 2Z" />
      <path fill="#fff0c8" d="m236 34 47-2 1 12-47 2Z" />
      <path fill="#df7b84" d="m255 34 9-1 1 36h-9Z" />
      <path stroke="#fff4da" strokeWidth="1.5" d="m259 38 .3 9m-15 6 .6 10" />
    </g>
    <path pathLength="1" stroke="#ac3b56" strokeWidth="2.6"
      d="M5 42C55 18 109 64 142 40C177 14 133 7 137 29C144 65 220 25 260 33C225 34 196 -3 226 7Q243 12 260 33C273 1 321 -6 293 20Q282 30 260 33C311 24 326 66 390 36Q449 10 515 36" />
    <path stroke="#c87838" strokeWidth="2.4" d="m205 25-7-3m13 11-11 2m111-11 9-6m-4 13 10-1" />
  </svg>;
}

const steps = '/assets/story/gift-steps.webp';

// The homepage already needs the whole sheet for the story. Only the standalone
// store opts into the smaller two-portrait sheet, with the same crop positions.
export function StorePortrait({ side, eager }: { side: 'sender' | 'recipient'; eager: boolean }) {
  const image = <img src={steps} alt="" width="1254" height="1254"
    loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'low' : undefined} decoding="async" />;

  return <span data-portrait={side} aria-hidden="true">
    {eager ? <picture>
      {/* The sheet is twice the width of a portrait in Storefront.module.css. */}
      <source media="(max-width: 767px)" sizes="(max-width: 600px) 50.5vw, 47vw"
        srcSet={`/assets/story/gift-steps-store-627.webp 627w, ${steps} 1254w`} />
      {image}
    </picture> : image}
  </span>;
}

export function ScarfDiamonds() {
  return <svg viewBox="0 0 63 16" width="63" height="16" aria-hidden="true">
    <path fill="#d46368" d="M0 8 7 1l2 1 5 6-7 7Z" />
    <path fill="#6b9075" d="m16 8 7-8 7 7-1 2-6 6Z" />
    <path fill="#dd913a" d="m32 8 7-7 7 7-7 8-6-6Z" />
    <path fill="#9f6b90" d="m48 8 7-8 8 8-7 7-2-1Z" />
  </svg>;
}

export function StoreTitle({ primary }: { primary: boolean }) {
  const Heading = primary ? 'h1' : 'h2';
  return <div>
    <p>
      <ScarfDiamonds />
      Digital gift store
    </p>
    <Heading id="store-heading" tabIndex={primary ? undefined : -1}>Gifts for every{' '}<em>feeling.
      <svg viewBox="0 0 270 24" aria-hidden="true">
        <path fill="#d88999" d="M2 17Q97 1 194 7l-9 1q52 0 83 6Q137 7 12 21l75-10Z" />
        <path fill="none" stroke="#bf636e" strokeWidth="1.5" d="M35 22Q133 5 258 16M13 16l38-5" />
      </svg>
    </em></Heading>
  </div>;
}

export function InkArrow() {
  return <svg width="23" height="16" viewBox="0 0 28 18" fill="none" stroke="currentColor"
    strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" aria-hidden="true">
    <path d="M2 10Q14 8 26 9M17 2l9 7-10 7" />
  </svg>;
}

// Small drawings use the ink, fabric and paper colours from the story.
const drawings = {
  all: <>
    <path fill="#f8d297" d="M5 12 27 11 26 28 6 29Z" />
    <path fill="#ffdfb4" d="M3 10 28 9 29 15 3 16Z" />
    <path fill="#de7280" d="M14 10Q1 4 9 3Q13 2 16 10Q20-1 24 4Q27 8 18 10L19 28H14Z" />
  </>,
  free: <>
    <path fill="#aaceaf" d="M3 15 15 3l12 1 1 12L15 29Z" />
    <circle cx="22" cy="9" r="2" fill="#fff5df" />
    <path fill="#fff5df" d="M16 22Q5 18 10 14Q12 13 14 15Q18 10 19 15Q19 18 16 22Z" />
  </>,
  love: <>
    <path fill="#ec9099" d="M16 28C11 23 1 18 2 10Q4 0 15 10C23-4 35 6 28 17Q25 22 16 28Z" />
    <path stroke="#fff4d9" d="M6 13Q5 8 9 8" />
  </>,
  birthday: <>
    <path fill="#e5a55f" d="M4 15 28 14 28 26Q18 30 4 27Z" />
    <path fill="#fff3db" stroke="none" d="m5 21 22-1v3l-22 1Z" />
    <path fill="#f0a1ac" d="M4 19C1 14 5 12 15 12C29 11 31 15 28 19Q25 22 22 17Q20 23 15 18Q12 22 9 17Q7 21 4 19Z" />
    <path fill="#f9d06c" d="M15 7Q12 6 16 1Q20 6 17 7Z" />
    <path d="M16 8v6M2 28l28-1" />
  </>,
  anniversary: <>
    <path stroke="#a27134" strokeWidth="3.2" d="M19 18a8 8 0 1 1-16 .4A8 8 0 0 1 19 18Z" />
    <path stroke="#dfac52" strokeWidth="1.4" d="M19 18a8 8 0 1 1-16 .4A8 8 0 0 1 19 18Z" />
    <path stroke="#94524c" strokeWidth="2.7" d="M15 22a8 8 0 1 0-2-6" />
    <path fill="#f29da5" d="M21 11C9 4 18-1 21 5Q25-1 28 4Q30 7 21 11Z" />
  </>,
  party: <>
    <path fill="#f9d294" d="M3 29 9 9 23 22Z" />
    <path stroke="#b8485e" strokeWidth="2.6" d="m8 16 8 8M6 22l4 4" />
    <path d="M15 11Q20 7 14 3M20 15q4-6 10-3M21 9l5-6" />
    <path stroke="#568567" strokeWidth="3" d="m26 18 2 1M7 5l1 1" />
  </>,
  sorry: <>
    <path fill="#f7d7a2" d="M3 8 29 7 28 25 4 26Z" />
    <path d="M4 9 16 18 29 8M4 25l9-10M28 24l-9-9" />
    <path fill="#e78590" d="M16 21Q6 12 13 12L16 14Q20 9 22 14Q23 16 16 21Z" />
  </>,
  custom: <>
    <path fill="#f5cd86" d="M5 20 22 3Q24 1 29 7L12 25 3 28Z" />
    <path fill="#eb9094" d="M19 6 23 2Q26 1 30 7L26 11Z" />
    <path fill="#fff2dc" d="m6 20 6 5-9 3Z" />
    <path d="m4 25 2 2M10 20l11-11" />
  </>,
};

export function OccasionIcon({ name }: { name: keyof typeof drawings }) {
  return <svg width="26" height="26" viewBox="0 0 32 32" fill="none" stroke="#53382f"
    strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" aria-hidden="true">{drawings[name]}</svg>;
}
