import type { MusicToEncode, EncodedMusic } from './music-encoder.worker';

const musicFormats = {
  mp3: ['audio/mpeg', 'audio/mp3'],
  m4a: ['audio/mp4', 'audio/x-m4a', 'audio/m4a'],
  wav: ['audio/wav', 'audio/wave', 'audio/x-wav', 'audio/vnd.wave'],
  ogg: ['audio/ogg', 'application/ogg'],
  opus: ['audio/opus'],
  aac: ['audio/aac', 'audio/aacp', 'audio/x-aac'],
} satisfies Record<string, string[]>;
type MusicFormat = keyof typeof musicFormats;
const formats = Object.keys(musicFormats) as MusicFormat[];

export const musicFileAccept = formats.flatMap(format => [`.${format}`, ...musicFormats[format]]).join(',');
export const musicFileHint = 'MP3, M4A, WAV, OGG, OPUS or AAC. MP3 up to 20 MB, other formats up to 50 MB.';

const megabyte = 1024 * 1024;
const maxUploadSize = 20 * megabyte;
const maxSourceSize = 50 * megabyte;
const sampleRate = 44_100;
const maxDecodedBytes = 128 * megabyte;
const conversionError = 'This song could not be converted. Try another file or choose an MP3.';

function musicFormat(file: File): MusicFormat | undefined {
  const extension = /\.([^.]+)$/.exec(file.name)?.[1].toLowerCase();
  const type = file.type.toLowerCase().split(';')[0];
  return formats.find(format => extension === format) ?? formats.find(format => musicFormats[format].includes(type));
}

export function isMusicFile(file: File): boolean {
  return Boolean(musicFormat(file));
}

function mp3Name(file: File): string {
  const basename = file.name.replace(/\.[^.]+$/, '').slice(0, 156).replace(/[\uD800-\uDBFF]$/, '');
  return `${basename || 'song'}.mp3`;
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

async function hasMp3Header(file: File): Promise<boolean> {
  const tag = new Uint8Array(await file.slice(0, 10).arrayBuffer());
  const tagSize = tag.length === 10 && tag[0] === 73 && tag[1] === 68 && tag[2] === 51
    ? 10 + tag.subarray(6, 10).reduce((size, byte) => size * 128 + (byte & 127), 0)
      + (tag[3] === 4 && (tag[5] & 16) ? 10 : 0)
    : 0;
  const frame = new Uint8Array(await file.slice(tagSize, tagSize + 4).arrayBuffer());
  // Require an MPEG audio frame with Layer III, a valid version and a valid sample rate.
  return frame.length === 4 && frame[0] === 0xff && (frame[1] & 0xe6) === 0xe2
    && (frame[1] & 0x18) !== 0x08 && (frame[2] & 0x0c) !== 0x0c && (frame[2] >> 4) !== 0x0f;
}

async function encodeMp3(input: MusicToEncode, transfer: ArrayBuffer[]): Promise<EncodedMusic> {
  const worker = new Worker(new URL('./music-encoder.worker.ts', import.meta.url), { type: 'module' });
  let timeout: number | undefined;
  try {
    const result = await new Promise<EncodedMusic | null>(resolve => {
      timeout = window.setTimeout(() => resolve(null), 45_000);
      worker.onmessage = (event: MessageEvent<EncodedMusic | null>) => resolve(event.data);
      worker.onerror = worker.onmessageerror = () => resolve(null);
      worker.postMessage(input, transfer);
    });
    if (!result?.blob.size || result.blob.size > maxUploadSize) throw new Error(conversionError);
    return result;
  } finally {
    window.clearTimeout(timeout);
    worker.terminate();
  }
}

async function convertToMp3(file: File, format: MusicFormat, duration: number | null): Promise<File> {
  const bytes = await file.arrayBuffer();
  let encoded: EncodedMusic;
  if (format === 'ogg' || format === 'opus') {
    encoded = await encodeMp3({ ogg: bytes, maxDecodedBytes }, [bytes]);
  } else {
    if (!duration || duration * sampleRate * 2 * Float32Array.BYTES_PER_ELEMENT > maxDecodedBytes) throw new Error(conversionError);
    const context = new OfflineAudioContext(1, 1, sampleRate);
    const decoded = await context.decodeAudioData(bytes);
    if (decoded.numberOfChannels > 2 || Math.abs(decoded.duration - duration) > 1) throw new Error(conversionError);
    const channels = Array.from({ length: decoded.numberOfChannels }, (_, index) => decoded.getChannelData(index));
    encoded = await encodeMp3({ channels, sampleRate: decoded.sampleRate }, channels.map(channel => channel.buffer));
  }

  const candidate = new File([encoded.blob], mp3Name(file), { type: 'audio/mpeg', lastModified: file.lastModified });
  const playbackDuration = await readDuration(candidate, 'canplay');
  if (!Number.isFinite(playbackDuration) || playbackDuration <= 0 || Math.abs(playbackDuration - encoded.duration) > 1) throw new Error(conversionError);
  return candidate;
}

export async function prepareMusicFile(file: File): Promise<File> {
  const format = musicFormat(file);
  if (!format || !file.size || file.size > (format === 'mp3' ? maxUploadSize : maxSourceSize)) throw new Error(musicFileHint);
  const type = musicFormats[format][0];
  const name = format === 'mp3' ? mp3Name(file) : file.name;
  const original = file.name === name && file.type === type ? file : new File([file], name, { type, lastModified: file.lastModified });

  if (format === 'mp3' && !await hasMp3Header(original)) throw new Error('This MP3 could not be opened. Try another file.');
  const duration = format === 'ogg' || format === 'opus' ? null : await readDuration(original, 'loadedmetadata').catch(() => 0);
  if (duration !== null && (!Number.isFinite(duration) || duration <= 0)) throw new Error(conversionError);
  if (format === 'mp3' && (original.size <= 4 * megabyte || typeof Worker === 'undefined' || typeof OfflineAudioContext === 'undefined')) return original;

  try {
    const candidate = await convertToMp3(original, format, duration);
    if (format !== 'mp3' || candidate.size <= original.size * 0.8) return candidate;
  } catch {
    if (format !== 'mp3') throw new Error(conversionError);
  }
  return original;
}
