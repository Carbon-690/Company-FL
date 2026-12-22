export const topics = [
  { id: 'all', label: 'All topics' },
  { id: 'orders', label: 'Orders & delivery', short: 'Orders' },
  { id: 'payments', label: 'Payments & refunds', short: 'Payments' },
  { id: 'custom', label: 'Custom gifts' },
  { id: 'account', label: 'Account & sign-in', short: 'Account' },
  { id: 'technical', label: 'Technical issues', short: 'Technical' },
] as const;

export type Topic = typeof topics[number]['id'];

type Question = {
  id: string;
  topic: Exclude<Topic, 'all'>;
  question: string;
  answer: string;
  keywords?: string;
  next?: 'orders' | 'contact' | 'issue' | 'custom' | 'refund' | 'account';
  featured?: boolean;
};

export const questions: Question[] = [
  {
    id: 'tracking', topic: 'orders', featured: true,
    question: 'How can I track my order?',
    answer: 'Open My orders to check the status of a gift linked to your account. If you checked out as a guest, reopen the confirmation in the same browser to check delivery. Choose “Save & manage my gift” and sign in to add it to My orders.',
    keywords: 'tracking where is my order find progress', next: 'orders',
  },
  {
    id: 'missing', topic: 'orders', featured: true,
    question: 'I paid but haven’t received my gift. What do I do?',
    answer: 'Your receipt and gift link arrive separately. Check the email or WhatsApp number you chose at checkout. For email, check spam too. If the gift is missing, contact us with your order reference.',
    keywords: 'payment no gift delayed delivered delivery money deducted missing link arrived late where', next: 'contact',
  },
  {
    id: 'delivery', topic: 'orders', featured: true,
    question: 'When will my gift be ready?',
    answer: 'Standard paid gifts are usually ready within 15 minutes of payment confirmation. For a custom gift, your designer agrees on a date with you before you pay.',
    keywords: 'how long does it take time', next: 'orders',
  },
  {
    id: 'editing', topic: 'custom', featured: true,
    question: 'Can I edit a gift after ordering?',
    answer: 'For a store gift, your words and photos are locked when you confirm your personalisation. If you spot a mistake, contact us with your order reference. For a custom gift, discuss revisions with your designer before final approval.',
    keywords: 'change details name typo wrong photo custom gift page corrections', next: 'contact',
  },
  {
    id: 'page-error', topic: 'technical', featured: true,
    question: 'My gift link won’t open. What can I try?',
    answer: 'Copy the full link into an up-to-date browser and check your connection. If the gift asks for a PIN, get it from the sender. If you still see an error, tell us your device, browser and what happened. Keep the PIN private.',
    keywords: 'broken link not working loading page cannot access blank', next: 'issue',
  },
  {
    id: 'refund', topic: 'payments', featured: true,
    question: 'How do I request a refund?',
    answer: 'Contact us with your order or custom request reference, the payment date and amount, and what happened. Our refund policy explains which orders qualify. Digital gifts don’t need to be returned.',
    keywords: 'return cancellation cancel charged twice duplicate payment', next: 'refund',
  },
  {
    id: 'sharing', topic: 'orders',
    question: 'How do I share my gift?',
    answer: 'Share your gift link when you’re ready. For a paid gift, you can also send the QR code. If you set a PIN, share it privately. They can open the gift without creating an account.',
  },
  {
    id: 'payment', topic: 'payments',
    question: 'What payment methods do you accept?',
    answer: 'Checkout shows the payment options available for your order before you pay. For a custom gift, you’ll agree on a price with your designer and pay through Forever Link.',
    keywords: 'pay card upi billing',
  },
  {
    id: 'pending', topic: 'payments',
    question: 'My payment is pending. Should I pay again?',
    answer: 'Check the payment status on your original order before trying again. If your bank shows a charge and the status is still unclear, contact us with your order reference.',
    keywords: 'payment failed charged deducted money checkout', next: 'contact',
  },
  {
    id: 'custom-start', topic: 'custom',
    question: 'How do I request a custom gift?',
    answer: 'Open Custom Orders, sign in and accept the terms to get a free request ticket. Use it to discuss your idea, budget and date with a designer on WhatsApp.',
    keywords: 'personalised personalized consultation', next: 'custom',
  },
  {
    id: 'login', topic: 'account',
    question: 'I can’t sign in. What should I do?',
    answer: 'Use Google or request a one-time code by email. Check your spam folder and use the newest code. If it has expired, request another. Never share sign-in codes, even with support.',
    keywords: 'login log in cannot password trouble otp not received', next: 'contact',
  },
  {
    id: 'guest', topic: 'account',
    question: 'Do I need an account to order a gift?',
    answer: 'You can buy a standard paid gift as a guest. Sign in for a free gift or a custom request so you can return to it in your account.',
    next: 'account',
  },
  {
    id: 'report', topic: 'technical',
    question: 'How do I report a technical issue?',
    answer: 'Sign in and tell us what went wrong, which device and browser you used and what you expected. You can review your message before sending it. Keep the reference you receive for follow-up.',
    keywords: 'bug error website problem submit issue', next: 'issue',
  },
  {
    id: 'contact', topic: 'technical',
    question: 'How do I contact support?',
    answer: 'Choose “Write to us” to send a request after signing in. You’ll get a reference to keep. If you can’t sign in, use the other contact option below.',
    keywords: 'help chat talk human customer service care email whatsapp', next: 'contact',
  },
];

function normalise(value: string) {
  return value.toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\b(hasnt|havent|isnt|didnt|doesnt|wont|never)\b/g, 'not').trim();
}

export function searchHelp(query: string) {
  const words = normalise(query).split(' ').filter(word => word && !/^(a|an|the|i|my|do|did|how|can|is|to|for|but|it|what|yet|has|have|want)$/.test(word));
  if (!words.length) return [];
  // Prefer words in the question or its common phrasings over incidental mentions in an answer.
  return questions.map(item => {
    const category = topics.find(topic => topic.id === item.topic)?.label ?? '';
    const fields = [item.question, item.keywords ?? '', category, item.answer].map(text => normalise(text).split(' '));
    const ranks = words.map(word => fields.findIndex(parts => parts.some(part => part.startsWith(word))));
    const score = ranks.includes(-1) ? 0 : ranks.reduce((total, rank) => total + 4 - rank, 0);
    return { item, score };
  }).filter(result => result.score).sort((a, b) => b.score - a.score).map(result => result.item);
}
