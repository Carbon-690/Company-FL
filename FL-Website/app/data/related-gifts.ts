import type { BackendProduct } from '../lib/backend';

// Reasons belong to the comparison. A buyer looking at a photo book has a
// different reason to choose a picnic than someone looking at a virtual cake.
type Suggestion = [slug: string, reason: string];
const suggestions = new Map<string, [Suggestion, Suggestion]>([
  ['birthday-book', [
    ['birthday-picnic', 'No photos handy? Send a birthday letter with a voice note.'],
    ['make-some-wishes', 'Have 3–5 photos? Add a cake they can cut and fireworks by the sea.'],
  ]],
  ['birthday-picnic', [
    ['birthday-airmail', 'Let them scratch a birthday ticket and choose one of three plans.'],
    ['birthday-book', 'Turn eight photos into a birthday album with six tiny letters.'],
  ]],
  ['make-some-wishes', [
    ['birthday-picnic', 'Let them hear your birthday wish as they read your letter. Photos are optional.'],
    ['birthday-airmail', 'Start with just one photo and hide birthday notes in balloons they can pop.'],
  ]],
  ['birthday-airmail', [
    ['make-some-wishes', 'Skip the party plans and surprise them with a virtual cake and fireworks.'],
    ['birthday-book', 'Give each of six photos its own note, with two more photos on the cover.'],
  ]],
  ['miles-apart', [
    ['our-evening', 'Spend an evening together from afar with three photos and a love letter.'],
    ['missing-you-oclock', 'Just add your names for a day in the life of a bear who misses them.'],
  ]],
  ['our-evening', [
    ['miles-apart', 'Make a list of things to do when you finally see each other again.'],
    ['constellation-love', 'Hide your memories in a night sky they can explore one star at a time.'],
  ]],
  ['missing-you-oclock', [
    ['for-those-days', 'Prefer to write your own letters? Leave five for the days they miss you.'],
    ['miles-apart', 'Count the days until you meet and let them pick what you’ll do together.'],
  ]],
  ['for-those-days', [
    ['missing-you-oclock', 'Short on words? A little bear delivers a midnight letter already written for you.'],
    ['hold-me-close', 'Send one letter with three photos and a virtual hug they can open today.'],
  ]],
  ['hold-me-close', [
    ['warm-of-kiss', 'Trade the hug for a kiss and send five photos without writing a letter.'],
    ['our-evening', 'Make the hug part of a whole evening, with a hidden note behind each photo.'],
  ]],
  ['warm-of-kiss', [
    ['hold-me-close', 'Send a virtual hug with a letter and three favourite photos.'],
    ['melody-secret', 'Say “I love you” with a song and a message. No photos needed.'],
  ]],
  ['promises-i-made', [
    ['warm-of-kiss', 'Use the same five photos for a playful kiss. No writing needed.'],
    ['the-rose-i-kept', 'Give them five reasons you love them, one on each rose petal.'],
  ]],
  ['girlfriend-board-exam', [
    ['boyfriend-board-exam', 'Making a quiz for him? Give him a dare for every wrong answer.'],
    ['promises-i-made', 'Swap the quiz for a game of catch. A cheeky cat guards five promises.'],
  ]],
  ['boyfriend-board-exam', [
    ['girlfriend-board-exam', 'Making a quiz for her? Turn your inside jokes into questions and dares.'],
    ['promises-i-made', 'Let him chase a cat to unlock five photo cards with promises from you.'],
  ]],
  ['im-sorry-for-her', [
    ['im-sorry-for-him', 'Writing to him? Send a personal apology he can answer in his own time.'],
    ['for-those-days', 'If she needs time, leave five letters she can open when she’s ready.'],
  ]],
  ['im-sorry-for-him', [
    ['im-sorry-for-her', 'Writing to her? Send your apology with flowers and room to ask for time.'],
    ['for-those-days', 'Write him a letter for each of five moments, from a hard day to a fresh start.'],
  ]],
  ['a-year-together', [
    ['all-our-sundays', 'Have more photos? Make an anniversary album with up to 12 favourites.'],
    ['constellation-love', 'Go back further than a year. Mark the dates that matter to you in the stars.'],
  ]],
  ['all-our-sundays', [
    ['a-year-together', 'Celebrate a year together with photo prints, your song and four promises.'],
    ['the-rose-i-kept', 'Tuck a date invitation into a love story with just 1–4 photos.'],
  ]],
  ['constellation-love', [
    ['a-year-together', 'Focus on one year of memories with six highlights and a song you share.'],
    ['valentine-edition', 'Turn three special dates into a timeline ending with a Valentine’s question.'],
  ]],
  ['the-rose-i-kept', [
    ['all-our-sundays', 'Let them choose a favourite photo for a date invitation they can keep.'],
    ['melody-secret', 'Tell them how you feel while a song you picked plays. No photos needed.'],
  ]],
  ['valentine-edition', [
    ['the-rose-i-kept', 'Ask them on a date with a pressed rose and five reasons you love them.'],
    ['melody-secret', 'No photos together yet? Send your Valentine a love confession set to music.'],
  ]],
  ['melody-secret', [
    ['valentine-edition', 'Ready to ask “Will you be my Valentine?” Tell your story with five photos.'],
    ['constellation-love', 'Let them discover your love story through photos hidden in the stars.'],
  ]],
]);

function matchesGift(item: BackendProduct, slug: string) {
  const template = slug === 'constellation-love' ? 'night-sky-love' : slug;
  return item.published && item.slug === slug && item.template_version === 2 && item.template_key === template;
}

export function relatedGifts(product: BackendProduct, products: BackendProduct[]) {
  const choices = suggestions.get(product.slug);
  if (!choices || !matchesGift(product, product.slug)) return [];
  return choices.flatMap(([slug, reason]) => {
    const gift = products.find(item => matchesGift(item, slug));
    return gift && gift.id !== product.id ? [{ gift, reason }] : [];
  });
}
