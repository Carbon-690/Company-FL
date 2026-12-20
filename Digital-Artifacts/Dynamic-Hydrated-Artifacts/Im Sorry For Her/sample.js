// Fictional example. The personal passages never fill a delivered gift.
window.storySample = {
  sender: 'Aarav',
  recipient: 'Riya',
  apology: 'I said I’d call you in ten minutes. Then I left you waiting all evening without so much as a text. I’m sorry.',
  reflection: 'I keep thinking about your last message. “Should I stay up?”\n\nYou had an early morning and you were still making time for me. I should’ve told you I couldn’t call as soon as I knew.\n\nI love hearing you try to finish a story when you’re already half asleep. I’m sorry I took that time with you for granted.',
  promise: 'If I say I’ll call at eight, I’ll call at eight. If plans change, I’ll tell you before then so you can get on with your evening.',
  music: 'assets/audio/backgroundmusic-sad.mp3',
  messages: {
    introduction: 'These are for you.\nI wrote you a letter, too.',
    writeAnswer: 'I want to hear it in your words. I’ll listen.',
    laterAnswer: 'Thank you for reading my letter. You don’t have to answer. I love you.',
    moods: [
      {
        name: 'I’m furious',
        response: 'I understand why you’re angry.',
        note: 'You can tell me exactly how angry you are. I’ll listen, even if it’s hard to hear.'
      },
      {
        name: 'Still hurt',
        response: 'I’m sorry it still hurts.',
        note: 'You don’t have to say we’re okay to make me feel better. I care about how this felt for you.'
      },
      {
        name: 'A bit mixed up',
        response: 'You can take your time.',
        note: 'You might miss me and still be upset with me. I understand both.'
      },
      {
        name: 'Getting there',
        response: 'We can take it slowly.',
        note: 'I’m glad it hurts a little less. If there’s still something on your mind, I want to hear it.'
      },
      {
        name: 'I’m okay',
        response: 'I’m glad you’re okay.',
        note: 'I’m relieved to hear that. I still owe you an apology, and I still have something to change.'
      }
    ],
    choices: [
      { illustration:'space', title:'I need some time.', detail:'Please give me a little space.', answer:'Of course. I’ll give you space and let you reach out when you’re ready.' },
      { illustration:'talk', title:'Can we talk?', detail:'I’d like to tell you how I feel.', answer:'Yes. Tell me when you’re ready. I want to hear your side first.' },
      { illustration:'mend', title:'Show me you mean it.', detail:'I need things to change.', answer:'You’re right. I’ll show you by keeping the promise I made you.' },
      { illustration:'hug', title:'We’re okay.', detail:'I’m ready to move forward.', answer:'I wish I could hug you right now. I love you, and I meant every word of that promise.' }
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
