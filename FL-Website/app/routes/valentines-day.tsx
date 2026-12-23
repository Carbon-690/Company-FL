import { Link } from 'react-router';
import { CuratedOccasion, type OccasionChoice } from '../components/CuratedOccasion';
import { occasionLinks, occasionMeta } from '../components/OccasionCard';
import { valentineGifts, valentinePath } from '../data/valentine-gifts';
import type { Catalog } from '../lib/backend';
import type { Route } from './+types/valentines-day';
import styles from '../components/Occasion.module.css';

export const links = occasionLinks;

export const meta: Route.MetaFunction = ({ matches }) => {
  const root = matches.find(match => match?.id === 'root')?.data as { catalog?: Catalog } | undefined;
  const choices = valentineGifts(root?.catalog?.products ?? []);
  return occasionMeta({
    path: valentinePath, name: 'Valentine’s Day gifts', listName: 'Digital Valentine’s Day gifts',
    title: 'Personalised Digital Valentine’s Day Gifts | Forever Link',
    description: 'Find a digital Valentine’s Day gift for your partner. Compare prices and photo requirements, preview a gift and send your personalised surprise by link.',
    image: '/assets/store/social/the-rose-i-kept.png',
    imageAlt: 'A petal lifts from a crimson rose with a golden heart at its centre',
    products: choices.map(choice => choice.product),
  });
};

function HeartThread() {
  return <svg className={styles.garland} viewBox="0 0 360 154" fill="none" aria-hidden="true">
    <g stroke="#a33551" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M-12 24Q17 48 59 49C135 53 97 2 70 45S128 98 177 61S244 16 247 43S185 66 217 17Q230-3 268-8" />
      <path d="M74 49q-2 11-8 22m99-1 6 24m57-67 12 34" />
      <g stroke="#663b32" strokeWidth="1.6">
        <path fill="#db6978" d="M66 72C43 40 15 75 53 108C112 96 98 52 66 72Z" />
        <path fill="#f4b8b0" d="M171 94C146 76 135 107 177 122C207 90 180 70 171 94Z" />
        <path fill="#e78785" d="M240 61C221 43 201 68 238 94C280 73 262 43 240 61Z" />
      </g>
      <path stroke="#fff1d8" strokeWidth="3" d="M42 76q4-12 15-5m96 27q0-6 7-5m64-27q2-7 8-4" />
    </g>
    <path fill="#c88441" d="m119 98 4 10 10 4-10 4-4 10-4-10-10-4 10-4Zm158-67 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" />
  </svg>;
}

function Questions({ choices }: { choices: OccasionChoice[] }) {
  const song = choices.find(choice => choice.slug === 'melody-secret')?.product;
  const ask = choices.find(choice => choice.slug === 'valentine-edition')?.product;
  return <section className={styles.questions} aria-labelledby="valentines-faq">
    <h2 id="valentines-faq">Before you <em>send it</em></h2>
    <div>
      {song && <details>
        <summary>What can I send if we don’t have photos together?</summary>
        <p>Try <Link to={'/gifts/' + song.slug}>{song.title}</Link>. Write your message and keep the original music or add up to two songs. They’ll hear the music while they read.</p>
      </details>}
      {ask && <details>
        <summary>Which gift asks “Will you be my Valentine?”</summary>
        <p><Link to={'/gifts/' + ask.slug}>{ask.title}</Link> asks the question after they scratch to reveal your promise and open your love letter. You can add a message for when they say yes.</p>
      </details>}
      <details>
        <summary>Can I make it early and send it on 14 February?</summary>
        <p>Yes. Check the link duration on the gift page first. The clock starts when Forever Link releases the gift, even if you wait to share it. For a 24-hour link, confirm it close to the time you want to send it.</p>
      </details>
      <details>
        <summary>How can I surprise my long-distance partner?</summary>
        <p>Once you receive your gift link, send it to them in a message. If you want to see their reaction, start a video call before they open it.</p>
      </details>
    </div>
  </section>;
}

export default function ValentinesDay() {
  return <CuratedOccasion name="Valentine’s Day" path={valentinePath} icon="love" select={valentineGifts}
    decoration={<><HeartThread /><HeartThread /></>} subtitle="Send a digital gift by link.">
    {choices => <Questions choices={choices} />}
  </CuratedOccasion>;
}
