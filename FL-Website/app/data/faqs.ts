export interface FaqItem {
  readonly id: string;
  readonly question: string;
  readonly answer: string;
}

export const faqs: readonly FaqItem[] = [
  {
    id: 'account',
    question: 'Do I need an account to create a gift?',
    answer: 'You can buy a standard paid gift as a guest. Sign in to claim a free gift or request a custom one.',
  },
  {
    id: 'ready',
    question: 'When will my gift be ready?',
    answer: "Standard paid gifts are expected within 15 minutes. We'll let you know when yours is ready. Custom gifts follow the timeline agreed during your consultation.",
  },
  {
    id: 'sharing',
    question: 'How do I share the gift with someone?',
    answer: "We email you the link for a free gift. For a standard paid gift, you can get the link and QR code by email, WhatsApp or both. Custom gifts appear in your dashboard when released. You choose when to share.",
  },
  {
    id: 'hosting',
    question: 'How long will my gift stay available?',
    answer: 'Paid gifts include the hosting period shown on their product page, saved to your order. Free gifts stay available for exactly 24 hours. Hosting begins when the completed gift is released. Renewal payments are not available yet.',
  },
  {
    id: 'delivery',
    question: "What if my gift doesn't arrive?",
    answer: 'For paid gifts, you can check the status using your order-tracking link. If delivery fails or you need help accessing your gift, Forever Link support can help via WhatsApp.',
  },
];
