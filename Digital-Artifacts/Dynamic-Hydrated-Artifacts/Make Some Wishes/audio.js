'use strict';
// One switch for music and effects. Mute also cancels sounds still in flight.
function eveningAudio(button, src) {
  // Keep the soundtrack on the player started by the opening tap. The crowd
  // greeting and applause play over it on a separate channel.
  const piano = { src, volume: 0.53 };
  const tune = { src: 'assets/birthday-song-tune.mp3', volume: 0.38 };
  const greeting = { src: 'assets/Crowd-happy-birthday.mp3', volume: 0.38 };
  const applause = { src: 'assets/audience-cheer-applause-2.mp3', volume: 0.46 };
  const music = new Audio();
  const crowd = new Audio();
  let track = piano,
    pianoTime = 0,
    clip;
  music.loop = true;
  music.volume = piano.volume;
  if (src) music.src = src;
  else button.hidden = true;
  let playing = false,
    chosen = false,
    context,
    balloonPop,
    noise;
  const sources = new Set();
  function stopEffects() {
    for (const source of sources) source.stop();
    sources.clear();
  }
  function switchTrack(next) {
    if (next === track || !src) return;
    if (track === piano) pianoTime = music.currentTime;
    track = next;
    music.volume = next.volume;
    music.src = next.src;
    if (next === piano) music.currentTime = pianoTime;
    if (playing && !document.hidden) playTrack();
  }
  function playTrack() {
    const current = track;
    music.play().catch((error) => {
      if (current !== track || error.name === 'AbortError') return;
      if (current === tune) return switchTrack(piano);
      playing = false;
      sync();
    });
  }
  music.ontimeupdate = () => {
    // The supplied tune has a silent tail from 11.55 s to 16.88 s.
    if (track === tune && music.currentTime >= 11.6) music.currentTime = 0;
  };
  function startClip(next) {
    clip = next;
    crowd.src = next.src;
    crowd.volume = next.volume;
    if (playing && !document.hidden) playClip();
  }
  function playClip() {
    const current = clip;
    crowd.play().catch((error) => {
      if (current !== clip || error.name === 'AbortError') return;
      if (current === greeting) startClip(applause);
      else stopClip();
    });
  }
  function stopClip() {
    clip = null;
    crowd.pause();
  }
  crowd.onended = () => {
    if (!crowd.ended || !clip) return;
    if (clip === greeting) startClip(applause);
    else stopClip();
  };
  function cancel() {
    stopEffects();
    stopClip();
  }
  function endBirthday() {
    stopClip();
    switchTrack(piano);
  }
  function sync() {
    button.setAttribute('aria-pressed', String(playing));
    button.title = playing ? 'Mute music and effects' : 'Play music and effects';
    button.setAttribute('aria-label', button.title);
    if (!playing || document.hidden) {
      music.pause();
      crowd.pause();
      stopEffects();
      context?.suspend().catch(() => {});
      return;
    }
    playTrack();
    if (clip) playClip();
    if (window.AudioContext) {
      try {
        context ??= new AudioContext();
        context.resume().catch(() => {});
      } catch {
        context = null;
      }
    }
  }
  button.onclick = () => {
    chosen = true;
    playing = !playing;
    if (!playing) stopClip();
    sync();
  };
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => {
    music.pause();
    crowd.pause();
  });
  window.addEventListener('pageshow', sync);
  function start() {
    if (!chosen && !playing && src) {
      playing = true;
      sync();
    }
  }
  function reset() {
    chosen = chosen && !playing;
    playing = false;
    endBirthday();
    sync();
    music.currentTime = 0;
  }
  function run(source, when, duration) {
    sources.add(source);
    source.onended = () => sources.delete(source);
    source.start(when);
    if (duration) source.stop(when + duration);
  }
  // Filtered friction, impacts and air. Durations follow the moving parts.
  function play(kind) {
    if (kind === 'birthday') return switchTrack(tune);
    if (!playing || document.hidden) return;
    if (kind === 'celebrate') return startClip(greeting);
    if (!context) return;
    const now = context.currentTime;
    if (!noise) {
      noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const values = noise.getChannelData(0);
      for (let i = 0; i < values.length; i++) values[i] = Math.random() * 2 - 1;
    }
    const stroke = (delay, duration, frequency, volume, attack = 0.003, end = frequency * 0.55) => {
      const at = now + delay,
        from = context.createBufferSource();
      from.buffer = noise;
      from.playbackRate.value = 0.93 + Math.random() * 0.14;
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 0.9;
      filter.frequency.setValueAtTime(frequency, at);
      filter.frequency.exponentialRampToValueAtTime(end, at + duration);
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.00001, at);
      gain.gain.linearRampToValueAtTime(volume, at + attack);
      gain.gain.exponentialRampToValueAtTime(0.00001, at + duration);
      from.connect(filter).connect(gain).connect(context.destination);
      run(from, at, duration);
    };
    const impact = (delay, frequency, volume, duration, end = frequency) => {
      const from = context.createOscillator(),
        at = now + delay;
      const gain = context.createGain();
      from.frequency.setValueAtTime(frequency, at);
      from.frequency.exponentialRampToValueAtTime(end, at + duration);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(volume, at + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.00001, at + duration);
      from.connect(gain).connect(context.destination);
      run(from, at, duration);
    };
    switch (kind) {
      case 'seal':
        stroke(0, 0.068, 3800, 0.21);
        impact(0, 670, 0.065, 0.075, 230);
        stroke(0.028, 0.16, 1600, 0.18);
        stroke(0.09, 0.51, 3600, 0.042, 0.08);
        break;
      case 'paper':
        stroke(0, 0.28, 1100, 0.11, 0.06, 3100);
        stroke(0.095, 0.33, 4500, 0.055, 0.038);
        stroke(0.18, 0.38, 2200, 0.081, 0.024);
        stroke(0.31, 0.18, 650, 0.095);
        break;
      case 'photo':
        stroke(0, 0.34, 2350, 0.072, 0.048);
        stroke(0.19, 0.095, 920, 0.084);
        break;
      case 'switch':
        stroke(0, 0.076, 4900, 0.17);
        impact(0.002, 840, 0.064, 0.07, 320);
        stroke(0.062, 0.065, 1600, 0.24);
        impact(0.062, 370, 0.084, 0.088, 210);
        break;
      case 'pop': {
        balloonPop ??= createBalloonPop(context);
        const source = context.createBufferSource();
        source.buffer = balloonPop;
        source.playbackRate.value = 0.94 + Math.random() * 0.12;
        source.connect(context.destination);
        run(source, now);
        break;
      }
      case 'breath':
        stroke(0, 0.54, 820, 0.15, 0.074, 325);
        stroke(0.02, 0.37, 2300, 0.033, 0.065);
        break;
      case 'wick':
        stroke(0, 0.16, 4300, 0.042, 0.015);
        break;
      case 'slice':
        stroke(0, 0.42, 640, 0.12, 0.035);
        stroke(0.075, 0.25, 1800, 0.042, 0.032);
        impact(0.23, 1650, 0.023, 0.29);
        impact(0.23, 2410, 0.011, 0.18);
        stroke(0.41, 0.34, 1140, 0.063, 0.06);
        break;
      case 'firework':
        stroke(0.035, 0.7, 245, 0.28, 0.009, 84);
        impact(0.039, 111, 0.056, 0.54, 48);
        stroke(0.16, 0.79, 880, 0.047, 0.045);
        for (let i = 0; i < 10; i++) stroke(0.12 + Math.random() * 0.52, 0.09, 3800, 0.014);
        break;
    }
  }
  return { start, play, reset, cancel, endBirthday };
}

