window.storySample = {
  to: 'Aditi',
  from: 'Arnav',
  age: '23',
  reasons: [
    'You remember little things I only told you once.',
    'You start laughing before you even finish the joke.',
    'You make me feel better just by listening.',
    'You get as excited about my good news as I do.',
    'I can be myself with you.',
  ],
  memories: [
    {
      src: 'assets/photos/memory-0.webp',
      alt: 'A woman smiling and holding a paper plane on a rooftop',
      text: 'That smile is why I picked this photo.',
    },
    {
      src: 'assets/photos/memory-1.webp',
      alt: 'The two of us laughing in front of a Ferris wheel',
      text: 'We both closed our eyes. Still my favourite!',
    },
    {
      src: 'assets/photos/memory-2.webp',
      alt: 'A slice of strawberry cake with two forks',
      text: 'Remember when I said I’d only have one bite?',
    },
    {
      src: 'assets/photos/memory-3.webp',
      alt: 'Both of us on the roof, watching a plane at sunset',
      text: 'I could sit here with you for hours.',
    },
  ],
  letter: [
    'I kept smiling as I picked these photos. I wish I could add our “five-minute” calls to the album too.',
    'I call to tell you one little thing, and an hour later we’re still talking. I love that about us.',
    'When you blew out the candles, I made a wish too. I hope this year brings you the good news you’ve been waiting for.',
    'I’m so glad you’re in my life.',
  ],
  sign: 'Happy birthday!',
  plans: [
    { title: 'Cake for two', detail: 'Your favourite cake and two forks.' },
    { title: 'Movie night', detail: 'You pick the movie. I’ll bring the snacks.' },
    { title: 'Tea and a chat', detail: 'Let’s catch up over tea, in person or on a call.' },
  ],
  goodbye: 'Let’s take a photo for next year’s letter.',
};

// Fictional examples for placeholders and explicit sample actions only.
window.storyFields = ((s) => ({
  recipient: s.to, sender: s.from, age: s.age, notes: [...s.reasons],
  photos: s.memories.map(m => m.src), captions: s.memories.map(m => m.text),
  message: s.letter.join('\n\n'), sign: s.sign,
  plan_titles: s.plans.map(p => p.title), plan_details: s.plans.map(p => p.detail),
  goodbye: s.goodbye,
}))(window.storySample);
