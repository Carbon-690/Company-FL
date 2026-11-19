import { musicContentTypes } from './personalization';

export const musicFileAccept = [...musicContentTypes, '.mp3', '.m4a'].join(',');

const megabyte = 1024 * 1024;
const sampleRate = 44_100;
const maxDecodedBytes = 256 * megabyte;
const musicFileError = 'Choose an MP3 or M4A file that is 20 MB or smaller.';

function musicContentType(file: File): string | undefined {
  if (/\.mp3$/i.test(file.name)) return 'audio/mpeg';
  if (/\.m4a$/i.test(file.name)) return 'audio/mp4';
  if (musicContentTypes.includes(file.type)) return file.type;
}

export function isMusicFile(file: File): boolean {
  return Boolean(musicContentType(file));
}

function readDuration(file: File, readiness: 'loadedmetadata' | 'canplay'): Promise<number> {
  const audio = new Audio();
  const url = URL.createObjectURL(file);
  audio.preload = readiness === 'loadedmetadata' ? 'metadata' : 'auto';
  let timeout: number;
  return new Promise<number>((resolve, reject) => {
    timeout = window.setTimeout(() => reject(new Error('Audio check timed out.')), 5000);
    audio.addEventListener(readiness, () => resolve(audio.duration), { once: true });
    audio.onerror = () => reject(new Error('Audio could not be opened.'));
    audio.src = url;
  }).finally(() => {
    window.clearTimeout(timeout);
    audio.removeAttribute('src');
    audio.load();
    URL.revokeObjectURL(url);
  });
}

async function encodeMp3(decoded: AudioBuffer): Promise<Blob | null> {
  const worker = new Worker(new URL('./music-encoder.worker.ts', import.meta.url), { type: 'module' });
  let timeout: number | undefined;
  try {
    const channels = Array.from({ length: decoded.numberOfChannels }, (_, index) => decoded.getChannelData(index));
    return await new Promise<Blob | null>(resolve => {
      timeout = window.setTimeout(() => resolve(null), 45_000);
      worker.onmessage = (event: MessageEvent<Blob | null>) => resolve(event.data);
      worker.onerror = worker.onmessageerror = () => resolve(null);
      worker.postMessage({ channels, sampleRate: decoded.sampleRate }, channels.map(channel => channel.buffer));
    });
  } finally {
    window.clearTimeout(timeout);
    worker.terminate();
  }
}

export async function prepareMusicFile(file: File): Promise<File> {
  const type = musicContentType(file);
  if (!type || !file.size || file.size > 20 * megabyte) throw new Error(musicFileError);

  // File pickers may report an empty or platform-specific MIME type.
  const original = file.type === type ? file : new File([file], file.name, { type, lastModified: file.lastModified });
  if (file.size <= 4 * megabyte || typeof Worker === 'undefined' || typeof OfflineAudioContext === 'undefined') return original;

  try {
    const duration = await readDuration(original, 'loadedmetadata');
    // Web Audio decodes the full song at once. Bound the estimated stereo PCM size before allocating it.
    if (!Number.isFinite(duration) || duration <= 0 || duration * sampleRate * 2 * Float32Array.BYTES_PER_ELEMENT > maxDecodedBytes) return original;
    const context = new OfflineAudioContext(1, 1, sampleRate);
    const decoded = await context.decodeAudioData(await original.arrayBuffer());
    if (decoded.numberOfChannels > 2 || Math.abs(decoded.duration - duration) > 1) return original;

    const encoded = await encodeMp3(decoded);
    if (!encoded?.size || encoded.size > original.size * 0.8) return original;

    const basename = original.name.replace(/\.[^.]+$/, '') || 'song';
    const candidate = new File([encoded], `${basename}.mp3`, { type: 'audio/mpeg', lastModified: original.lastModified });
    if (Math.abs(await readDuration(candidate, 'canplay') - decoded.duration) <= 1) return candidate;
  } catch {
    // Browser codec support and available resources vary. Keep the selected song if preparation fails.
  }
  return original;
}
