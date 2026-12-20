'use strict';

// Preload the two recordings so even the first turn works offline.
const pageTurn = new Audio('assets/page-turn.mp3');
const pageRelated = new Audio('assets/page-related.mp3');

function playPaper(clip = pageRelated) {
  if (!playing || document.hidden) return;
  // A fast swipe should replace the previous rustle, never stack over it.
  if (clip !== pageTurn) pageTurn.pause();
  if (clip !== pageRelated) pageRelated.pause();
  clip.currentTime = 0;
  clip.play().catch(() => {});
}

// The other interaction sounds are generated once and cached.
const effectRate = 24000;
const heartNotes = [466.16, 523.25, 587.33, 698.46, 783.99];

function renderEffect(name) {
  const samples = new Float32Array(effectRate * 2);
  const tau = (2 * Math.PI) / effectRate;
  let end = 0;
  function layer(at, length, sample) {
    const start = Math.round(at * effectRate);
    const count = Math.round(length * effectRate);
    for (let i = 0; i < count; i++) samples[start + i] += sample(i, i / count);
    end = Math.max(end, start + count);
  }

  // Band-limited friction. The changing centre frequency follows the hand.
  function brush(at, length, low, high, level, roughness = 0.35) {
    let slow = 0,
      fast = 0,
      grain = 0;
    layer(at, length, (i, x) => {
      const noise = Math.random() * 2 - 1;
      const freq = low + (high - low) * x;
      slow += (noise - slow) * (1 - Math.exp(-tau * freq * 0.45));
      fast += (noise - fast) * (1 - Math.exp(-tau * freq * 1.9));
      grain += (noise - grain) * 0.013;
      const pressure = Math.max(0.08, 1 + roughness * (grain * 9 + Math.sin(i * 0.004) * 0.45));
      return (fast - slow) * level * pressure * Math.sin(Math.PI * x) ** 0.8;
    });
  }
  function ring(at, length, hz, level, bend = 0) {
    if (!bend) {
      // Each fixed-pitch bell is a damped sine wave. Step the oscillator
      // forward without evaluating sin and exp for every audio sample.
      const start = Math.round(at * effectRate);
      const count = Math.round(length * effectRate);
      const decay = Math.exp(-5 / count);
      const step = 2 * Math.cos(tau * hz);
      let previous = 0;
      let value = Math.sin(tau * hz);
      for (let i = 0; i < count; i++) {
        const envelope = Math.min(1, i / 82, (count - i) * 50 / count);
        samples[start + i] += value * level * envelope;
        const next = step * value - previous;
        previous = value;
        value = next;
        level *= decay;
      }
      end = Math.max(end, start + count);
      return;
    }
    let phase = 0;
    layer(at, length, (i, x) => {
      phase += tau * hz * (1 + bend * Math.exp(-x * 8));
      return (
        level * Math.min(i / 82, 1) * Math.exp(-5 * x) * Math.sin(phase) * Math.min(1, (1 - x) * 50)
      );
    });
  }
  function knock(at, hz, level) {
    brush(at, 0.018, 3900, 680, level * 0.84);
    ring(at, 0.094, hz, level, 0.22);
    ring(at, 0.063, hz * 2.43, level * 0.46);
  }
  // A soft mallet with a short bell overtone.
  function chime(at, hz, level) {
    ring(at, 1.03, hz, level);
    ring(at, 0.56, hz * 2.007, level * 0.29);
    ring(at, 0.24, hz * 3.94, level * 0.11);
    ring(at + 0.046, 0.92, hz * 1.005, level * 0.18);
  }
  let peak = 0.235;
  switch (name) {
    case 'ribbon':
      brush(0, 0.275, 560, 4110, 0.93, 0.15);
      brush(0.083, 0.22, 1190, 5500, 0.55, 0.12);
      knock(0.245, 365, 0.74);
      peak = 0.194;
      break;
    case 'unwrap':
      knock(0.095, 175, 0.94);
      chime(0.103, 698.46, 0.33);
      chime(0.233, 932.33, 0.31);
      peak = 0.28;
      break;
    case 'place':
      brush(0, 0.072, 1230, 380, 0.65);
      knock(0.043, 194, 0.84);
      peak = 0.26;
      break;
    case 'lights':
      chime(0, 932.33, 0.39);
      chime(0.14, 1174.66, 0.21);
      chime(0.31, 1396.91, 0.16);
      peak = 0.078;
      break;
    case 'puff':
      brush(0, 0.24, 450, 1180, 1.26, 0.12);
      brush(0.073, 0.27, 1650, 620, 0.7, 0.15);
      brush(0.096, 0.084, 5580, 2610, 0.29);
      peak = 0.21;
      break;
    case 'wish':
      brush(0, 0.95, 430, 3360, 0.76, 0.1);
      chime(0.1, 587.33, 0.39);
      chime(0.33, 698.46, 0.43);
      chime(0.62, 932.33, 0.39);
      chime(0.96, 1396.91, 0.29);
      peak = 0.22;
      break;
    case 'heart':
      ring(0, 0.123, 420, 1, -0.6);
      ring(0.008, 0.097, 840, 0.23, -0.65);
      brush(0, 0.019, 2600, 850, 0.55);
      chime(0.041, 466.16, 0.36);
      peak = 0.24;
      break;
    case 'keepsake':
      chime(0, 466.16, 0.64);
      chime(0.13, 698.46, 0.39);
      chime(0.31, 932.33, 0.36);
      chime(0.45, 1174.66, 0.17);
      peak = 0.15;
      break;
    default:
      throw new Error('Unknown sound: ' + name);
  }
  let max = 0;
  for (let i = 0; i < end; i++) max = Math.max(max, Math.abs(samples[i]));
  for (let i = 0; i < end; i++) samples[i] *= peak / max;
  return samples.subarray(0, end);
}

