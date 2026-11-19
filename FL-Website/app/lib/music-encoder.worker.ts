import createMp3Encoder from '@audio/encode-mp3';

type MusicToEncode = { channels: Float32Array<ArrayBuffer>[]; sampleRate: number };

self.onmessage = async ({ data: { channels, sampleRate } }: MessageEvent<MusicToEncode>) => {
  try {
    const encoder = await createMp3Encoder({ channels: channels.length, sampleRate, bitrate: 128, frames: channels[0].length });
    try {
      const body = new Uint8Array(encoder.encode(channels));
      const tail = new Uint8Array(encoder.flush());
      const header = encoder.head?.();
      const first = body.length ? body : tail;
      // The final Info frame lets the player determine duration and seek before downloading the full song.
      if (!header || header.length > first.length) throw new Error('MP3 duration metadata is unavailable.');
      first.set(header);
      self.postMessage(new Blob([body, tail], { type: 'audio/mpeg' }));
    } finally {
      encoder.free();
    }
  } catch {
    self.postMessage(null);
  }
};
