export const catSound = 'asset/cat.mp3';
export const catQuips = [
  'Catch me if you can!',
  'Too slow! Try again~',
  'Ooh, almost got my tail!',
  'Getting warmer...',
  'You are persistent!',
  'Halfway there, keep going!',
  'Whoa, getting faster!',
  'My paws are tired...',
  'Okay, almost unlocked!',
  'One final pounce!',
];

const headings = ['Promise I', 'Promise II', 'Promise III', 'Promise IV', 'Promise V'];
const card = (text, image, index) => ({
  heading: headings[index],
  label: `Promise #${index + 1}`,
  text,
  image,
});

export const demoGift = {
  recipient: 'My Love',
  promises: [
    'I promise to always listen with patience, even on the busiest and loudest days.',
    'I promise to celebrate your smallest wins just as loudly as your biggest milestones.',
    'I promise to always make time for late-night talks, spontaneous laughs, and comfort food.',
    'I promise to stand in your corner and remind you how capable you are whenever self-doubt creeps in.',
    'I promise to keep choosing you, every single day, no matter what comes our way.',
  ].map((text, index) => card(text, `asset/mene${index + 1}.jpg`, index)),
};

function giftText(value, max) {
  if (typeof value !== 'string' || !value.trim() || [...value].length > max) {
    throw new Error('Invalid gift text');
  }
  return value;
}

export function adaptPromisesGift(payload, mediaUrl) {
  if (!Array.isArray(payload?.promises) || payload.promises.length !== headings.length ||
      !Array.isArray(payload.photos) || payload.photos.length !== headings.length ||
      new Set(payload.photos.map(photo => photo?.id)).size !== headings.length) {
    throw new Error('Invalid promise cards');
  }

  return {
    recipient: giftText(payload.recipient, 120),
    promises: payload.promises.map((text, index) =>
      card(giftText(text, 1000), mediaUrl(payload.photos[index]), index)),
  };
}
