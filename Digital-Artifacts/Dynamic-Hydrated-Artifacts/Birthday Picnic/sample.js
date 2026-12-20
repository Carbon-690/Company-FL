window.storySample = {
  to: "Aditi",
  from: "Arnav",
  age: "20", // Each digit gets its own candle. Leave empty for four striped candles.
  memories: [
    {
      src: "assets/memory-0.webp",
      alt: "Two people laughing under a red umbrella in the rain",
      note: "You make me laugh even on a bad day."
    },
    {
      src: "assets/memory-1.webp",
      alt: "Both reaching for the same chip at a café",
      note: "I’d share my last fry with you. And you know how much I love fries."
    },
    {
      src: "assets/memory-2.webp",
      alt: "Sharing wired earbuds on the bus at sunset",
      note: "I love how one song can make me think of you."
    },
    {
      src: "assets/memory-3.webp",
      alt: "Pulling silly faces for a selfie under fairy lights",
      note: "I can be my silly self with you."
    }
  ],
  greeting: "",
  letter: "Happy birthday!\n\nYou’re the first person I want to tell when something good happens. Sometimes I call you for no reason at all. I just like hearing your voice.\n\nI hope you get more time for the things you love this year. I’ll be cheering you on.\n\nI’m so happy you’re in my life. I love you.",
  sign: "With love,",
  ps: "Let’s take one more photo. You pick the pose!",
  caption: "I love us like this.",
  ticketTitle: "A sunset picnic",
  ticketNote: "I’ll bring your favourite snacks. You pick the music. Let’s watch the sunset together.",
  ticketArt: "flowers",
  voice: ""
};

// Fictional examples for placeholders and explicit sample actions only.
window.storyFields = ((s) => ({
  recipient: s.to, sender: s.from, age: s.age,
  photos: s.memories.map(m => m.src), captions: s.memories.map(m => m.note),
  message: s.letter, sign: s.sign, ps: s.ps, caption: s.caption,
  ticket_title: s.ticketTitle, ticket_note: s.ticketNote, voice: [],
}))(window.storySample);
