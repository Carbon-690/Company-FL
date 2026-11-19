import { coverMaxEdge, coverThumbnailEdge, readWebpHeader } from '../../supabase/functions/_shared/webp';

export type ImageProfile = 'cover' | 'photo';
export type WebpFile = { file: File; width: number };
export type OptimizedImage = { primary: WebpFile; thumbnail?: WebpFile };

// Bound browser work and retain enough detail for the full-screen gift galleries.
const maxPhotoEdge = 1600;
const photoTargetBytes = 500 * 1024;
const maxPixels = 64_000_000;

export class WebpEncodingUnavailable extends Error {
  constructor() { super('This browser could not save the image as WebP. Try a current browser.'); }
}

async function readImage(file: File): Promise<{ source: HTMLImageElement; width: number; height: number }> {
  const url = URL.createObjectURL(file);
  try {
    const source = new Image();
    source.src = url;
    await source.decode();
    return { source, width: source.naturalWidth, height: source.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function encodeImage(file: File, profile: ImageProfile, offscreen: boolean): Promise<OptimizedImage> {
  const photo = profile === 'photo';
  const maxBytes = (photo ? 10 : 5) * 1024 * 1024;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !file.size || file.size > maxBytes) {
    throw new Error(`Choose a JPEG, PNG or WebP image up to ${photo ? 10 : 5} MB.`);
  }

  const header = file.type === 'image/webp'
    ? readWebpHeader(new Uint8Array(await file.slice(0, 30).arrayBuffer()), file.size)
    : null;
  const bitmap = offscreen
    ? await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null)
    : null;
  const decoded = offscreen
    ? bitmap && { source: bitmap, width: bitmap.width, height: bitmap.height }
    : await readImage(file).catch(() => null);
  if (!decoded || !decoded.width || !decoded.height) throw new Error(photo
    ? 'This photo could not be opened. Please choose another.'
    : 'This image could not be opened. Please choose another.');

  try {
    const { source, width: sourceWidth, height: sourceHeight } = decoded;
    if (sourceWidth * sourceHeight > maxPixels) throw new Error('Choose an image with a lower resolution.');
    const longEdge = Math.max(sourceWidth, sourceHeight);
    const basename = [...(file.name.replace(/\.[^.]*$/, '').trim() || 'image')].slice(0, 155).join('');
    const filename = `${basename}.webp`;
    const reusable = header?.simple && header.width === sourceWidth && header.height === sourceHeight;
    let nativeEncoding = true;

    async function variant(maxEdge: number, quality: number, targetBytes?: number): Promise<WebpFile> {
      const scale = Math.min(1, maxEdge / longEdge);
      const width = Math.max(1, Math.round(sourceWidth * scale));
      const height = Math.max(1, Math.round(sourceHeight * scale));
      const reuse = reusable && scale === 1;
      if (reuse && file.size <= (targetBytes ?? maxBytes)) {
        return { file: new File([file], filename, { type: 'image/webp', lastModified: file.lastModified }), width };
      }

      const canvas = offscreen ? new OffscreenCanvas(width, height) : document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      try {
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new WebpEncodingUnavailable();
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(source, 0, 0, width, height);
        let pixels: ImageData | undefined;
        const encode = async (quality: number): Promise<Blob> => {
          if (nativeEncoding) {
            const native = 'convertToBlob' in canvas
              ? await canvas.convertToBlob({ type: 'image/webp', quality }).catch(() => null)
              : await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', quality));
            if (native?.size && native.type === 'image/webp') return native;
            nativeEncoding = false;
          }
          try {
            const { default: encodeWebp } = await import('@jsquash/webp/encode.js');
            pixels ??= ctx.getImageData(0, 0, width, height);
            const bytes = await encodeWebp(pixels, { quality: Math.round(quality * 100) });
            return new Blob([bytes], { type: 'image/webp' });
          } catch {
            throw new WebpEncodingUnavailable();
          }
        };
        const first = await encode(quality);
        let output = first;
        if (targetBytes && first.size > targetBytes) {
          const smaller = await encode(0.76);
          if (smaller.size < output.size) output = smaller;
        }
        if (reuse && file.size < output.size) output = file;
        if (output.size > maxBytes) throw new Error('The converted image is too large. Please choose a smaller image.');
        return { file: new File([output], filename, { type: 'image/webp', lastModified: file.lastModified }), width };
      } finally {
        canvas.width = canvas.height = 1;
      }
    }

    const primary = await variant(photo ? maxPhotoEdge : coverMaxEdge, 0.84, photo ? photoTargetBytes : undefined);
    if (photo || longEdge <= coverThumbnailEdge || primary.width === 1) return { primary };
    const thumbnail = await variant(coverThumbnailEdge, 0.80);
    return thumbnail.width < primary.width ? { primary, thumbnail } : { primary };
  } finally {
    bitmap?.close();
  }
}
