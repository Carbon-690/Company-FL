import type { BackendProduct } from '../lib/backend';

export const anniversaryPath = '/occasions/anniversary';

// A shortlist from the broader Store filter. The photo guidance and copy
// belong to these specific editions, even if a slug is reused in the future.
const choices = [
  {
    slug: 'a-year-together', photos: '5–6 photos',
    story: 'They revisit six highlights from your year, play a record and open your letter for the year ahead.',
  },
  {
    slug: 'all-our-sundays', photos: '1–12 photos', shortcut: '1 photo',
    story: 'Turn even one photo into an anniversary album. The picture they choose goes on a date invitation they can save.',
  },
  {
    slug: 'miles-apart', photos: 'No photos needed', shortcut: 'No photos',
    story: 'Pick 3–5 of our illustrations or use your own photos. Hide notes on the back and make plans for your next visit.',
  },
  {
    slug: 'promises-i-made', photos: '5 photos', freeShortcut: true,
    story: 'Pair each photo with a promise for the year ahead. They catch a cheeky cat to unlock the five cards.',
  },
];

export function anniversaryGifts(products: BackendProduct[]) {
  return choices.flatMap(choice => {
    const product = products.find(item => item.published && item.categories?.includes('anniversary') &&
      item.slug === choice.slug && item.template_key === choice.slug && item.template_version === 2);
    return product ? [{ product, ...choice }] : [];
  });
}
