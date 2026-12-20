'use strict';

function createLetterAudio(button, track) {
  const music = track ? new Audio(track) : null;
  if (music) {
    music.loop = true;
    music.volume = 0;
  }
  const mouseClick = new Audio('assets/audio/universfield-computer-mouse-click-352734.mp3');

  let enabled = true;
  let fade;
  let level = 0;

  function click() {
    if (!enabled || document.hidden) return;
    // Skip the quiet lead-in just before the first mouse press.
    mouseClick.currentTime = 0.145;
    mouseClick.play().catch(() => {});
  }

  // Keep the same performance running under the notes. Going back during a
  // fade starts the next change from the volume the reader can hear now.
  function mix(volume, duration = 450) {
    level = volume;
    cancelAnimationFrame(fade);
    if (!music || !enabled || document.hidden) return;
    if (level && music.paused) music.play().catch(() => {});
    const from = music.volume;
    const start = performance.now();
    function transition(now) {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      music.volume = from + (level - from) * t;
      if (t < 1) fade = requestAnimationFrame(transition);
      else if (level === 0) music.pause();
    }
    fade = requestAnimationFrame(transition);
  }

  function pause() {
    cancelAnimationFrame(fade);
    mouseClick.pause();
    if (music) {
      music.pause();
      music.volume = 0;
    }
  }

  function rewind() {
    pause();
    level = 0;
    if (music) music.currentTime = 0;
  }

  function sync() {
    if (!enabled || document.hidden) pause();
    else if (level) mix(level);
  }

  button.onclick = () => {
    enabled = !enabled;
    button.setAttribute('aria-pressed', String(enabled));
    button.title = enabled ? 'Mute music and sound effects' : 'Enable music and sound effects';
    sync();
    if (enabled) click();
  };
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', pause);
  window.addEventListener('pageshow', sync);

  return { click, mix, rewind };
}
