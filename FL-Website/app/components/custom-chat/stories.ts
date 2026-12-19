import type { ComponentProps } from 'react';
import type { Sketch } from '../CustomSketchbook';

export type Art = ComponentProps<typeof Sketch>['art'];
export type Language = 0 | 1;
export type Text = [english: string, hinglish: string];

export const artwork: Record<Art, string> = {
  sisters: 'Two sisters reading by torchlight under a blanket',
  couple: 'A couple sharing a window seat on a train',
  friends: 'Two friends hugging and laughing',
  house: 'A yellow house with a green door and a flowering vine',
  suitcase: 'A travel case with two train tickets tucked inside',
  jar: 'A jar of folded notes tied with a ribbon',
  designer: 'A designer sketching the gift',
  book: 'An open storybook and a little torch',
  hills: 'A train crossing the hills at sunrise',
  socks: 'Two mismatched socks',
  bike: 'A bicycle with flowers and bread in the basket',
  stationery: 'Coloured pencils and tape',
};

type Story = {
  occasion: string;
  name: string;
  handle: string;
  ticket: string;
  title: Text;
  to: Text;
  memory: Art;
  object: 'house' | 'suitcase' | 'jar';
  action: Text;
  notes: { art: Art; text: Text }[];
  // The short quotes on the paper and the exchanges inside the phone.
  caption: Text;
  request: Text;
  question: Text;
  detail: Text;
  idea: Text;
  yes: Text;
  scope: Text;
  price: string;
  send: Text;
  photo: Text;
  draft: Text;
  edit: Text;
  revision: Text;
  response: Text;
};

const birthday: Story = {
  occasion: 'Birthday', name: 'Rudr', handle: 'rudrp', ticket: 'FL-custom334',
  title: ['A house full of memories', 'Yaadon wala ghar'],
  to: ['For Didi', 'Didi ke liye'],
  memory: 'sisters', object: 'house', action: ['Open the door', 'Darwaza kholo'],
  caption: [
    'Can we take Didi back to our old room, just for her birthday?',
    'Birthday pe Didi ko phir se humare purane kamre mein le chalein?',
  ],
  request: [
    'My sister. It’s her first birthday away from home. She misses our old room.',
    'Didi ke liye. Pehli baar birthday pe ghar se door hain. Unhe humara kamra yaad aata hai.',
  ],
  question: ['What made that room yours?', 'Us kamre ki sabse khaas yaad kya hai?'],
  detail: [
    'We’d hide under a blanket and read by torchlight long after lights out 🤭',
    'Lights off hone ke baad bhi hum chadar mein chhup ke torch se kahaniyaan padhte the 🤭',
  ],
  idea: [
    'What if she taps the front door of your old home and finds that book, with a birthday note inside?',
    'Agar Didi aapke purane ghar ke darwaze pe tap karein aur unhe wahi kitaab mile, andar aapka birthday note?',
  ],
  yes: ['She’ll know that book straight away! Could it be ready by Friday?', 'Woh toh dekhte hi pehchaan lengi! Friday tak ho jaayega?'],
  scope: ['An illustrated house with a door that opens to a storybook and your note.', 'Ghar ki drawing, darwaze ke peeche kahani ki kitaab aur aapka note.'],
  price: '₹899',
  send: ['Could you send a picture of the house and one of you two? What should the book say?', 'Ghar ki aur aap dono ki ek-ek photo bhej denge? Kitaab mein kya likhein?'],
  photo: ['Found them! And the note starts with “One more page…”', 'Mil gayi dono! Aur note aise shuru ho, “Bas ek aur page…”'],
  draft: ['Happy birthday, Di!', 'Happy birthday, Di!'],
  edit: ['I love the little torch! Can we change “Di” to “Didi”? That’s what I called her back then.', 'Torch bhi bana di! Bas “Di” ki jagah “Didi” kar dein? Bachpan se unka yahi naam hai.'],
  revision: ['Happy birthday, Didi!', 'Happy birthday, Didi!'],
  response: ['I sent her the link. She just called to read me a bedtime story 🥹', 'Link bheja. Abhi Didi ka call aaya… mujhe kahani sunane ke liye 🥹'],
  notes: [{
    art: 'book',
    text: [
      '“One more page,” you’d say. And then you’d read me the whole book. Happy birthday, Didi!',
      '“Bas ek aur page,” bol ke aap poori kitaab padh deti thi. Happy birthday, Didi!',
    ],
  }],
};

