const cardCopy = [
  { title: 'First Kiss', body: 'Forever yours 💗' },
  { title: 'Funny Memory', body: 'I love laughing with you.' },
  { title: 'Little Things', body: 'You make ordinary days feel special.' },
  { title: 'My Favorite', body: 'I’d relive this moment with you.' },
  { title: 'Forever', body: 'I’d choose you every time.' },
];

function giftWithPhotos(images) {
  return {
    audioSrc: 'assets/music.mp3',
    audioFadeIn: 3.5,
    meterIncrementOnTap: 6,
    meterAutoDecay: 0,
    maxCardsShown: cardCopy.length,
    envelopeAppearDelay: 0.5,
    cardFlyOutStagger: 0.08,
    cards: cardCopy.map((card, index) => ({ ...card, image: images[index] })),
    finalImageSrc: 'assets/teddy.gif',
    finalMessage: 'You make my world blurry with love 👀✨ ..',
  };
}

export const demoGift = giftWithPhotos(cardCopy.map((_, index) => `assets/mene ${index + 1}.jpeg`));

export function adaptWarmGift(payload, mediaUrl) {
  const photos = payload?.photos;
  if (!Array.isArray(photos) || photos.length !== cardCopy.length ||
      new Set(photos.map(photo => photo?.id)).size !== cardCopy.length) {
    throw new Error('Choose five distinct photos.');
  }
  return giftWithPhotos(photos.map(photo => mediaUrl(photo)));
}
