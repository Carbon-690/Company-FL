const GIFT_DATA = window.frameElement?.storyData || {
  recipientName: 'Aarav',
  senderName: 'Riya',
  music: 'assets/birthday-tune-compact.mp3',
  portrait: 'assets/birthday.webp',
  portraitCaption: 'That smile. My favourite.',
  note: 'I was going to send you my favourite photo of us for your birthday. But I kept going, “Wait, this one too!” So now you get a whole book.',
  memories: [
    { photo: 'assets/concert.webp', caption: 'Still singing the wrong lyrics' },
    { photo: 'assets/sunset.webp', caption: 'Bare feet, sandy pockets' },
    { photo: 'assets/pizza.webp', caption: 'More flour on you than the pizza' },
    { photo: 'assets/kitten.webp', caption: '“I’m really not a cat person.”' },
    { photo: 'assets/chai.webp', caption: 'Two cutting chais in the clouds' },
    { photo: 'assets/hills.webp', caption: 'Your sweater was warmer' }
  ],
  reasons: [
    'The little dimple that gives away your poker face.',
    'You always save me the crispy fries.',
    'You call back just to say goodnight.',
    'Every street dog is an old friend of yours.',
    'Your very serious kitchen dance moves.',
    'You make it so easy to be myself.'
  ],
  letter: `You know how we say goodnight and then start a whole new conversation? I think I’ll always want five more minutes with you.

Oh, and I finally picked a favourite. It’s the photo I never took. Just your hand in mine.

Happy birthday, love. I hope you feel as loved today as you make me feel every day.`,
  keepsake: {
    image: 'assets/cafe.webp',
    caption: 'The photo I never took.',
    alt: 'A drawing of our hands meeting under the café table.'
  },
  closingNote: 'Here’s to another year of filling pages together.'
};

window.storySample = GIFT_DATA;
