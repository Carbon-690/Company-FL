import {
  contentStack, emailLayout, operationalChecklist, orderDetails, paragraph,
  productPreview, qrAttachmentInfo, secondaryLink, supportText,
} from './components.ts';
import { sans, site } from './theme.ts';

// Gift titles are frozen on orders. Only these public storefront covers can
// become image requests. Unmapped or older titles still appear as text.
const coverSlugs = new Map([
  ['missing you o’clock', 'missing-you-oclock'],
  ['make some wishes', 'make-some-wishes'],
  ['birthday book', 'birthday-book'],
  ['birthday airmail', 'birthday-airmail'],
  ['birthday picnic', 'birthday-picnic'],
  ['a year together', 'a-year-together'],
  ['girlfriend board exam', 'girlfriend-board-exam'],
  ['boyfriend board exam', 'boyfriend-board-exam'],
  ['all our sundays', 'all-our-sundays'],
  ['for those days', 'for-those-days'],
  ['the rose i kept', 'the-rose-i-kept'],
  ['i’m sorry — for her', 'im-sorry-for-her'],
  ['i’m sorry — for him', 'im-sorry-for-him'],
  ['miles apart', 'miles-apart'],
  ['our evening', 'our-evening'],
  ['constellation love', 'constellation-love'],
  ['hold me close', 'hold-me-close'],
  ['melody secret', 'melody-secret'],
  ['promises i made', 'promises-i-made'],
  ['valentine edition', 'valentine-edition'],
  ['warm of kiss', 'warm-of-kiss'],
]);

const boundCovers = new Map([
  ['clock', 'missing-you-oclock'], ['wishes', 'make-some-wishes'], ['book', 'birthday-book'],
  ['airmail', 'birthday-airmail'],
  ['picnic', 'birthday-picnic'],
  ['year', 'a-year-together'],
  ['girlfriend', 'girlfriend-board-exam'],
  ['boyfriend', 'boyfriend-board-exam'],
  ['sundays', 'all-our-sundays'],
  ['letters', 'for-those-days'],
  ['rose', 'the-rose-i-kept'],
  ['sorryher', 'im-sorry-for-her'],
  ['sorryhim', 'im-sorry-for-him'],
  ['miles', 'miles-apart'], ['evening', 'our-evening'],
]);

type GiftEmail = {
  url: string;
  reference: string;
  recipient: string;
  sender: string;
  title: string;
  hasQrCard: boolean;
  qrTemplate?: string;
};

export function renderGiftEmail({ url, reference, recipient, sender, title, hasQrCard, qrTemplate }: GiftEmail) {
  const orderId = reference.replace(/[\r\n]+/g, ' ').trim();
  const order = orderId ? `Order #${orderId}` : '';
  const subject = `Your digital gift is ready${order ? ` — ${order}` : ''}`;
  // Keep the full, version-bound recipient URL out of the HTTP request.
  const fragment = new URLSearchParams({ link: url });
  if (hasQrCard && qrTemplate) fragment.set('qr', qrTemplate);
  const viewUrl = `${site}/view-gift#${fragment}`;
  const preheader = hasQrCard
    ? 'View your gift, copy its link or download your QR code.'
    : 'View your gift and copy its private link.';
  const description = 'We’ve prepared the digital gift you ordered.';
  const names = [recipient && `Recipient: ${recipient}`, sender && `Sender: ${sender}`].filter(Boolean);
  const sharing = 'To share your gift, select “View your gift” and then “Copy gift link”. Send the copied link to your recipient.';
  const qrNote = 'You can also send or print the attached QR card. Scanning it opens the same gift.';
  // A renamed listing keeps the cover that belongs to its bound QR card.
  const cover = (qrTemplate && boundCovers.get(qrTemplate)) || coverSlugs.get(title.trim().toLowerCase());
  const thumbnail = cover ? `${site}/assets/store/email-covers/${cover}.jpg` : undefined;
  return {
    subject,
    text: [
      subject, '', description, '', ...[title, ...names].filter(Boolean), '', 'View your gift:', viewUrl,
      '', 'To share your gift, send this link to your recipient:', url,
      ...(hasQrCard ? ['', 'QR card attached', qrNote] : []), '', supportText(''),
    ].join('\n'),
    html: emailLayout({
      subject, preheader,
      hero: {
        label: order, title: 'Your gift is', emphasis: 'ready.', description, gift: true,
        action: { label: 'View your gift', url: viewUrl },
      },
      body: contentStack(
        title ? productPreview(title, thumbnail, names) : names.map(paragraph).join(''),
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

// The date and ordinal come from the original purchase, even on a later resend.
export function renderWhatsAppAlert({
  reference, title, taskUrl, readyAt, orderDay, dayNumber,
}: {
  reference: string; title: string; taskUrl: string; readyAt: string; orderDay?: string; dayNumber?: number;
}) {
  const day = orderDay && new Date(orderDay + 'T00:00:00Z').toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric',
  });
  const waiting = new Date(readyAt).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true,
  }) + ' IST';
  let heading = 'WhatsApp delivery waiting';
  if (day && dayNumber) {
    const suffix = dayNumber % 100 >= 11 && dayNumber % 100 <= 13 ? 'th'
      : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[dayNumber % 10] ?? 'th';
    heading = `${dayNumber}${suffix} order of the day`;
  }
  const subject = [heading, day, day ? 'WhatsApp delivery' : '', '#' + reference.replace(/[\r\n]+/g, ' ')].filter(Boolean).join(' · ');
  const description = `Order #${reference} · ${title} is ready for WhatsApp delivery. Waiting since ${waiting}.`;
  const action = { label: 'Open WhatsApp delivery', url: taskUrl };
  return {
    subject,
    text: [heading, day, '', description, '', action.label, taskUrl].join('\n'),
    html: emailLayout({
      subject, reference, preheader: description, internalAlert: true,
      hero: { label: day ? 'WhatsApp delivery · ' + day : 'Forever Link', title: heading, description, action, compact: true },
    }),
  };
}