const anniversary: Story = {
  occasion: 'Anniversary', name: 'Anya', handle: 'anya.k', ticket: 'FL-custom417',
  title: ['Our first trip, unpacked', 'Humara pehla safar'],
  to: ['For Kabir', 'Kabir ke liye'],
  memory: 'couple', object: 'suitcase', action: ['Open the suitcase', 'Suitcase kholo'],
  caption: [
    'I still have both tickets. Can we take that train again for our anniversary?',
    'Dono tickets aaj bhi hain. Anniversary pe phir se woh train pakdein?',
  ],
  request: [
    'It’s our anniversary! I found the tickets from our first train trip together.',
    'Humari anniversary hai! Kal humari pehli train trip ke tickets mile.',
  ],
  question: ['Oh, where did you go? What do you remember most?', 'Kahaan gaye the aap dono? Sabse zyada kya yaad hai?'],
  detail: [
    'The hills! Kabir held my hand and tried to wake me up for sunrise. I was already awake 🙈',
    'Pahaadon mein! Kabir haath pakad ke sunrise ke liye utha raha tha. Main jaag rahi thi waise 🙈',
  ],
  idea: [
    'Let’s tuck the tickets into a suitcase. When he opens it, he’ll see that sunrise and your little confession.',
    'Dono tickets ek suitcase mein rakhte hain. Kabir kholenge toh wahi sunrise dikhega, aur aapka chhota sa secret bhi.',
  ],
  yes: ['He still thinks I slept through it 😂 Can we do Friday?', 'Usse abhi tak lagta hai main so rahi thi 😂 Friday tak kar sakte hain?'],
  scope: ['A suitcase that opens to your train at sunrise and a handwritten note.', 'Suitcase kholte hi sunrise, aapki train aur ek handwritten note.'],
  price: '₹749',
  send: ['Can you find a photo of you two and one of the view? Send the message you’d like inside too.', 'Aap dono ki aur uss view ki photo milegi? Saath mein apna message bhi bhej dijiye.'],
  photo: ['That’s us in the window seat. I want to tell him why I kept my eyes closed.', 'Yeh hum dono window seat pe. Note mein batana hai ki maine aankhein kyun band rakhi thi.'],
  draft: ['To my favourite traveller', 'Mere favourite traveller ke liye'],
  edit: ['The view is spot on 🥹 Could the dedication just say “For Kabir”?', 'View toh bilkul waisa hi hai 🥹 Upar bas “Kabir ke liye” likh dein?'],
  revision: ['For Kabir', 'Kabir ke liye'],
  response: ['Sent it! He just texted, “Window seat again next month?” 🚂', 'Bhej diya! Uska reply aaya, “Agle mahine phir se window seat?” 🚂'],
  notes: [{
    art: 'hills',
    text: [
      'I saw the whole sunrise, Kabir. I only pretended to sleep so you’d keep holding my hand. Happy anniversary!',
      'Maine poora sunrise dekha tha, Kabir. Bas sone ka natak kar rahi thi taaki tum mera haath na chhodo. Happy anniversary!',
    ],
  }],
};

const friendship: Story = {
  occasion: 'Just because', name: 'Ira', handle: 'ira.p', ticket: 'FL-custom526',
  title: ['A jar of little pick-me-ups', 'Thodi si khushi, ek jar mein'],
  to: ['For Meera', 'Meera ke liye'],
  memory: 'friends', object: 'jar', action: ['Pick a note', 'Ek chit uthao'],
  caption: [
    'My best friend’s had a hard week. Could we tuck a few good days in a jar?',
    'Best friend ka week tough tha. Ek jar mein kuch achhe din bhar dein?',
  ],
  request: [
    'My best friend Meera. No big occasion, she’s just had a really rough week.',
    'Best friend Meera ke liye. Koi occasion nahi hai, bas uska week kaafi tough tha.',
  ],
  question: ['What always gets a laugh out of her?', 'Aisi kya baat hai jispe unki hansi pakki hai?'],
  detail: [
    'We wore mismatched socks to school on purpose 😂 And she’s been asking for a Sunday bike ride.',
    'School mein jaan ke alag-alag socks pehente the 😂 Aur kab se bol rahi hai Sunday ko cycling pe chalein.',
  ],
  idea: [
    'How about a little jar? One note for the socks, one for a Sunday invitation. She can pick them whenever she likes.',
    'Ek chhota sa jar banayein? Ek chit pe socks wali yaad, doosri pe Sunday ka plan. Jab mann kare ek chit utha lein.',
  ],
  yes: ['That’s so us! Can I send it to her on Friday?', 'Bilkul humare jaisa! Friday ko bhej paungi?'],
  scope: ['A jar with two notes she can pick and open, each with its own drawing.', 'Ek jar mein do chits. Har chit mein ek drawing aur aapka message.'],
  price: '₹599',
  send: ['Send me a photo together, the socks if you have them and what you’d like the notes to say.', 'Aap dono ki photo, socks ki photo agar ho, aur dono chits ke messages bhej dijiye.'],
  photo: ['Here we are! One note about our favourite pair, the other inviting her out for breakfast.', 'Yeh rahi photos! Ek chit pe favourite pair wala joke, doosri pe breakfast ka invite.'],
  draft: ['Still my favourite pair.', 'Aaj bhi meri favourite jodi.'],
  edit: ['Can you add “even on the odd days” after “pair”? She’ll get the joke 😄', '“Har ulte-seedhe din pe bhi” add kar dein? Woh samajh jaayegi 😄'],
  revision: ['Still my favourite pair, even on the odd days.', 'Aaj bhi meri favourite jodi. Har ulte-seedhe din pe bhi.'],
  response: ['I sent her the jar. She’s picked the longest route for Sunday already 💛', 'Jar bhej diya. Sunday ke liye sabse lamba route bhi chun liya madam ne 💛'],
  notes: [{
    art: 'socks',
    text: [
      'Remember our mismatched socks at school? Still my favourite pair, even on the odd days.',
      'School ke woh alag-alag socks yaad hain? Aaj bhi meri favourite jodi. Har ulte-seedhe din pe bhi.',
    ],
  }, {
    art: 'bike',
    text: [
      'Sunday ride? I’ll bring breakfast. You pick the long way home, like you always do.',
      'Sunday ko cycling? Nashta main laaungi. Ghar lautne ka lamba raasta tu chun lena, hamesha ki tarah.',
    ],
  }],
};

