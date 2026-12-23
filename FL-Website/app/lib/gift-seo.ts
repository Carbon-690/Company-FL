import type { BackendProduct } from './backend';
import { productDescription } from './seo.ts';

// Only the public gift page and its share previews use this copy. The visible
// story and Product schema continue to use the catalogue description.
const gifts = new Map<string, { label: string; description: string; templateKey?: string }>([
  ['make-some-wishes', {
    label: 'Interactive Birthday Gift',
    description: 'Send a virtual birthday cake with 3–5 photos and a letter. They can blow out the candles, cut a slice and watch fireworks by the sea.',
  }],
  ['birthday-book', {
    label: 'Personalised Photo Album',
    description: 'Turn eight photos into a digital birthday book. Tuck six little notes inside, add a song and hide your birthday letter behind heart balloons.',
  }],
  ['birthday-airmail', {
    label: 'Digital Scratch Card',
    description: 'Let a kitten fly in with your birthday letter. They can scratch a ticket to reveal their age, pop balloons for notes and choose a birthday plan.',
  }],
  ['birthday-picnic', {
    label: 'Virtual Cake & Voice Note',
    description: 'Send a birthday picnic by link with a cake and a letter in your own words. Add a voice note for them to play as they read. Photos are optional.',
  }],
  ['miles-apart', {
    label: 'Long-Distance Relationship Gift',
    description: 'Give your long-distance partner something to look forward to. Share photo memories, a virtual hug and a list of dates to try when you meet again.',
  }],
  ['our-evening', {
    label: 'Digital Love Letter with Photos',
    description: 'Spend an evening together from afar. Hide a note behind each of three photos, send a virtual hug and leave a love letter under the same sky.',
  }],
  ['missing-you-oclock', {
    label: 'An “I Miss You” Gift',
    description: 'Say “I miss you” with a little bear who saves them a seat at sunset. Add your names and a favourite song for the journey to a midnight letter.',
  }],
  ['for-those-days', {
    label: 'Digital Open When Letters',
    description: 'Write five “open when” letters for days they miss you, need a laugh or have news to share. They can choose a letter and write a postcard back.',
  }],
  ['a-year-together', {
    label: 'Anniversary Photo Gift',
    description: 'Celebrate your anniversary with a year of photos, six highlights and a song that takes you back. Add four promises and a letter for the year ahead.',
  }],
  ['all-our-sundays', {
    label: 'Photo Album for Couples',
    description: 'Make a digital photo album for your partner with up to 12 photos. The picture they pick becomes part of a date invitation they can save.',
  }],
  ['constellation-love', {
    templateKey: 'night-sky-love',
    label: 'Your Story in the Stars',
    description: 'Turn your photos and special dates into an interactive night sky. Your partner can open the stars one by one to read the story you wrote.',
  }],
  ['the-rose-i-kept', {
    label: 'Digital Rose & Love Letter',
    description: 'Hide five reasons you love them in the petals of a pressed rose. Add photos, a love letter and an invitation to your next date.',
  }],
  ['valentine-edition', {
    label: 'Will You Be My Valentine?',
    description: 'Ask “Will you be my Valentine?” with a timeline of three special dates, five photos and a love letter. Hide a promise for them to scratch and reveal.',
  }],
  ['melody-secret', {
    label: 'A Love Confession with Music',
    description: 'Choose up to two songs and write a message for someone you love. They’ll read it as the music plays, just before a surprise “I love you” reveal.',
  }],
  ['girlfriend-board-exam', {
    label: 'Custom Love Quiz',
    description: 'How well does your girlfriend know you? Turn your inside jokes into a quiz. She gets a hug for every right answer and a dare for every miss.',
  }],
  ['boyfriend-board-exam', {
    label: 'Relationship Quiz',
    description: 'Make a quiz for your boyfriend with up to 20 questions and your own dares. A kitten marks his answers, and he gets a certificate to save.',
  }],
  ['im-sorry-for-her', {
    label: 'Personal Apology Letter',
    description: 'Write an apology letter to your girlfriend in your own words. A kitten brings her flowers and your note, with space to reply or ask for time.',
  }],
  ['im-sorry-for-him', {
    label: 'Personal Apology Letter',
    description: 'Send your boyfriend an apology letter that says what you regret and what you’ll change. He can share how he feels or read it in his own time.',
  }],
  ['hold-me-close', {
    label: 'Virtual Hug with Photos',
    description: 'Send a virtual hug to someone you miss. When the two bears hug, your message appears. They can then open your letter and look through three photos.',
  }],
  ['warm-of-kiss', {
    label: 'Virtual Kiss with Photos',
    description: 'Send a virtual kiss with five of your favourite photos. They tap the heart to open a sealed envelope and find a teddy bear ready to blow a kiss.',
  }],
  ['promises-i-made', {
    label: 'Digital Promise Cards',
    description: 'Pair five promises with five photos to make a set of cards for your partner. First they’ll have to catch a cheeky cat to unlock the deck.',
  }],
]);

export function giftSeo(product: BackendProduct) {
  const gift = gifts.get(product.slug);
  if (!gift || product.template_version !== 2 || product.template_key !== (gift.templateKey ?? product.slug)) {
    return {
      title: `${product.title} Personalized Digital Gift | Forever Link`,
      description: productDescription(product),
    };
  }
  const free = product.kind === 'free' && product.price_minor === 0 ? 'Free ' : '';
  const separator = product.title.includes('—') ? ' | ' : ' – ';
  return {
    title: `${product.title}${separator}${free}${gift.label} | Forever Link`,
    description: gift.description,
  };
}
