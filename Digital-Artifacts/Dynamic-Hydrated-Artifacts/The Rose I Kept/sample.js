// Fictional examples for the demo, placeholders and explicit sample controls.
window.storySample = {
  to: "Deeksha",
  from: "Akshay",
  date: "14 July",
  opening: "I kept our rose.",
  beginning: "Remember that rainy day? You smiled at me, and I forgot what I was going to say.\n\nI pressed our rose between the pages of a book. Today, I took it out for you.",
  memories: [
    { picture:"assets/memory-0.webp", alt:"A couple under a red umbrella sharing a rose outside a bookshop.", title:"Room for two", note:"You kept moving the umbrella towards me. I kept moving it back towards you. We both got wet." },
    { picture:"assets/memory-1.webp", alt:"Two people laughing over tea, with a dab of cream on his nose.", title:"Chai and laughter", note:"I can’t remember the joke. I just remember how we’d look at each other and start laughing all over again." },
    { picture:"assets/memory-2.webp", alt:"Two people looking out over the lake at sundown, a red scarf catching the wind.", title:"Five more minutes", note:"Every time we got up to leave, one of us would say, “Five more minutes.” We stayed until the sun went down." },
    { picture:"assets/memory-3.webp", alt:"Barefoot partners dancing among boxes of books in a new apartment.", title:"Our little dance", note:"I nearly stepped on your toes. You pulled me closer and we kept dancing." }
  ],
  reasons: [
    "You can tell from my voice when I’ve had a bad day.",
    "You save the last bite for me, even when it’s your favourite.",
    "You send me little things that make you laugh because you know I’ll laugh too.",
    "You remember things I only mentioned once.",
    "I can sit quietly with you and still feel close to you."
  ],
  letter: "When something good happens, you’re the first person I want to tell. And on days when nothing much happens, I still want to hear your voice.\n\nI love how we can talk for an hour, say goodnight and then remember one more thing we wanted to tell each other.\n\nThat’s how I felt that day in the rain. I wanted a little more time with you. I still do.\n\nHappy anniversary, my love.",
  closing: "A chai date with me?",
  invitation: "Let’s put our phones away and talk until our tea gets cold. Then let’s stay five more minutes.",
  inscription: "Five more minutes with you."
};

window.storyFields = ((s) => ({
  recipient: s.to, sender: s.from, date: s.date, opening: s.opening,
  beginning: s.beginning, reasons: s.reasons, message: s.letter,
  photos: s.memories.map(m => m.picture), titles: s.memories.map(m => m.title),
  captions: s.memories.map(m => m.note), closing: s.closing,
  invitation: s.invitation, inscription: s.inscription,
}))(window.storySample);