export const stories: Story[] = [birthday, anniversary, friendship];
export const stages = ['Free request', 'The idea', 'The quote', 'Payment', 'In the making', 'The review', 'Gift sent'];
export type Message = {
  stage: number;
  from: 'me' | 'studio';
  time: string;
  body: string;
  date?: string;
  attachment?: 'memory' | 'idea' | 'quote' | 'receipt' | 'photos' | 'draft' | 'revision' | 'gift';
};

export function conversation(story: Story, lang: Language): Message[] {
  const say = (en: string, hi: string) => lang ? hi : en;
  const { name, handle, ticket, price } = story;
  const messages: Message[] = [];
  const add = (stage: number, from: Message['from'], time: string, body: string, attachment?: Message['attachment'], date?: string) =>
    messages.push({ stage, from, time, body, attachment, date });

  add(0, 'me', '9:41', [
    say('Hi Forever Link! 👋', 'Hello Forever Link! 👋'),
    say('I’d like to discuss a custom gift.', 'Mujhe ek custom gift banwana hai.'),
    `Ticket no: ${ticket}`,
    `Username: @${handle}`,
  ].join('\n'), undefined, 'Monday');
  add(0, 'studio', '9:42', say(`Hi ${name}! 😊 Who’s the gift for? Tell me a little about them.`, `Hi ${name}! 😊 Gift kiske liye hai? Thoda unke baare mein bataiye.`));
  add(0, 'me', '9:43', story.request[lang], 'memory');

  add(1, 'studio', '9:44', story.question[lang]);
  add(1, 'me', '9:45', story.detail[lang]);
  add(1, 'studio', '9:47', story.idea[lang], 'idea');
  add(1, 'me', '9:48', story.yes[lang]);

  add(2, 'studio', '9:50', say('Yes! Here’s what I have in mind.', 'Haan, bilkul! Yeh raha plan.'), 'quote');
  add(2, 'me', '9:51', say(`Friday, one revision and ${price} in total. Sounds good to me!`, `Friday tak, ek revision aur total ${price}. Pakka!`));

  add(3, 'studio', '9:52', say('Great! You can pay in full on Forever Link now. We’ll start once we verify it.', 'Perfect! Ab Forever Link pe full payment kar sakte hain. Verify hote hi kaam shuru karenge.'));
  add(3, 'me', '9:56', say('Just paid on the website 👍', 'Website pe payment kar di 👍'));
  add(3, 'studio', '9:57', say('All set. Let’s make this yours!', 'Ho gaya! Ab ismein aapki yaadein jodte hain.'), 'receipt');

  add(4, 'studio', '9:58', story.send[lang]);
  add(4, 'me', '10:12', story.photo[lang], 'photos');
  add(4, 'studio', '10:14', say('Got everything! I’m starting the sketches now. I’ll send you a preview here.', 'Sab mil gaya! Main ab sketches bana rahi hoon. Preview yahin bhejungi.'));

  add(5, 'studio', '4:20', say('Here’s the first draft! How does it feel?', 'Yeh raha pehla draft! Kaisa laga?'), 'draft', 'Wednesday');
  add(5, 'me', '4:24', story.edit[lang]);
  add(5, 'studio', '4:46', say('Done! Ready to make this one final?', 'Kar diya! Ise final kar dein?'), 'revision');
  add(5, 'me', '4:48', say('It’s perfect. I approve this version! ❤️', 'Ab ekdum perfect hai. Meri taraf se final! ❤️'));

  add(6, 'studio', '8:10', say('Your gift is ready! You can share the link or QR code from your Forever Link dashboard.', 'Gift ready hai! Forever Link dashboard se link ya QR code share kar sakte hain.'), 'gift', 'Friday');
  add(6, 'me', '8:36', story.response[lang]);
  return messages;
}
