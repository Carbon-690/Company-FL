import { encodeImage, type ImageProfile, type OptimizedImage } from './encode-image';

type WorkerResult = { image: OptimizedImage } | { fallback: true } | { error: string };

export async function convertImage(file: File, profile: ImageProfile): Promise<OptimizedImage> {
  if (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap === 'function') {
    let worker: Worker | undefined;
    try {
      worker = new Worker(new URL('./image-conversion.worker.ts', import.meta.url), { type: 'module' });
    } catch { /* Use the browser canvas if workers are unavailable. */ }
    if (worker) {
      const converter = worker;
      try {
        const result = await new Promise<WorkerResult>(resolve => {
          converter.onmessage = (event: MessageEvent<WorkerResult>) => resolve(event.data);
          converter.onerror = converter.onmessageerror = () => resolve({ fallback: true });
          converter.postMessage({ file, profile });
        });
        if ('image' in result) return result.image;
        if ('error' in result) throw new Error(result.error);
      } finally {
        converter.terminate();
      }
    }
  }
  return encodeImage(file, profile, false);
}
