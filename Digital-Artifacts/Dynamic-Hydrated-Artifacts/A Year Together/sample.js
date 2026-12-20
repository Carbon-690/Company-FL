window.storySample = {
  "to": "Aditi",
  "from": "Arnav",
  "year": 2026,
  "days": 104,
  "intro": "I was looking through our photos and caught myself smiling. I wanted you to smile too, so I made you this.",
  "dayNote": "On the other {rest} days, I’d still catch myself thinking, “I can’t wait to tell you about this.”",
  "stats": [
    ["168", "hours on the phone", "Some of my favourite calls started with “I only have a minute.”", "phone"],
    ["412", "times we said “I love you”", "I think “Text me when you get home” counts too.", "heart"],
    ["24", "dates together", "I’m counting the days we just went for a walk and talked about everything.", "date"],
    ["386", "photos of us", "I saved the blurry ones too. You can tell how much we were laughing.", "camera"],
    ["8,642", "messages sent", "I still smile every time you send me something and say, “This reminded me of you.”", "chat"],
    ["112", "hugs shared", "I love it when we start to let go, then hug a little tighter.", "hug"]
  ],
  "memories": [
    ["That laugh of yours", "March", "We tried to keep a straight face for one photo. You lasted two seconds. I lasted one."],
    ["A little wish", "June", "I don’t know what you wished for that day. I wished for more days like this with you."],
    ["A change of plans", "July", "Nothing went as planned. Then you started laughing, and suddenly I didn’t mind."],
    ["That look we share", "September", "You caught my eye in the middle of a conversation. I knew exactly what you were thinking. We both had to hide a smile."],
    ["All dressed up", "October", "I told you how good you looked. I wish I’d told you how happy I was to be there with you."]
  ],
  "photos": ["assets/1.webp","assets/2.webp","assets/3.webp","assets/4.webp","assets/5.webp","assets/6.webp"],
  "track": "Our song",
  "artist": "I think of you every time I hear this.",
  "audio": "",
  "plays": 48,
  "promises": [
    "I’ll make time for us, even on busy days.",
    "I’ll listen before I try to fix things.",
    "I’ll tell you when I’m proud of you.",
    "Next time, I’ll ask for five more minutes."
  ],
  "letter": "You know how you ask for five more minutes when it’s time to go?\n\nSometimes I’m already hoping you’ll ask. We could spend the whole day together and I’d still want those five minutes.\n\nI love that I can tell you the smallest thing about my day and you’ll ask what happened next. I love that we can sit side by side, say nothing at all and feel just as close.\n\nI love you. And yes, we can stay a little longer.",
  "closing": "Always yours,",
  "postscript": "Five more minutes.",
  "reply": "Can we make it ten? I love you too.",
  "theme": 0
};

// Form examples follow the same field names and order as a private gift.
{
  const sample = window.storySample;
  window.storyFields = {
    recipient: sample.to,
    sender: sample.from,
    year: String(sample.year),
    days: String(sample.days),
    intro: sample.intro,
    day_note: sample.dayNote,
    stat_values: sample.stats.map(item => item[0]),
    stat_labels: sample.stats.map(item => item[1]),
    stat_notes: sample.stats.map(item => item[2]),
    photos: sample.photos.slice(),
    titles: sample.memories.map(item => item[0]),
    months: sample.memories.map(item => item[1]),
    captions: sample.memories.map(item => item[2]),
    track: sample.track,
    artist: sample.artist,
    plays: String(sample.plays),
    promises: sample.promises.slice(),
    message: sample.letter,
    closing: sample.closing,
    postscript: sample.postscript,
    music: [],
  };
}
