// Schema-2 adapter. Fixed words/music belong to the template; only photos vary.
export function adaptWarmGift(payload, mediaUrl) {
  if (!payload || !Array.isArray(payload.photos) || payload.photos.length !== 5 ||
      new Set(payload.photos.map(photo => photo?.id)).size !== 5) throw new Error('Invalid gift');
  const titles = ['First Kiss', 'Funny Memory', '', 'My Favorite', 'Forever'];
  const cards = payload.photos.map((photo, index) => ({
    title: titles[index], body: index === 0 ? 'Forever yours 💗' : '', image: mediaUrl(photo),
  }));
  return {
    audioSrc: 'assets/music.mp3', audioFadeIn: 3.5,
    meterIncrementOnTap: 6, meterAutoDecay: 0,
    cards, maxCardsShown: 5, envelopeAppearDelay: 0.5, cardFlyOutStagger: 0.08,
    finalImageSrc: 'assets/teddy.gif', finalMessage: 'You make my world blurry with love 👀✨ ..',
  };
}
