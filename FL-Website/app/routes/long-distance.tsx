import { Link } from 'react-router';
import { CuratedOccasion, type OccasionChoice } from '../components/CuratedOccasion';
import { occasionLinks, occasionMeta } from '../components/OccasionCard';
import { longDistanceGifts, longDistancePath } from '../data/long-distance-gifts';
import type { Catalog } from '../lib/backend';
import type { Route } from './+types/long-distance';
import styles from '../components/Occasion.module.css';

export const links = occasionLinks;

export const meta: Route.MetaFunction = ({ matches }) => {
  const root = matches.find(match => match?.id === 'root')?.data as { catalog?: Catalog } | undefined;
  return occasionMeta({
    path: longDistancePath, name: 'Long-distance gifts', listName: 'Digital gifts for long-distance couples',
    title: 'Long-Distance Relationship Gifts to Send by Link | Forever Link',
    description: 'Preview digital gifts for your long-distance partner. Send a virtual hug with three photos, write Open When letters or share a story with just your names.',
    image: '/assets/store/social/miles-apart.png',
    imageAlt: 'An illustrated couple holding hands in a car with the city lights ahead at night',
    products: longDistanceGifts(root?.catalog?.products ?? []).map(choice => choice.product),
  });
};

function PaperPlane() {
  return <svg className={styles.garland} viewBox="0 0 360 154" fill="none" aria-hidden="true">
    <path d="M6 65Q63 64 113 109C68 54 107 28 127 55C159 32 178 77 113 109Q168 135 228 80"
      stroke="#96354c" strokeWidth="2.6" strokeDasharray="6 8" strokeLinecap="round" />
    <g stroke="#754533" strokeWidth="2" strokeLinejoin="round">
      <path d="M204 52 306 20 258 109 243 79 224 91 225 68Z" fill="#fffbec" />
      <path d="M225 68 306 20 240 76 224 91Z" fill="#dd7a80" />
      <path d="M240 76 306 20 258 109Z" fill="#f9c3b5" />
    </g>
    <path fill="#c28535" d="m182 34 4 11 10 4-10 4-4 11-4-11-10-4 10-4Zm115 45 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" />
  </svg>;
}

function Questions({ choices }: { choices: OccasionChoice[] }) {
  const bear = choices.find(choice => choice.slug === 'missing-you-oclock')?.product;
  const apart = choices.find(choice => choice.slug === 'miles-apart')?.product;
  const letters = choices.find(choice => choice.slug === 'for-those-days')?.product;
  return <section className={styles.questions} aria-labelledby="long-distance-faq">
    <h2 id="long-distance-faq">Before you <em>send it</em></h2>
    <div>
      {bear && <details>
        <summary>What if we don’t know when we’ll meet again?</summary>
        <p>Try <Link to={'/gifts/' + bear.slug}>{bear.title}</Link>. You only need your names. The letter is already written, and you can add your song to the bear’s record player.</p>
      </details>}
      {apart && <details>
        <summary>Can we plan our next visit without photos together?</summary>
        <p>Yes. In <Link to={'/gifts/' + apart.slug}>{apart.title}</Link>, add a caption and a note to each illustration. Enter how many days you’ve been together and how many days until you meet. Those numbers stay fixed. Add one to five plans for your partner to choose from.</p>
      </details>}
      {letters && <details>
        <summary>Whose time zone do the Open When letters use?</summary>
        <p>In <Link to={'/gifts/' + letters.slug}>{letters.title}</Link>, a dated letter opens at midnight on your partner’s device. Choose a date before the gift link expires or leave it blank so they can read it straight away.</p>
      </details>}
      <details>
        <summary>Do we both need to be online at the same time?</summary>
        <p>No. Share the link in a message and your partner can open it when they wake up. Check the link duration on the gift page. It starts when Forever Link releases the gift, even if you share it later.</p>
      </details>
    </div>
  </section>;
}

export default function LongDistance() {
  return <CuratedOccasion name="Long-distance" path={longDistancePath} icon="love" select={longDistanceGifts}
    decoration={<><PaperPlane /><PaperPlane /></>} subtitle="Send a little love by link.">
    {choices => <Questions choices={choices} />}
  </CuratedOccasion>;
}
