import type { BackendProduct } from '../lib/backend';
import type { PersonalizationTemplate } from '../lib/personalization';
import type { FaqItem } from './faqs';

type GiftFaq = Pick<FaqItem, 'question' | 'answer'>;

// The first answer is visible when the buyer reaches the questions.
const byTemplate: Record<PersonalizationTemplate, readonly [GiftFaq, GiftFaq, GiftFaq]> = {
  'for-those-days': [
    {
      question: 'What can I write in an Open When letter?',
      answer: 'Pick a moment you wish you could be there for. For “Open when you can’t sleep”, try “Remember sharing one pair of earphones on the train? Put our song on. I’ll play it too.”',
    },
    {
      question: 'Can I choose when each of the five letters opens?',
      answer: 'Yes. Leave a letter undated to let them open it straight away, or pick a date before the link expires. The seal lifts at midnight by their device’s clock.',
    },
    {
      question: 'Will I get their postcard automatically?',
      answer: 'No. They can write a postcard back, save it as an image on their device and send it to you themselves.',
    },
  ],
  'make-some-wishes': [
    {
      question: 'How do they cut the virtual birthday cake?',
      answer: 'They tap or swipe across the flames to blow out the candles, then swipe down to cut a slice. Your photos and birthday letter come next, followed by fireworks by the sea.',
    },
    {
      question: 'What can I write in the letter before the fireworks?',
      answer: 'Try a birthday wish that picks up where your last photo leaves off. If it shows your favourite café, you could write “Same table next year? I’ll bring the candles.”',
    },
    {
      question: 'How many photos go in the birthday carousel?',
      answer: 'Choose 3–5 photos. You can add a caption to any of them, so you could name the place in one photo and leave the others to speak for themselves.',
    },
  ],
  'birthday-airmail': [
    {
      question: 'What’s under the birthday scratch card?',
      answer: 'Their age. Enter the age they’re turning, then they can rub the foil off their ticket to reveal it. The same number appears on the candles.',
    },
    {
      question: 'What can I hide in the balloons?',
      answer: 'Write 1–5 little notes for them to find as they pop the balloons. Try a detail you love about them, like “You always save me the corner piece of the cake.”',
    },
    {
      question: 'Who picks the birthday plan?',
      answer: 'You write three plans, each with a title and a short description. They pick one and can save a ticket with their choice on it.',
    },
  ],
  'birthday-picnic': [
    {
      question: 'Can I send a birthday voice note without photos?',
      answer: 'Yes. Write your letter and attach a recording. They can play it while they read. Without photos, the picnic goes straight to the cake.',
    },
    {
      question: 'Where will their age appear?',
      answer: 'Enter the age they’re turning when you personalise the picnic. They’ll see it on the birthday candles and on the photo they can save at the end.',
    },
    {
      question: 'How does their favourite picture become a stamp?',
      answer: 'Add photos to the picnic album. They can pick a favourite and see it as a little stamp on the birthday photo they save at the end.',
    },
  ],
  'birthday-book': [
    {
      question: 'Which photos go on the cover of the birthday book?',
      answer: 'Choose eight different photos. The first two go on the cover, and the other six go inside with a short caption each. The first cover photo also appears when they open the present.',
    },
    {
      question: 'What should I put in the six little envelopes?',
      answer: 'Write one short note for each envelope, up to 120 characters each. Try six things you remember from the past year. Save the longer story for the letter they find behind the heart balloons.',
    },
    {
      question: 'Can I use our song as they turn the pages?',
      answer: 'Yes. Add one song to play in the background or keep the birthday music that comes with the book.',
    },
  ],
  'valentine-edition': [
    {
      question: 'Can I make a “Will you be my Valentine?” page without coding?',
      answer: 'Yes. Fill in your names and dates, choose five photos and write your letter. They’ll open your link, follow your timeline and scratch to reveal a promise before you ask the question.',
    },
    {
      question: 'Which dates do I need for the Valentine timeline?',
      answer: 'You’ll need the day you met, your first date and your proposal day. You can add a short memory to each one. The counter starts from the day you met.',
    },
    {
      question: 'Can I choose what they see when they say yes?',
      answer: 'Yes. Write a message for the celebration screen, like “Meet me at the café where we had our first date?” Leave it blank to keep the original message.',
    },
  ],
  'miles-apart': [
    {
      question: 'Can I make a long-distance gift if we have no photos together?',
      answer: 'Yes. Choose 3–5 illustrations from the gift, or mix them with your own photos. Give each one a caption and a note they’ll find when they turn it over.',
    },
    {
      question: 'Can I hide a surprise in the chat?',
      answer: 'Yes. Attach an image or a PDF for them to open at the end of the chat. It’s a good place for a sketch of your next trip or a handwritten note.',
    },
    {
      question: 'How do we plan our next visit in Miles Apart?',
      answer: 'Add one to five ideas to the “When we meet” checklist. They can pick what they’d like to do together, from a long hug at the station to breakfast at your favourite café.',
    },
  ],
  'our-evening': [
    {
      question: 'Do we need to be online at the same time?',
      answer: 'No. You write the five messages in advance. They can spend the evening with your photos, open your letter and share a virtual hug whenever they’re ready.',
    },
    {
      question: 'How do I hide a note behind a photo?',
      answer: 'Add three photos of your own. Give each one a caption for the front and a private little memory for the back. They turn the photo over to read it.',
    },
    {
      question: 'Can I write my own promises for the end of the evening?',
      answer: 'Yes. You can change the three promises and the closing line. For a small promise you can keep tomorrow, try “I’ll call on my walk home so we can watch the sunset together.”',
    },
  ],
  'missing-you-oclock': [
    {
      question: 'Can I send an “I miss you” gift with just our names?',
      answer: 'Yes. Add both names and the little bear takes it from there, from tea for two to a seat saved at sunset. You don’t need any photos.',
    },
    {
      question: 'Can I change the midnight letter?',
      answer: 'The letter is already written. Your names appear in the dedication and the letter, so you can send it even if you’re struggling to find the words.',
    },
    {
      question: 'Can the bear’s record player play our song?',
      answer: 'Yes. Add one song of your own for the record player and soundtrack, or keep the music that comes with the gift.',
    },
  ],
  'a-year-together': [
    {
      question: 'Do I need a photo for every month of our anniversary year?',
      answer: 'No. Pick five favourite moments and add a month and a note to each photo. You can tuck a sixth photo inside the letter as a surprise.',
    },
    {
      question: 'Can I put our song on the record?',
      answer: 'Yes. You can add a song, give the record a title and write a dedication. If you skip the upload, they’ll hear the original track.',
    },
    {
      question: 'What can I promise for the year ahead?',
      answer: 'Write four promises for them to open, one heart at a time. Try something you can look forward to together, like “One Sunday a month, I’ll take you somewhere we’ve never been.”',
    },
  ],
  'all-our-sundays': [
    {
      question: 'Can I start our photo album with just one picture?',
      answer: 'Yes. The album takes 1–12 photos. Your first picture becomes the cover, and only chapters with photos appear. Captions are optional.',
    },
    {
      question: 'Do I have to remember the date of every photo?',
      answer: 'No. Each chapter has room for a date or place. You can write “Our first flat”, “Monsoon Sundays” or leave it blank.',
    },
    {
      question: 'Which photo goes on the date invitation?',
      answer: 'It starts with the cover photo. If they choose a favourite while flipping through the album, that picture goes on the invitation they can save.',
    },
  ],
  'night-sky-love': [
    {
      question: 'What turns into stars in Constellation Love?',
      answer: 'Your partner explores the night sky to find your story, photos and any special dates you add. Start with their name, a story and 1–8 photos.',
    },
    {
      question: 'Do I need exact dates for our love story?',
      answer: 'No. You can skip dates entirely or add up to 12. They appear in the order you enter them, with the day and month shown together.',
    },
    {
      question: 'How much can I write in the story?',
      answer: 'You have up to 4,000 characters. Try starting with the first photo and a detail the camera missed, like what they said just before you both laughed.',
    },
  ],
  'the-rose-i-kept': [
    {
      question: 'What can I write on the five rose petals?',
      answer: 'Give each petal one reason you love them. Try a small moment, like “You slow down so we can walk side by side.” They can pick the petals in any order and read them again.',
    },
    {
      question: 'Can I add photos to the story of our rose?',
      answer: 'Yes. Choose 1–4 photos and write a memory for each. The first photo peeks out of the opening note, so pick one that takes you back to the beginning.',
    },
    {
      question: 'Can I ask them out with the rose?',
      answer: 'Yes. Give your invitation a title and write the plan underneath. You can also leave a short inscription on the bookmark they make with the rose.',
    },
  ],
  'melody-secret': [
    {
      question: 'Can I use my own songs for the love confession?',
      answer: 'Yes. Add one or two songs in the order you want them to play. If you don’t have a recording handy, choose “Use existing songs” to keep the original music.',
    },
    {
      question: 'When do they see “I love you”?',
      answer: 'They open the music player and read your personal message while the song plays. The “I love you” reveal comes afterwards, so you can save those words for the surprise.',
    },
    {
      question: 'How can they reply to me on Instagram?',
      answer: 'Enter your Instagram username without the @ or a link. This gives them a way to open a chat with you. You can leave it blank if you prefer.',
    },
  ],
  'boyfriend-board-exam': [
    {
      question: 'How do I make a quiz to see how well my boyfriend knows me?',
      answer: 'Start with the five suggested questions, pick the answers he should know and swap in an inside joke. Try “Which snack do I always steal from your plate?”',
    },
    {
      question: 'Do I have to write a whole exam for him?',
      answer: 'No. You can finish with just one question or add up to 20. Each question has 2–6 choices, with one correct answer.',
    },
    {
      question: 'What happens if he gets an answer wrong?',
      answer: 'He gets a dare you can personalise, like “Send me your best impression of my laugh.” A right answer earns a hug. He can save his certificate at the end.',
    },
  ],
  'girlfriend-board-exam': [
    {
      question: 'Can I make my girlfriend a quiz about our inside jokes?',
      answer: 'Yes. Choose from the suggested questions or write your own, like “What did I call you before I knew your name?” Pick the correct answer for each one.',
    },
    {
      question: 'Can I choose her dares and reactions?',
      answer: 'Yes. You can change the message she sees with a hug for a correct answer and the dare she gets for a miss. Try “Sing the first line of our song.”',
    },
    {
      question: 'Does she get a certificate even if she misses a question?',
      answer: 'Yes. Whether you give her one question or 20, the kittens keep score and she gets a certificate to save at the end.',
    },
  ],
  'im-sorry-for-her': [
    {
      question: 'How do I start an apology letter to my girlfriend?',
      answer: 'Name what happened and how it affected her. For example, “I’m sorry I looked at my phone while you were telling me about your day. I made you feel like I wasn’t listening.”',
    },
    {
      question: 'What if she needs time before we talk?',
      answer: 'She can choose “I need some time” or finish reading quietly. You can write what she’ll see then, like “Take the time you need. I’ll wait for you to reach out.”',
    },
    {
      question: 'Will I see what she writes back?',
      answer: 'Only if she chooses to share it. She can edit her reply, open WhatsApp, choose a chat and decide whether to send it.',
    },
  ],
  'im-sorry-for-him': [
    {
      question: 'What should I put in an apology letter to my boyfriend?',
      answer: 'Start with what you’re sorry for, reflect on how it affected him and make one promise you can keep. For example, “I’m sorry I cancelled without telling you. Next time I’ll call as soon as my plans change.”',
    },
    {
      question: 'Can I write a different note for each way he might feel?',
      answer: 'Yes. You can personalise your response to each of five feelings. If he chooses “Still hurt”, you might write “I hear you. I’m ready to listen whenever you want to talk.”',
    },
    {
      question: 'Does he have to send a reply?',
      answer: 'No. He can read your letter and leave quietly. If he wants to talk, he can write a reply and choose to send it through WhatsApp.',
    },
  ],
  'hold-me-close': [
    {
      question: 'Can I add my own message to the virtual hug?',
      answer: 'Yes. Write a line to appear just after the bears hug, like “I wish I could be there to give you this one myself.” Leave it blank to keep the original message.',
    },
    {
      question: 'Is the letter separate from the hug message?',
      answer: 'Yes. The short message appears after the hug. They open the sealed envelope to read your letter, which can be up to 3,000 characters long.',
    },
    {
      question: 'Which photos will they see after the hug?',
      answer: 'Choose three different photos for the stack. They appear in the order you set, so you could start with your first selfie and end with your latest one.',
    },
  ],
  'warm-of-kiss': [
    {
      question: 'Can I send a virtual kiss without writing a message?',
      answer: 'Yes. All you need is five different photos. The captions, music and teddy bear’s kiss are already part of the gift.',
    },
    {
      question: 'Can I choose which photo appears first?',
      answer: 'Yes. Put your favourite in the first slot. Use the arrows to move photos earlier or later before you confirm the gift.',
    },
    {
      question: 'How do they open the envelope?',
      answer: 'They tap or hold the heart until it fills, then break the wax seal. They can swipe through your five photos before the teddy bear blows a kiss.',
    },
  ],
  'promises-i-made': [
    {
      question: 'What are some promises I can put on the cards?',
      answer: 'Mix everyday promises with plans for the future. Try “I’ll save you the last bite of my dessert” or “I’ll plan our next trip, right down to the train snacks.”',
    },
    {
      question: 'Can I match each promise to a photo?',
      answer: 'Yes. Each of the five cards needs its own promise and a different photo. Add the picture beside the promise it belongs to so they stay together.',
    },
    {
      question: 'How do they unlock the promise cards?',
      answer: 'They catch a mischievous cat to unlock the envelope. Then they can flip each card to discover the promise you paired with that photo.',
    },
  ],
};

export function giftFaqs(product: BackendProduct): readonly GiftFaq[] {
  const key = product.template_key;
  const slug = key === 'night-sky-love' ? 'constellation-love' : key;
  if (!product.published || product.template_version !== 2 || product.slug !== slug || !Object.hasOwn(byTemplate, key)) return [];
  return byTemplate[key as PersonalizationTemplate];
}
