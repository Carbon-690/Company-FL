// Presentation copy for the local catalogue; this does not define checkout fields.
export type GiftDetail = {
  artwork: string;
  tagline: string;
  introduction: string;
  personal: string;
  steps: [string, string][];
};

export const giftDetails: Record<string, GiftDetail> = {
  xxx2: {
    artwork: 'illustration1.webp',
    tagline: 'Your song. Your words. A moment they won’t see coming.',
    introduction: 'An intimate music experience that turns a favourite song into a heartfelt confession.',
    personal: 'Your words and a song that means something to you. The personalization step will guide you through this gift’s supported details.',
    steps: [
      ['Choose your song', 'Set the mood with a track that means something to you.'],
      ['Add your words', 'Turn the feeling into a message that’s entirely yours.'],
      ['Let the moment unfold', 'Music gives way to a cinematic confession.'],
    ],
  },
  xxx1: {
    artwork: 'illustration2.webp',
    tagline: 'Your favourite memories. A love story only you could tell.',
    introduction: 'An interactive journey through the little moments that became your everything.',
    personal: 'Your memories, photos and a personal letter. Explore the live preview to see the timeline, gallery and little surprises inside.',
    steps: [
      ['Revisit your story', 'Bring together the milestones that make your connection yours.'],
      ['Make room for memories', 'Let your photos and a personal letter do the talking.'],
      ['Leave a little surprise', 'A playful reveal makes the final moment feel even sweeter.'],
    ],
  },
  xxx4: {
    artwork: 'illustration3.webp',
    tagline: 'A little playful. A little personal. All the way from you.',
    introduction: 'An interactive digital kiss, with a playful beginning and a heartfelt surprise waiting inside.',
    personal: 'Your shared photos and a heartfelt final message. The live preview shows the tap-to-unlock journey and photo deck.',
    steps: [
      ['Start with a little play', 'A tap-to-charge kiss meter builds up to the surprise.'],
      ['Open the memories', 'A digital envelope reveals a deck of shared photos.'],
      ['Say it your way', 'Finish the moment with your own heartfelt message.'],
    ],
  },
  xxx3: {
    artwork: 'illustration4.webp',
    tagline: 'For the days you wish a link could feel like a hug.',
    introduction: 'A warm, playful little world filled with your words, your memories and a whole lot of care.',
    personal: 'A personal greeting, your letter and shared photos. Explore the live preview for the animated hug, envelope and photo gallery.',
    steps: [
      ['Send a little warmth', 'An animated bear hug sets the sweetest kind of mood.'],
      ['Put it into words', 'A personal greeting and private letter carry your feeling.'],
      ['Stay in the moment', 'A swipeable photo gallery brings your memories closer.'],
    ],
  },
  xxx5: {
    artwork: 'illustration5.webp',
    tagline: 'Little promises. Inside jokes. A deck full of you.',
    introduction: 'A playful surprise that opens into a personal collection of your sweetest commitments.',
    personal: 'Your promises, photos and inside-joke images. The live preview shows the mini-game, envelope and interactive promise cards.',
    steps: [
      ['Catch a little joy', 'A teasing mini-game makes them smile before the reveal.'],
      ['Make your promises', 'Pair your words with the photos and jokes only you share.'],
      ['Let each one unfold', 'An interactive deck reveals your promises, one card at a time.'],
    ],
  },
};
