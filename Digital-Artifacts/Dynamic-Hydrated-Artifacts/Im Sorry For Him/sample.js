// Fictional example. The personal passages never fill a delivered gift.
window.storySample = {
  sender: 'Riya',
  recipient: 'Aarav',
  apology: 'You were telling me about your day and I kept looking at my phone. Then I made a joke when you asked me to put it down. I’m sorry.',
  reflection: 'I keep thinking about what I wish I’d said instead. “Of course. Go on, I’m listening.”\n\nYou shouldn’t have had to ask for my attention. I’m sorry I made you feel like it was too much to ask.\n\nI still want to hear how your day ended, whenever you feel like telling me.',
  promise: 'My phone goes in my bag. I’ll let you finish, and I’ll ask what you need before I jump in. I want you to feel heard when you’re with me.',
  music: 'assets/audio/backgroundmusic-sad.mp3',
  messages: {
    introduction: 'I know I hurt you.\nI wrote you something.',
    writeAnswer: 'I’m listening.',
    laterAnswer: 'Thank you for reading this. I’ll give you space. You don’t owe me an answer.',
    moods: [
      {
        name: 'I’m furious',
        response: 'You have every right to be angry.',
        note: 'I won’t ask you to calm down for my sake. I want to understand what hurt, even if it’s hard for me to hear.'
      },
      {
        name: 'Still hurt',
        response: 'You can take all the time you need.',
        note: 'I know saying sorry doesn’t make the hurt go away. You don’t have to pretend it hurts any less for me.'
      },
      {
        name: 'A bit mixed up',
        response: 'It’s okay if you don’t have the words yet.',
        note: 'There’s room for more than one feeling. You don’t owe me an explanation while you’re still figuring it out.'
      },
      {
        name: 'Getting there',
        response: 'We can take this at your pace.',
        note: 'I’m glad it’s feeling a bit lighter. I still care about the parts that hurt, even the ones that are hard to say.'
      },
      {
        name: 'I’m okay',
        response: 'I’m glad. I still owe you an apology.',
        note: 'I’m relieved you’re feeling okay. I don’t want that to be a reason to skip over the way I treated you.'
      }
    ],
    choices: [
      { illustration:'space', title:'I need some time.', detail:'Please give me a little space.', answer:'I’ll give you space and wait for you to reach out.' },
      { illustration:'talk', title:'Can we talk?', detail:'I’d like to tell you how I feel.', answer:'I’d like that too. Tell me when you’re ready and I’ll call.' },
      { illustration:'mend', title:'Show me you mean it.', detail:'I need things to change.', answer:'That’s fair. I’ll follow through, starting with the next conversation.' },
      { illustration:'hug', title:'We’re okay.', detail:'I’m ready to move forward.', answer:'There’s a very long hug waiting for you. And I’ll keep my promise.' }
    ],
  },
};

{
  // Optional examples are the same words the recipient sees in a blank branch.
  const { recipient, sender, apology, promise, reflection, messages } = window.storySample;
  window.storyFields = {
    recipient, sender, apology, promise, message: reflection,
    responses: messages.moods.map(mood => mood.response),
    notes: messages.moods.map(mood => mood.note),
    answers: [...messages.choices.map(choice => choice.answer), messages.writeAnswer, messages.laterAnswer],
  };
}
