import { encodeImage, WebpEncodingUnavailable, type ImageProfile } from './encode-image';

self.addEventListener('message', async (event: MessageEvent<{ file: File; profile: ImageProfile }>) => {
  if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap !== 'function') {
    self.postMessage({ fallback: true });
    return;
  }
  try {
    const { file, profile } = event.data;
    self.postMessage({ image: await encodeImage(file, profile, true) });
  } catch (error) {
    self.postMessage(error instanceof WebpEncodingUnavailable
      ? { fallback: true }
      : { error: error instanceof Error ? error.message : 'The image could not be prepared.' });
  }
});
