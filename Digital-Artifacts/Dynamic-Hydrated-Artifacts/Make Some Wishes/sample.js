const MAX_MEMORIES = 5;
const GIFT_DATA = window.frameElement?.storyData || {
  recipientName: 'Aditi',
  senderName: 'Arnav',
  date: '',
  music: 'assets/evening.mp3',
  memories: [
    { photo: 'assets/concert.webp', caption: 'I love that smile' },
    { photo: 'assets/sunset.webp', caption: 'Just the two of us' },
    { photo: 'assets/kitten.webp', caption: 'Nap time' }
  ],
  letter: `Sometimes the best part of my day is telling you about it.

I love how we can talk about anything and laugh at the silliest things. I don’t say it enough, but I’m so glad you’re in my life.

I hope this year brings you lots of good news. I can’t wait to hear you say “Guess what!” and tell me all about it.

Happy birthday!`,
  closingNote: 'I hope the wish you made comes true.'
};

window.storySample = GIFT_DATA;