const audio = new Audio();
audio.loop = true;
audio.volume = 0.53;
const sound = $('#sound');
if (gift.music) audio.src = gift.music;
else sound.hidden = true;
let playing = false,
  soundChosen = false,
  audioContext;
const clips = new Map();
const voices = new Set();

function stopSounds() {
  audio.pause();
  pageTurn.pause();
  pageRelated.pause();
  for (const source of voices) source.stop();
  voices.clear();
}
function setSound(on) {
  playing = on && !!gift.music;
  sound.setAttribute('aria-pressed', String(playing));
  sound.setAttribute('aria-label', playing ? 'Mute sound' : 'Enable sound');
  sound.title = sound.getAttribute('aria-label');
  if (!playing || document.hidden) return stopSounds();
  // Unlock from the same user gesture as music. Playback still works in a
  // browser with no Web Audio implementation.
  const Context = window.AudioContext || window.webkitAudioContext;
  if (Context) {
    try {
      audioContext ??= new Context();
      if (audioContext.state !== 'running') audioContext.resume().catch(() => {});
    } catch {
      /* The browser can independently restrict sound synthesis. */
    }
  }
  audio.play().catch((error) => {
    if (error.name !== 'AbortError') setSound(false);
  });
}
function playEffect(name, variation = 0) {
  const ctx = audioContext;
  if (!playing || document.hidden || !ctx || ctx.state === 'closed') return;
  if (!clips.has(name)) {
    const data = renderEffect(name);
    const clip = ctx.createBuffer(1, data.length, effectRate);
    clip.getChannelData(0).set(data);
    clips.set(name, clip);
  }
  const source = ctx.createBufferSource();
  source.buffer = clips.get(name);
  source.playbackRate.value =
    name === 'heart' ? heartNotes[variation] / heartNotes[0] : 0.98 + Math.random() * 0.04;
  source.connect(ctx.destination);
  voices.add(source);
  source.onended = () => voices.delete(source);
  source.start();
}
sound.onclick = () => {
  soundChosen = true;
  setSound(!playing);
  if (playing) playEffect('place');
};
document.addEventListener('visibilitychange', () => setSound(playing));
window.addEventListener('pagehide', stopSounds);
window.addEventListener('pageshow', () => setSound(playing));
