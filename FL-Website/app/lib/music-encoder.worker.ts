import createMp3Encoder from '@audio/encode-mp3';

type PcmAudio = { channels: Float32Array<ArrayBuffer>[]; sampleRate: number };
export type MusicToEncode = PcmAudio | { ogg: ArrayBuffer; maxDecodedBytes: number };
export type EncodedMusic = { blob: Blob; duration: number };

async function decodeOgg(ogg: ArrayBuffer, maxDecodedBytes: number): Promise<PcmAudio> {
  const bytes = new Uint8Array(ogg);
  const view = new DataView(ogg);
  const ascii = (start: number, length: number) => String.fromCharCode(...bytes.subarray(start, start + length));
  const packetStart = 27 + bytes[26];
  const opus = ascii(packetStart, 8) === 'OpusHead';
  const vorbis = bytes[packetStart] === 1 && ascii(packetStart + 1, 6) === 'vorbis';
  const channelCount = bytes[packetStart + (opus ? 9 : 11)];
  if ((!opus && !vorbis) || (channelCount !== 1 && channelCount !== 2)) throw new Error('Unsupported Ogg audio.');

  const decoder = opus ? new (await import('ogg-opus-decoder')).OggOpusDecoder()
    : new (await import('@wasm-audio-decoders/ogg-vorbis')).OggVorbisDecoder();
  await decoder.ready;
  try {
    const stream = view.getUint32(14, true);
    const chunks: Float32Array[][] = [];
    let sampleRate = 0;
    let samples = 0;
    function append({ channelData, samplesDecoded, sampleRate: rate, errors }: Awaited<ReturnType<typeof decoder.decode>>) {
      if (errors.length) throw new Error('Invalid Ogg audio.');
      if (!samplesDecoded) return;
      if (channelData.length !== channelCount || channelData.some(channel => channel.length !== samplesDecoded) ||
          !rate || (sampleRate && rate !== sampleRate)) throw new Error('Unsupported Ogg stream.');
      sampleRate = rate;
      samples += samplesDecoded;
      if (samples * channelCount * Float32Array.BYTES_PER_ELEMENT > maxDecodedBytes) throw new Error('Ogg audio is too long.');
      chunks.push(channelData);
    }

    // Decode one page at a time to bound the amount of audio allocated before applying the limit.
    let start = 0;
    let endOfStream = false;
    while (start < bytes.length) {
      if (endOfStream || start + 27 > bytes.length || ascii(start, 4) !== 'OggS' ||
          bytes[start + 4] !== 0 || view.getUint32(start + 14, true) !== stream) throw new Error('Invalid Ogg page.');
      const headerEnd = start + 27 + bytes[start + 26];
      if (headerEnd > bytes.length) throw new Error('Incomplete Ogg page.');
      let pageEnd = headerEnd;
      for (let segment = start + 27; segment < headerEnd; segment++) pageEnd += bytes[segment];
      if (pageEnd > bytes.length) throw new Error('Incomplete Ogg page.');
      endOfStream = Boolean(bytes[start + 5] & 4);
      append(await decoder.decode(bytes.subarray(start, pageEnd)));
      start = pageEnd;
    }
    append(await decoder.flush());
    if (!endOfStream || !samples) throw new Error('Incomplete Ogg audio.');

    const channels = Array.from({ length: channelCount }, () => new Float32Array(samples));
    let offset = 0;
    for (const chunk of chunks) {
      chunk.forEach((channel, index) => channels[index].set(channel, offset));
      offset += chunk[0].length;
    }
    return { channels, sampleRate };
  } finally {
    decoder.free();
  }
}

self.onmessage = async ({ data }: MessageEvent<MusicToEncode>) => {
  try {
    const { channels, sampleRate } = 'ogg' in data ? await decodeOgg(data.ogg, data.maxDecodedBytes) : data;
    const encoder = await createMp3Encoder({ channels: channels.length, sampleRate, bitrate: 128, frames: channels[0].length });
    try {
      const body = new Uint8Array(encoder.encode(channels));
      const tail = new Uint8Array(encoder.flush());
      const header = encoder.head?.();
      const first = body.length ? body : tail;
      // The final Info frame lets the player determine duration and seek before downloading the full song.
      if (!header || header.length > first.length) throw new Error('MP3 duration metadata is unavailable.');
      first.set(header);
      self.postMessage({ blob: new Blob([body, tail], { type: 'audio/mpeg' }), duration: channels[0].length / sampleRate } satisfies EncodedMusic);
    } finally {
      encoder.free();
    }
  } catch {
    self.postMessage(null);
  }
};
