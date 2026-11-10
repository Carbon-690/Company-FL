export interface FaqItem {
  readonly id: string;
  readonly question: string;
  readonly answer: string;
}

export const faqs: readonly FaqItem[] = [
  {
    id: 'account',
    question: 'Do I need an account to create a gift?',
    answer: 'Not for a regular digital gift. You can choose, personalize, and purchase without signing up. Custom orders require an account so you can follow their progress.',
  },
  {
    id: 'ready',
    question: 'When will my gift be ready?',
    answer: "Standard paid gifts are expected within 15 minutes. We'll let you know when yours is ready. Custom gifts follow the timeline agreed during your consultation.",
  },
  {
    id: 'sharing',
    question: 'How do I share the gift with someone?',
    answer: "Standard gifts are sent to your chosen email or WhatsApp contact; custom gifts become available in your dashboard when released. You can share the unique link or QR code whenever you're ready.",
  },
  {
    id: 'hosting',
    question: 'How long will my gift stay available?',
    answer: 'Paid gifts include the hosting period shown on their product page, saved to your order. Free gifts stay available for exactly 24 hours. Hosting begins when the completed gift is released. Renewal payments are not available yet.',
  },
  {
    id: 'delivery',
    question: "What if my gift doesn't arrive?",
    answer: 'For paid gifts, you can check the status using your order-tracking link. If delivery fails or you need help accessing your gift, ForeverLink support can help via WhatsApp.',
  },
];
