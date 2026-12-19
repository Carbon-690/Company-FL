import { dimension, drawGiftQr, templates, type GiftQrTemplate } from '../../supabase/functions/foreverlink-api/gift-qr/draw';

// Load only a public blank. The private URL is painted entirely on this device.
export async function buyerQr(card: GiftQrTemplate, link: string) {
  const image = new Image();
  image.src = `/assets/qr-blanks/${card}.png`;
  await image.decode();
  if (image.naturalWidth !== dimension || image.naturalHeight !== dimension) throw new Error('Invalid artwork');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = dimension;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Image export unavailable');
  ctx.drawImage(image, 0, 0);
  const frame = ctx.getImageData(0, 0, dimension, dimension);
  drawGiftQr(frame.data, card, link);
  ctx.putImageData(frame, 0, 0);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Image export failed');
  return { blob, filename: templates[card].filename };
}
