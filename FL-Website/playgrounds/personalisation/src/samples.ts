export type GiftKey =
  | 'hold-me-close'
  | 'promises-i-made'
  | 'warm-of-kiss'
  | 'melody-secret'
  | 'valentine-edition';

export type Gift = {
  key: GiftKey;
  title: string;
  subtitle: string;
  artwork: string;
  price: number;
  photoCount: number;
  hasLetter: boolean;
  hasSender: boolean;
  musicCount: number;
};

export const gifts: Gift[] = [
  {
    key: 'hold-me-close',
    artwork: '/assets/store/gift-3.webp',
    title: 'Hold Me Close',
    subtitle: 'A letter, three memories, and a place just for you two.',
    price: 299,
    photoCount: 3,
    hasLetter: true,
    hasSender: true,
    musicCount: 1,
  },
  {
    key: 'promises-i-made',
    artwork: '/assets/store/gift-5.webp',
    title: 'Promises I Made',
    subtitle: 'Five little promises, held beside your favourite memories.',
    price: 349,
    photoCount: 5,
    hasLetter: false,
    hasSender: false,
    musicCount: 0,
  },
  {
    key: 'warm-of-kiss',
    artwork: '/assets/store/gift-4.webp',
    title: 'Warm of Kiss',
    subtitle: 'Let five photographs say everything.',
    price: 249,
    photoCount: 5,
    hasLetter: false,
    hasSender: false,
    musicCount: 0,
  },
  {
    key: 'melody-secret',
    artwork: '/assets/store/gift-2-ivory-v2.webp',
    title: 'Melody Secret',
    subtitle: 'Your words, with a song that takes you back.',
    price: 399,
    photoCount: 0,
    hasLetter: true,
    hasSender: false,
    musicCount: 2,
  },
  {
    key: 'valentine-edition',
    artwork: '/assets/store/gift-1.webp',
    title: 'Valentine Edition',
    subtitle: 'Your story, from the first hello to what comes next.',
    price: 499,
    photoCount: 5,
    hasLetter: true,
    hasSender: true,
    musicCount: 0,
  },
];

export type Draft = {
  giftKey: GiftKey;
  kind: 'paid' | 'free';
  recipient: string;
  sender: string;
  message: string;
  promises: string[];
  dates: { meeting: string; date: string; proposal: string };
  promise: string;
  bucketList: string;
  finalMessage: string;
  instagram: string;
  pin: string;
  photos: string[];
  musicNames: string[];
  delivery: {
    emailEnabled: boolean;
    whatsappEnabled: boolean;
    email: string;
    whatsapp: string;
  };
};

const sampleLetter = `Aarav,

I used to think the moments worth keeping had to be big. Then you came along, and I started collecting the small ones: the last sip of chai you save for me, our long walks with no destination, and the way an ordinary Tuesday feels lighter when you're there.

These are a few of my favourite memories with you. Thank you for making room for all of me, even on the messy days. Wherever life takes us next, I hope we keep finding our way back to this: choosing each other, laughing often, and making a little more time.

With all my love,
Ananya`;

