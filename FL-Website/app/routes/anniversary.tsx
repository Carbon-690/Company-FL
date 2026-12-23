import { Link } from 'react-router';
import { CuratedOccasion, type OccasionChoice } from '../components/CuratedOccasion';
import { occasionLinks, occasionMeta } from '../components/OccasionCard';
import { anniversaryGifts, anniversaryPath } from '../data/anniversary-gifts';
import type { Catalog } from '../lib/backend';
import type { Route } from './+types/anniversary';
import styles from '../components/Occasion.module.css';

export const links = occasionLinks;

export const meta: Route.MetaFunction = ({ matches }) => {
  const root = matches.find(match => match?.id === 'root')?.data as { catalog?: Catalog } | undefined;
  return occasionMeta({
    path: anniversaryPath, name: 'Anniversary gifts', listName: 'Digital anniversary gifts for couples',
    title: 'Personalised Digital Anniversary Gifts for Couples | Forever Link',
    description: 'Turn your memories into a digital anniversary gift. Compare photo albums, love letters and promise cards, preview a gift and send it to your partner by link.',
    image: '/assets/store/social/all-our-sundays.png',
    imageAlt: 'An open photo album with a smiling couple, daisies and coffee in the afternoon sun',
    products: anniversaryGifts(root?.catalog?.products ?? []).map(choice => choice.product),
  });
};

function PhotoLine() {
  return <svg className={styles.garland} viewBox="0 0 360 154" fill="none" aria-hidden="true">
    <path d="M-12 8Q148 105 304-7" stroke="#96354c" strokeWidth="2.4" />
    <g stroke="#754533" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
      <g transform="translate(62 33) rotate(11)">
        <rect width="68" height="76" rx="2" fill="#fffbec" />
        <path d="M7 8h54v49H7z" fill="#f7c6a3" />
        <circle cx="41" cy="24" r="8" fill="#fff2b3" stroke="none" />
        <path d="M7 42q14-20 32 0t22-1v16H7Z" fill="#d87b72" />
        <path d="M7 54q30-16 54-19v22H7Z" fill="#9e5360" />
        <path d="M31-7h6v20h-6z" fill="#dda14b" />
      </g>
      <g transform="translate(180 46) rotate(-13)">
        <rect width="66" height="72" rx="2" fill="#fffaea" />
        <path d="M7 8h52v46H7z" fill="#f4d8c6" />
        <path d="M33 45C2 27 23 11 33 24C48 8 61 32 33 45Z" fill="#d6606f" />
        <path d="M30-8h6v20h-6z" fill="#dda14b" />
      </g>
    </g>
    <path fill="#c28535" d="m149 75 4 11 10 4-10 4-4 11-4-11-10-4 10-4Zm128-52 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" />
  </svg>;
}

function Questions({ choices }: { choices: OccasionChoice[] }) {
  const recap = choices.find(choice => choice.slug === 'a-year-together')?.product;
  const album = choices.find(choice => choice.slug === 'all-our-sundays')?.product;
  const apart = choices.find(choice => choice.slug === 'miles-apart')?.product;
  return <section className={styles.questions} aria-labelledby="anniversary-faq">
    <h2 id="anniversary-faq">Before you <em>send it</em></h2>
    <div>
      {recap && <details>
        <summary>What can I make for our first anniversary?</summary>
        <p>In <Link to={'/gifts/' + recap.slug}>{recap.title}</Link>, choose five moments from one calendar year. Add a month and a note to each photo, then write four promises for the year ahead. You can hide a sixth photo inside your letter.</p>
      </details>}
      {album && <details>
        <summary>Can I invite them on a date with just one photo?</summary>
        <p>Yes. In <Link to={'/gifts/' + album.slug}>{album.title}</Link>, your photo becomes the album cover and goes on the invitation. You can skip the captions and photo dates. Try a plan like “Back to our first café this Sunday?”</p>
      </details>}
      {apart && <details>
        <summary>What can I send for a long-distance anniversary without photos?</summary>
        <p>Choose 3–5 of the illustrations in <Link to={'/gifts/' + apart.slug}>{apart.title}</Link>. Add a caption and a note to each one. Your partner can turn them over, read your letter and pick plans for your next visit.</p>
      </details>}
      <details>
        <summary>Can I make the gift before our anniversary?</summary>
        <p>Yes. You choose when to share the link. Its lifetime starts when Forever Link releases the gift, even if you send it later. Check the duration on the gift page before you confirm.</p>
      </details>
    </div>
  </section>;
}

export default function Anniversary() {
  return <CuratedOccasion name="Anniversary" path={anniversaryPath} icon="anniversary" select={anniversaryGifts}
    decoration={<><PhotoLine /><PhotoLine /></>} subtitle="Share a digital gift by link.">
    {choices => <Questions choices={choices} />}
  </CuratedOccasion>;
}