function createBalloonPop(audioContext) {
  const { sampleRate } = audioContext;
  const duration = 0.13;
  const buffer = audioContext.createBuffer(1, Math.ceil(sampleRate * duration), sampleRate);
  const samples = buffer.getChannelData(0);
  const smoothing = 1 - Math.exp((-2 * Math.PI * 1900) / sampleRate);
  let softenedNoise = 0;
  let phase = 0;
  let peak = 0;

  // A sharp tear, the rubber snapping back, and the short rush of air.
  for (let i = 0; i < samples.length; i++) {
    const time = i / sampleRate;
    const noise = Math.random() * 2 - 1;
    softenedNoise += smoothing * (noise - softenedNoise);
    const snap = (noise - softenedNoise) * Math.exp(-time / 0.0045);
    const pitch = 155 + 285 * Math.exp(-time / 0.012);
    phase += (2 * Math.PI * pitch) / sampleRate;
    const rubber = Math.sin(phase) * Math.exp(-time / 0.012);
    const air = softenedNoise * Math.exp(-time / 0.024);
    const fade = Math.min(1, time / 0.00065, (duration - time) / 0.012);
    samples[i] = (0.58 * snap + 0.35 * rubber + 0.22 * air) * fade;
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  // Set a consistent peak so the pop sits comfortably over the soundtrack.
  const level = 0.31 / peak;
  for (let i = 0; i < samples.length; i++) samples[i] *= level;
  return buffer;
}
