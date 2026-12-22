import { jsPDF } from 'jspdf';
import type { OrderSummary, PaymentSummary } from './backend';

const colours = { paper: '#FFFCF6', wine: '#8C3050', ink: '#2C241F', muted: '#66554E', line: '#DECEC0', blush: '#F7E7E2' };

async function loadFont(font: string) {
  const response = await fetch(`/assets/fonts/${font}.ttf`);
  if (!response.ok) throw new Error('Your receipt could not be prepared. Please try again.');
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  return btoa(binary);
}

/** A local, printable receipt: no gift content, access keys, or recipient details. */
export async function createOrderReceipt(order: OrderSummary, payment: PaymentSummary) {
  if (order.coupon_confirmed_at || payment.status !== 'captured' || payment.order_id !== order.id) throw new Error('A receipt is available once payment is confirmed.');
  if (!Number.isSafeInteger(payment.amount_minor) || payment.amount_minor <= 0 || !payment.currency) throw new Error('The payment details are incomplete. Please refresh your order.');

  const [regular, italic, sans] = await Promise.all([loadFont('dm-serif-display/regular'), loadFont('dm-serif-display/italic'), loadFont('dm-sans/regular')]);
  const pdf = new jsPDF({ unit: 'pt', format: 'a4', compress: true, putOnlyUsedFonts: true });
  pdf.addFileToVFS('DMSerif-Regular.ttf', regular);
  pdf.addFont('DMSerif-Regular.ttf', 'Receipt Serif', 'normal');
  pdf.addFileToVFS('DMSerif-Italic.ttf', italic);
  pdf.addFont('DMSerif-Italic.ttf', 'Receipt Serif', 'italic');
  pdf.addFileToVFS('DMSans-Regular.ttf', sans);
  pdf.addFont('DMSans-Regular.ttf', 'Receipt Sans', 'normal');
  pdf.setProperties({ title: `Forever Link receipt - ${order.reference}`, subject: 'Order receipt', author: 'Forever Link', creator: 'Forever Link' });

  const width = pdf.internal.pageSize.getWidth(), height = pdf.internal.pageSize.getHeight();
  const left = 38, right = width - left;
  const isTest = payment.provider_mode === 'test' || order.payment_mode === 'test' || payment.receipt_reference?.startsWith('TEST-');
  const amount = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(payment.amount_minor / 100);
  const money = `${payment.currency} ${amount}`;
  const paidAt = payment.captured_at || payment.paid_at || order.paid_at;
  const date = paidAt ? new Date(paidAt) : null;
  const validDate = date && Number.isFinite(date.getTime());
  const purchaseDate = validDate ? new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(date) : 'Not recorded';
  const purchaseTime = validDate ? `${new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }).format(date).toUpperCase()} IST` : 'Not recorded';

  function text(value: string, x: number, y: number, size = 10, colour = colours.ink, face = 'Receipt Sans', style = 'normal', align: 'left' | 'center' | 'right' = 'left') {
    pdf.setFont(face, style).setFontSize(size).setTextColor(colour);
    pdf.text(value, x, y, { align });
  }
  function rule(y: number) { pdf.setDrawColor(colours.line).setLineWidth(0.6).line(left, y, right, y); }
  function field(label: string, value: string, x: number, y: number, maxWidth: number) {
    text(label, x, y, 9, colours.muted);
    pdf.setFont('Receipt Sans', 'normal').setFontSize(10);
    const lines = pdf.splitTextToSize(value, maxWidth) as string[];
    text(lines.join('\n'), x, y + 18, 10);
  }

  pdf.setFillColor(colours.paper).rect(0, 0, width, height, 'F');
  pdf.setFillColor(colours.wine).rect(0, 0, width, 5, 'F');
  if (isTest) text('TEST RECEIPT - No money collected', left, 27, 8, colours.wine);
  text('Forever Link', left, 64, 25, colours.ink, 'Receipt Serif');
  pdf.setFillColor(colours.wine).circle(left + pdf.getTextWidth('Forever Link') + 4, 62, 2.4, 'F');
  text('foreverlink.online', left, 83, 9, colours.muted);
  pdf.setDrawColor(colours.wine).setLineWidth(1).circle(right - 115, 60, 8);
  pdf.line(right - 119, 60, right - 116, 63).line(right - 116, 63, right - 111, 57);
  text(isTest ? 'Test payment' : 'Payment received', right, 64, 10, colours.wine, 'Receipt Sans', 'normal', 'right');

  ['#d46368', '#6b9075', '#dd913a', '#9f6b90'].forEach((color, index) => {
    pdf.setFillColor(color).lines([[5, 5], [-5, 5], [-5, -5]], left + 5 + index * 13, 119, [1, 1], 'F', true);
  });
  text('Your order', left, 177, 42, colours.ink, 'Receipt Serif');
  text('receipt.', left + pdf.getTextWidth('Your order') + 9, 177, 42, colours.wine, 'Receipt Serif', 'italic');
  text('Keep this copy for your records.', left + 1, 207, 12, colours.muted);
  rule(240);
  field('Order reference', order.reference, left, 261, 238);
  field('Receipt number', payment.receipt_reference || payment.id, 317, 261, right - 317);
  field('Purchase date', purchaseDate, left, 312, 238);
  field('Payment time', purchaseTime, 317, 312, right - 317);
  pdf.setDrawColor(colours.line).line(296, 256, 296, 338);
  rule(355);

  text('G I F T', left, 378, 9, colours.wine, 'Receipt Sans', 'normal');
  text('Q T Y', 375, 378, 9, colours.wine, 'Receipt Sans', 'normal', 'center');
  text('A M O U N T', right, 378, 9, colours.wine, 'Receipt Sans', 'normal', 'right');
  rule(389);
  let titleSize = 19;
  pdf.setFont('Receipt Serif', 'normal').setFontSize(titleSize);
  let titleLines = pdf.splitTextToSize(order.product_title, 293) as string[];
  while (titleLines.length > 2 && titleSize > 10) {
    pdf.setFontSize(--titleSize);
    titleLines = pdf.splitTextToSize(order.product_title, 293) as string[];
  }
  text(titleLines.join('\n'), left, 415, titleSize, colours.ink, 'Receipt Serif');
  text('Personalised digital gift', left, 433 + (titleLines.length - 1) * titleSize * 1.15, 11, colours.muted, 'Receipt Serif', 'italic');
  text('1', 375, 420, 12, colours.ink, 'Receipt Serif', 'normal', 'center');
  text(money, right, 420, 15, colours.ink, 'Receipt Serif', 'normal', 'right');
  rule(465);

  pdf.setFillColor(colours.blush).roundedRect(left - 10, 482, right - left + 20, 75, 3, 3, 'F');
  text(isTest ? 'Test total' : 'Total paid', left + 10, 513, 24, colours.wine, 'Receipt Serif');
  text(isTest ? 'No money collected' : 'Payment confirmed', left + 10, 536, 11, colours.muted, 'Receipt Serif', 'italic');
  text(money, right - 10, 527, Math.min(34, 600 / money.length), colours.wine, 'Receipt Serif', 'normal', 'right');

  text('Payment details', left, 590, 11, colours.wine, 'Receipt Sans', 'normal');
  const details = [
    [payment.provider_payment_id ? 'Payment reference' : 'Payment record', payment.provider_payment_id || payment.id],
    ...(payment.provider_order_id ? [['Gateway order', payment.provider_order_id]] : []),
    ['Payment provider', isTest ? 'Razorpay - Test mode' : 'Razorpay'],
  ];
  details.forEach(([label, value], index) => {
    text(label, left, 614 + index * 20, 9, colours.muted);
    text(value, 218, 614 + index * 20, 9);
  });
  rule(680);
  text('Thank you for making someone feel special.', width / 2, 714, 20, colours.wine, 'Receipt Serif', 'italic', 'center');
  text('Need help? Contact foreverlink.support@gmail.com', width / 2, 747, 9, colours.ink, 'Receipt Sans', 'normal', 'center');
  pdf.link(151, 737, 296, 14, { url: 'mailto:foreverlink.support@gmail.com' });
  text('Please quote your order reference.', width / 2, 764, 8.5, colours.muted, 'Receipt Sans', 'normal', 'center');
  rule(height - 48);
  text('Forever Link - Jaipur, Rajasthan, India', left, height - 29, 7.5, colours.muted);
  text('Purchase receipt - Not a tax invoice', right, height - 29, 7.5, colours.muted, 'Receipt Sans', 'normal', 'right');

  return { blob: pdf.output('blob'), filename: `${order.reference.replace(/[^a-zA-Z0-9_-]/g, '-')}-receipt.pdf` };
}
