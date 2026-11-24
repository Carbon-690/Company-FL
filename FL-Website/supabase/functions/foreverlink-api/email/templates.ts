import {
  contentStack, emailLayout, operationalChecklist, orderDetails, paragraph,
  productPreview, qrAttachmentInfo, secondaryLink, supportText,
} from './components.ts';
import { sans, site } from './theme.ts';

// Gift titles are frozen on orders. Only these public storefront covers can
// become image requests. Unmapped or older titles still appear as text.
const coverSlugs = new Map([
  ['constellation love', 'constellation-love'],
  ['hold me close', 'hold-me-close'],
  ['melody secret', 'melody-secret'],
  ['promises i made', 'promises-i-made'],
  ['valentine edition', 'valentine-edition'],
  ['warm of kiss', 'warm-of-kiss'],
]);

type GiftEmail = {
  url: string;
  reference: string;
  recipient: string;
  sender: string;
  title: string;
  hasQrCard: boolean;
};

export function renderGiftEmail({ url, reference, recipient, sender, title, hasQrCard }: GiftEmail) {
  const subject = 'Your Forever Link gift is ready to share';
  const description = recipient
    ? `We’ve prepared the gift you made for ${recipient}. Share it when the moment feels right.`
    : 'We’ve prepared your personalized gift. Share it when the moment feels right.';
  const senderLine = sender ? `Gift sender: ${sender}` : '';
  const sharing = 'To share the gift, copy the link from the “Open gift” button.';
  const qrNote = 'Share the attached QR card or print it for the occasion. It opens the same gift.';
  const cover = coverSlugs.get(title.trim().toLowerCase());
  const thumbnail = cover ? `${site}/assets/store/email-covers/${cover}.jpg` : undefined;
  return {
    subject,
    text: [
      description, '', ...[title, senderLine].filter(Boolean), 'Open gift:', url,
      ...(hasQrCard ? ['', 'QR card attached', qrNote] : []), '', supportText(reference),
    ].join('\n'),
    html: emailLayout({
      subject, preheader: 'Open your personalized gift and share it whenever you’re ready.', reference,
      hero: {
        title: 'Your gift is', emphasis: 'ready to share.', description, gift: true,
        action: { label: 'Open gift', url },
      },
      body: contentStack(
        title ? productPreview(title, thumbnail, senderLine) : senderLine ? paragraph(senderLine) : '',
        paragraph(sharing),
        hasQrCard ? qrAttachmentInfo(qrNote) : '',
      ),
    }),
  };
}

export function renderManualWhatsAppEmail({
  url, reference, recipient, sender, title, hasQrCard, whatsapp, deliveryRevision,
}: GiftEmail & { whatsapp: string; deliveryRevision: string }) {
  const subject = `WhatsApp delivery needed · ${reference.replace(/[\r\n]+/g, ' ')}`;
  const draft = [
    recipient
      ? `Hi! Your Forever Link gift for ${recipient} is ready to share.`
      : 'Hi! Your Forever Link gift is ready to share.',
    ...(title ? [`Gift: ${title}`] : []),
    ...(sender ? [`Gift sender: ${sender}`] : []),
    '', 'Open it now or share the link whenever you’re ready.',
    ...(hasQrCard ? ['You’ll also receive a QR card in this chat to share or print.'] : []),
    '', url,
  ].join('\n');
  const chat = `https://wa.me/${whatsapp.slice(1)}?text=${encodeURIComponent(draft)}`;
  const details = [
    { label: 'Order reference', value: reference },
    { label: 'Gift', value: title || 'Forever Link gift' },
    { label: 'Gift sender', value: sender || 'Not provided' },
    { label: 'Gift recipient', value: recipient || 'Not provided' },
    { label: 'Purchaser’s WhatsApp number', value: whatsapp },
    { label: 'Contact revision', value: deliveryRevision },
  ];
  const steps = [
    'Check the current order and contact revision in Admin → Operations. Confirm the chat is for the purchaser’s saved number.',
    'Open the draft in Forever Link’s WhatsApp Business account. Review it, then send it to the purchaser manually.',
    ...(hasQrCard ? ['Then send the attached QR card PNG in the same chat so the purchaser can share it.'] : []),
    'After sending, mark the request as sent in Admin → Operations.',
  ];
  const description = 'Send the gift link to the purchaser so they can choose when to share it.';
  return {
    subject,
    text: [
      'Awaiting purchaser handoff', ...details.map(({ label, value }) => `${label}: ${value}`),
      '', 'Open WhatsApp draft:', chat, '', 'Gift link:', url, '',
      ...steps.map((step, index) => `${index + 1}. ${step}`), '', supportText(reference),
    ].join('\n'),
    html: emailLayout({
      subject, preheader: 'A gift is ready to hand over to the purchaser in WhatsApp Business.', reference,
      hero: {
        label: 'Operations', title: 'WhatsApp handoff needed', status: 'Awaiting purchaser handoff', compact: true,
        description, action: { label: 'Open WhatsApp draft', url: chat },
      },
      body: contentStack(
        orderDetails(details),
        operationalChecklist(steps),
        hasQrCard ? qrAttachmentInfo('The attached PNG opens the same gift link.') : '',
        `<p style="margin:0;font-family:${sans};font-size:14px;line-height:22px;">${secondaryLink('Open gift link', url)}</p>`,
      ),
    }),
  };
}

