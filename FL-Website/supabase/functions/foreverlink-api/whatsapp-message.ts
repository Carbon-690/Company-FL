export const whatsAppQrCaption = [
  '*Your personalized QR card.*',
  '',
  'Share it digitally, print it, or include it with a handwritten letter.',
  '',
  'The surprise is yours to plan.',
].join('\n');

export function whatsAppDisplayText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[*_~`]/g, '')
    .replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function whatsAppIntroduction(purchaserFirstName: string, title: string): string {
  return [
    '*Your gift is ready.*',
    '',
    purchaserFirstName ? `Hi ${purchaserFirstName},` : 'Hi there,',
    '',
    `Your personalized digital gift, *${title}*, is ready for its special moment.`,
  ].join('\n');
}

export function renderWhatsAppDraft({
  purchaserFirstName, title, giftUrl, destination, hasQrCard, message: introduction,
}: {
  purchaserFirstName: string; title: string; giftUrl: string;
  destination: string; hasQrCard: boolean; message?: string;
}): string {
  const message = [
    introduction || whatsAppIntroduction(purchaserFirstName, title),
    '',
    '*Gift link*',
    giftUrl,
    '',
    ...(hasQrCard ? ['Your personalized QR card follows in this chat.', ''] : []),
    'Share your gift with someone special, whenever and however you choose.',
    '',
    '_We made the gift. You make the moment._',
    '',
    'With care,',
    '*Forever Link.*',
  ].join('\n');
  return `https://wa.me/${destination.slice(1)}?text=${encodeURIComponent(message)}`;
}
