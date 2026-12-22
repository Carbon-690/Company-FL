import { recipientLink, type RecipientKey } from '../../supabase/functions/foreverlink-api/recipient-links';
import type { GiftQrTemplate } from '../../supabase/functions/foreverlink-api/gift-qr/draw';

type Gift = { title: string; card?: GiftQrTemplate; art?: string };
const releases: Record<RecipientKey, Gift> = {
  'missing-you-oclock': { title: 'Missing You O’Clock', card: 'clock' },
  'make-some-wishes': { title: 'Make Some Wishes', card: 'wishes' },
  'birthday-book': { title: 'Birthday Book', card: 'book' },
  'birthday-airmail': { title: 'Birthday Airmail', card: 'airmail' },
  'birthday-picnic': { title: 'Birthday Picnic', card: 'picnic' },
  'a-year-together': { title: 'A Year Together', card: 'year' },
  'girlfriend-board-exam': { title: 'Girlfriend Board Exam', card: 'girlfriend' },
  'boyfriend-board-exam': { title: 'Boyfriend Board Exam', card: 'boyfriend' },
  'all-our-sundays': { title: 'All Our Sundays', card: 'sundays' },
  'for-those-days': { title: 'For Those Days', card: 'letters' },
  'the-rose-i-kept': { title: 'The Rose I Kept', card: 'rose' },
  'im-sorry-for-her': { title: 'I’m Sorry — For Her', card: 'sorryher' },
  'im-sorry-for-him': { title: 'I’m Sorry — For Him', card: 'sorryhim' },
  'miles-apart': { title: 'Miles Apart', card: 'miles' },
  'our-evening': { title: 'Our evening', card: 'evening' },
  'night-sky-love': { title: 'Constellation Love', card: 'cosmic', art: 'constellation-love' },
  'melody-secret': { title: 'Melody Secret', card: 'vinyl' },
  'valentine-edition': { title: 'Valentine Edition', card: 'valentine' },
  'hold-me-close': { title: 'Hold Me Close' },
  'warm-of-kiss': { title: 'Warm of Kiss' },
  'promises-i-made': { title: 'Promises I made' },
};

// Display only. A title match never grants access to a gift or QR card.
export function giftThumbnail(title: string) {
  const release = Object.entries(releases).find(([, gift]) => gift.title.toLowerCase() === title.trim().toLowerCase());
  return release && `/assets/store/email-covers/${release[1].art ?? release[0]}.jpg`;
}

// A fragment is untrusted. Match the entire released base, including the path,
// before using a link for navigation, copying or generating a QR card.
export function buyerGift(hash: string) {
  const fields = new URLSearchParams(hash.slice(1));
  const link = fields.get('link');
  if (!link || fields.getAll('link').length !== 1 || fields.getAll('qr').length > 1 ||
      [...fields.keys()].some(key => key !== 'link' && key !== 'qr')) return null;
  const address = recipientLink(link, import.meta.env.DEV);
  if (!address) return null;
  const { title, art = address.key, card } = releases[address.key];
  return { link: address.link, title, art, card: fields.get('qr') === card ? card : undefined };
}