export function renderWhatsAppTaskEmail({
  url, reference, title, purchaserFirstName, whatsapp, deliveryRevision, hasQrCard, taskUrl,
}: Pick<GiftEmail, 'url' | 'reference' | 'title' | 'hasQrCard'> & {
  purchaserFirstName: string; whatsapp: string; deliveryRevision: string; taskUrl: string;
}) {
  const subject = `WhatsApp delivery needed · ${reference.replace(/[\r\n]+/g, ' ')}`;
  const details = [
    { label: 'Order reference', value: reference },
    { label: 'Gift', value: title },
    { label: 'Purchaser first name', value: purchaserFirstName || 'Unavailable' },
    { label: 'Purchaser’s WhatsApp number', value: whatsapp },
    { label: 'Contact revision', value: deliveryRevision },
  ];
  const steps = [
    'Review this delivery in Admin and open the draft for the current number.',
    'Confirm the number in Forever Link’s WhatsApp Business account and send the message.',
    ...(hasQrCard ? ['Send the attached QR card PNG in the same chat using the caption from Admin.'] : []),
    'Return to Admin and mark the request as sent.',
  ];
  const action = { label: 'Review delivery in Admin', url: taskUrl };
  return {
    subject,
    text: [
      ...details.map(({ label, value }) => `${label}: ${value}`),
      '', action.label, taskUrl, '', 'Gift link', url, '',
      ...steps.map((step, index) => `${index + 1}. ${step}`), '', supportText(reference),
    ].join('\n'),
    html: emailLayout({
      subject, preheader: 'Review the purchaser’s WhatsApp handoff in Admin.', reference,
      hero: {
        label: 'Operations', title: 'WhatsApp handoff needed', status: 'Awaiting purchaser handoff', compact: true,
        description: 'Send the gift to the purchaser so they can share it when the moment feels right.', action,
      },
      body: contentStack(
        orderDetails(details),
        operationalChecklist(steps),
        hasQrCard ? qrAttachmentInfo('The attached PNG opens the same gift link.') : '',
        `<p style="margin:0;font-family:${sans};font-size:14px;line-height:22px;">${secondaryLink('Open gift link', url)}</p>`,
      ),
    }),
  };
}

export function renderAccountEmail({ payment, url, reference }: { payment: boolean; url: string; reference: string }) {
  const subject = payment ? 'Your Forever Link payment is confirmed' : 'Your Forever Link gift has been released';
  const description = payment
    ? 'We’ve confirmed your payment. Sign in to see the order details.'
    : 'Your gift is ready. Sign in to open it and share it when you’re ready.';
  const action = { label: payment ? 'View your order' : 'View your gift', url };
  const status = payment ? 'Confirmed' : 'Released';
  const statusLabel = payment ? 'Payment status' : 'Gift status';
  return {
    subject,
    text: [description, '', `${action.label}: ${url}`, `${statusLabel}: ${status}`, '', supportText(reference)].join('\n'),
    html: emailLayout({
      subject, preheader: description, reference,
      hero: {
        label: 'Order update', title: payment ? 'Payment' : 'Your gift is',
        emphasis: payment ? 'confirmed.' : 'ready to share.', description, action,
      },
      body: contentStack(orderDetails([
        { label: 'Order reference', value: reference },
        { label: statusLabel, value: status, status: true },
      ])),
    }),
  };
}
