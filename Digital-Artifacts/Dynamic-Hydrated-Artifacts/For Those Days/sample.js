// Fictional sample. Names are placed separately so the words can travel to another person.
window.storySample = {
  to: 'Aditi',
  from: 'Arnav',
  opening: 'I wrote these for the times I can’t be there with you. Open the one you need today.',
  sign: 'With love,',
  letters: [
    {
      art: 'window',
      when: 'you miss me',
      date: '',
      body: 'Sometimes I see something funny and turn to tell you. Then I remember you’re not next to me.\n\nI miss your laugh. I miss how we say goodbye on the phone and then talk for another twenty minutes.\n\nI wish we could sit by that window right now. I’d ask you, “How was your day?”',
      ps: 'I want the long answer. Even the parts you think are boring.'
    },
    {
      art: 'sea',
      when: 'we’ve had a fight',
      date: '',
      body: 'I’m sorry I didn’t listen. I was so busy trying to explain my side that I forgot to ask how you felt.\n\nTake your time. When you’re ready, tell me what hurt you. I’ll let you finish before I say anything.\n\nEven when we disagree, I love you just as much.',
      ps: 'If it’s easier to write it down, you can send me a message.'
    },
    {
      art: 'pond',
      when: 'you can’t sleep',
      date: '',
      body: 'See those two little fish? Let’s pretend that’s us.\n\nWe’ve found a quiet spot under the biggest leaf. You’re telling me what’s on your mind, and I’m right beside you, listening.\n\nIf you fall asleep halfway through a sentence, you can tell me the rest in the morning.',
      ps: 'You get to pick which fish you are. Good night.'
    },
    {
      art: 'fuji',
      when: 'you doubt yourself',
      date: '',
      body: 'If I called you and said, “I don’t think I can do this,” what would you say to me?\n\nI know you’d be kind. I hope you can be that kind to yourself today.\n\nI’ve seen you try again after a bad day. That’s one of the things I admire most about you.',
      ps: 'Want some company while you get started? Call me.'
    },
    {
      art: 'lotus',
      when: 'it’s your birthday',
      date: '',
      body: 'Happy birthday! I’m so glad you’re in my life.\n\nI hope someone takes a picture of you laughing today. That’s my favourite smile of yours.\n\nThis year, I hope you get more time for the things you love. And I hope that one thing you’ve been quietly wishing for finally happens.',
      ps: 'I was going to sing for you. You’re lucky this is a letter.'
    }
  ],
  closing: 'So, how was your day?\n\nI’ve got two cups of tea and time for the long answer. Tell me what made you smile, what went wrong, or even what you had for lunch.\n\nI love hearing the little things about your day. They make me feel close to you.'
};

// Public examples are shown in the demo and used by the editor only on request.
window.storyFields = ((s) => ({
  recipient: s.to, sender: s.from, intro: s.opening, sign: s.sign,
  occasions: s.letters.map(l => l.when), letters: s.letters.map(l => l.body),
  postscripts: s.letters.map(l => l.ps), dates: s.letters.map(l => l.date),
  message: s.closing,
}))(window.storySample);
