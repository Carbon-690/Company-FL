import type { BackendProduct } from '../lib/backend';
import { hasGiftEditor, isPersonalizationTemplate, type PersonalizationTemplate } from '../lib/personalization';
import demos from './store-demos.json' with { type: 'json' };
import { giftFromProduct } from './gifts';

// Each illustration belongs to one published cover. Replacing the cover or
// editing its tagline in Admin must take precedence over this edition.
const tickets = new Map<string, { art: string; alt: string; tagline?: string; caption?: string }>([
  ['3140439b-6614-46c2-b00b-4e8a816df5da', { art: 'missing-you-oclock', alt: 'A bear saves a seat on a bench at sunset' }],
  ['d9fd2838-296e-4704-bea1-fec89ce49ef7', { art: 'make-some-wishes', alt: 'A wisp of smoke rises from the first birthday candle' }],
  ['a62719ca-ff5b-48c0-8d07-88600cb296bd', { art: 'birthday-book', alt: 'A cake photo peeks out of a gingham present as the ribbon comes loose' }],
  ['059c0172-02d9-53ce-8aee-3648e1db5d3b', { art: 'birthday-airmail', alt: 'A kitten pilot flies above peach clouds, its pink scarf streaming behind' }],
  ['e08b516c-5930-538f-b6f9-2178e5e66f15', { art: 'birthday-picnic', alt: 'An ivory ribbon comes loose from a red box with gold stars in a sunny meadow' }],
  ['ef5fae4f-abec-58f7-9963-ac76f0b12e42', { art: 'a-year-together', alt: 'A record plays beside a snapshot of a couple laughing under a red umbrella on a scooter' }],
  ['739b3679-3af9-58d3-b2b3-163de56ff667', { art: 'girlfriend-board-exam', alt: 'Two plush kittens high-five on a spiral notebook' }],
  ['77d75b03-d4d2-5a3e-ab8f-99cac3d64507', { art: 'boyfriend-board-exam', alt: 'The tabby tries to peek at the examiner’s spiral notepad' }],
  ['683ce9d3-0dcd-5f99-b6af-cb85f0f4081c', { art: 'all-our-sundays', alt: 'A page turns between photos of two coffees and a couple sharing a red umbrella' }],
  ['ffc3240a-d7e1-5eba-b594-f881646a48f0', { art: 'for-those-days', alt: 'Five envelopes with different painted flaps and red lotus seals fan out beside the untied cord' }],
  ['5098da87-bbe5-5643-81c8-48ed287bf577', { art: 'the-rose-i-kept', alt: 'One crimson petal lifts from a five-petal flower with a golden heart at its centre' }],
  ['370a7448-1d29-50ec-b971-f78359067837', { art: 'im-sorry-for-her', alt: 'A cream kitten with a red bow speaks with a paw on her chest while the grey kitten listens' }],
  ['51332b06-6883-56f1-b73d-ae285c3a1ecb', { art: 'im-sorry-for-him', alt: 'A ginger kitten draws cream thread through a tear in a red felt heart' }],
  ['72ee6d64-7954-4bc5-857a-92cf93c7a5c7', { art: 'miles-apart', alt: 'A couple holding hands under a tiny heart' }],
  ['1873a7b7-d84d-4258-94f5-9256332e2768', {
    art: 'our-evening', alt: 'A couple looking into each other’s eyes under a tiny heart',
  }],
  ['f1156c35-b380-46e0-8fb8-250d28c62a7c', {
    art: 'melody-secret', alt: 'A vinyl record in a floral sleeve',
    tagline: 'A stunning music experience that unfolds into a breathtaking confession.',
    caption: 'Send a song only they’ll understand.',
  }],
  ['91f74c40-48ed-4d4a-8cb9-98e9402ace85', {
    art: 'valentine-edition', alt: 'Love letter and two photographs',
    tagline: 'A breathtaking interactive journey through your love story.',
    caption: 'Relive your story, one date at a time.',
  }],
  ['ab498b35-69f2-4dde-9a18-f7150789569b', {
    art: 'warm-of-kiss', alt: 'A kiss on a handwritten note',
    tagline: 'A playful, interactive digital kiss that they can literally feel.',
    caption: 'Send a kiss across the miles.',
  }],
  ['823ba014-81c5-44d5-8cd0-d6a3eb633683', {
    art: 'hold-me-close', alt: 'Two teddy bears sharing a scarf',
    tagline: 'A digital hug to give them the warmth they need.',
    caption: 'Wrap them in a hug from afar.',
  }],
  ['4aa4ac56-63d3-46ca-a8ed-73404d961711', {
    art: 'promises-i-made', alt: 'A stack of notes tied with a red ribbon',
    tagline: 'A playful deck that unlocks a customized collection of your sweetest promises.',
    caption: 'Five promises for the two of you.',
  }],
  ['98b7cbeb-eead-4590-a910-dfb93218a7ea', {
    art: 'constellation-love', alt: 'A heart traced in stars beside the moon',
    tagline: 'Turn your favourite memories into a sky of your own.',
    caption: 'Turn your memories into stars.',
  }],
]);

const requirements: Partial<Record<PersonalizationTemplate, string>> = {
  'hold-me-close': 'You’ll need 3 photos and a letter',
  'warm-of-kiss': 'You’ll need 5 photos',
  'promises-i-made': 'You’ll need 5 promises, each with a photo',
  'valentine-edition': 'You’ll need 5 photos, 3 dates and a letter',
  'night-sky-love': 'You’ll need your story and 1–8 photos',
  'melody-secret': 'Write a message and keep the music or add 1–2 songs',
  'all-our-sundays': 'You’ll need 1–12 photos',
  'the-rose-i-kept': 'You’ll need 1–4 photos with titles and captions',
  'birthday-airmail': 'You’ll need 1–8 photos with captions',
  'birthday-picnic': 'You can add up to 8 photos',
  'a-year-together': 'You’ll need 5 photos, plus an optional sixth',
  'birthday-book': 'You’ll need 2 cover photos and 6 album photos',
  'make-some-wishes': 'You’ll need 3–5 photos of your own',
  'miles-apart': 'Choose 3–5 photos or use the gift illustrations',
  'our-evening': 'You’ll need 3 photos of your own',
};

export function storeTicket(product: BackendProduct) {
  const gift = giftFromProduct(product);
  const ticket = gift.cover && tickets.get(gift.cover.id);
  const template = product.template_key;
  const personalizable = product.template_version === 2 && isPersonalizationTemplate(template);
  const demoPath = personalizable && product.template_key in demos && demos[product.template_key as keyof typeof demos] === gift.preview
    ? `/gift-previews/${product.template_key}/` : null;
  return {
    ...gift,
    slug: product.slug,
    photoRequirement: personalizable ? requirements[template] ?? null : null,
    demoPath,
    directPreview: hasGiftEditor(product.template_key) && demoPath ? demoPath : gift.preview,
    personalizable,
    illustration: ticket && { src: `/assets/store/tickets/${ticket.art}.webp`, alt: ticket.alt },
    caption: ticket?.caption && ticket.tagline === gift.description ? ticket.caption : gift.description,
  };
}