export function createDraft(
  giftKey: GiftKey = 'hold-me-close',
  kind: 'paid' | 'free' = 'paid',
  filled = false,
): Draft {
  const gift = gifts.find((item) => item.key === giftKey)!;

  return {
    giftKey,
    kind,
    recipient: filled && giftKey !== 'warm-of-kiss' ? 'Aarav' : '',
    sender: filled && gift.hasSender ? 'Ananya' : '',
    message: filled && gift.hasLetter ? sampleLetter : '',
    promises: filled && giftKey === 'promises-i-made'
      ? [
        'To listen, even when the words are hard to find.',
        'To keep making time for our little adventures.',
        'To be on your team, on every kind of day.',
        'To never stop asking how your day really was.',
        'To choose you, in the small ways, every day.',
      ]
      : Array.from({ length: 5 }, () => ''),
    dates: filled && giftKey === 'valentine-edition'
      ? { meeting: '2023-07-16', date: '2023-08-05', proposal: '2024-02-14' }
      : { meeting: '', date: '', proposal: '' },
    promise: filled && giftKey === 'valentine-edition'
      ? 'I promise to keep choosing us, especially on the ordinary days.'
      : '',
    bucketList: filled && giftKey === 'valentine-edition'
      ? 'Watch the sunrise in the mountains. Learn to make our favourite pasta. Take a train somewhere new.'
      : '',
    finalMessage: filled && giftKey === 'valentine-edition'
      ? 'Here is to all the memories we have not made yet. I love you.'
      : '',
    instagram: '',
    pin: '',
    photos: filled
      ? Array.from({ length: gift.photoCount }, (_, index) => `sample:${index}`)
      : [],
    musicNames: filled && gift.musicCount > 0 ? ['Our Sunday Morning.mp3'] : [],
    delivery: {
      emailEnabled: filled,
      whatsappEnabled: filled,
      email: filled ? 'aarav@example.com' : '',
      whatsapp: filled ? '+91 98765 43210' : '',
    },
  };
}

export function validatePersonalisation(draft: Draft): Record<string, string> {
  const errors: Record<string, string> = {};
  const gift = gifts.find((item) => item.key === draft.giftKey)!;

  if (draft.giftKey !== 'warm-of-kiss' && !draft.recipient.trim()) {
    errors.recipient = 'Add the name of the person this is for.';
  }
  if (gift.hasSender && !draft.sender.trim()) {
    errors.sender = 'Add your name so they know who it is from.';
  }
  if (gift.hasLetter && !draft.message.trim()) {
    errors.message = 'Write a little something from the heart.';
  }
  if (draft.giftKey === 'promises-i-made') {
    for (let index = 0; index < 5; index += 1) {
      if (!draft.promises[index]?.trim()) {
        errors[`promises.${index}`] = `Add promise ${index + 1}.`;
      }
    }
  }
  if (draft.photos.filter((photo) => photo.trim()).length !== gift.photoCount) {
    errors.photos = `Choose ${gift.photoCount} ${gift.photoCount === 1 ? 'photo' : 'photos'} to complete this gift.`;
  }
  if (draft.musicNames.length > gift.musicCount) {
    errors.musicNames = `Choose up to ${gift.musicCount} music files.`;
  }
  if (draft.giftKey === 'valentine-edition') {
    const dateLabels = {
      meeting: 'Add the day you first met.',
      date: 'Add the day of your first date.',
      proposal: 'Add your special proposal date.',
    };
    for (const key of Object.keys(dateLabels) as Array<keyof typeof dateLabels>) {
      if (!draft.dates[key].trim()) errors[`dates.${key}`] = dateLabels[key];
    }
    if (!draft.promise.trim()) errors.promise = 'Add a promise for your next chapter.';
    if (!draft.bucketList.trim()) errors.bucketList = 'Add something you would love to do together.';
  }
  if (draft.pin && !/^\d{6,12}$/.test(draft.pin)) {
    errors.pin = 'Use 6–12 digits for your optional PIN.';
  }

  return errors;
}

export function validateDelivery(draft: Draft): Record<string, string> {
  const errors: Record<string, string> = {};
  const delivery = draft.delivery;

  if (!delivery.emailEnabled && !delivery.whatsappEnabled) {
    errors.delivery = 'Choose at least one way to deliver the gift.';
  }
  if (delivery.emailEnabled && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(delivery.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  if (delivery.whatsappEnabled) {
    const phone = delivery.whatsapp.replace(/[\s()-]/g, '');
    if (!/^\+?[1-9]\d{7,14}$/.test(phone)) {
      errors.whatsapp = 'Enter a valid WhatsApp number with country code.';
    }
  }

  return errors;
}

export function formatPrice(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}
