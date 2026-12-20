'use strict';
// The paper falls in front of the table. Fireworks are behind the dedication.
function eveningEffects(reduced, audio) {
  const sky = document.getElementById('ocean').getContext('2d');
  const foreground = document.getElementById('effects').getContext('2d');
  const tau = Math.PI * 2;
  const random = (from, to) => from + (to - from) * Math.random();
  let width,
    height,
    frame,
    last = 0,
    sea = false;
  let paper = [],
    shells = [];
  const stars = Array.from({ length: 100 }, () => [
    Math.random(),
    random(0, 0.69),
    random(0.4, 1.25),
    random(0, tau),
  ]);
  const ripples = Array.from({ length: 110 }, () => [Math.random(), Math.random() - 0.5, random(0, tau)]);
  function size() {
    width = window.innerWidth;
    height = window.innerHeight;
    const scale = Math.min(2, window.devicePixelRatio, 2200 / Math.max(width, height));
    for (const ctx of [sky, foreground]) {
      ctx.canvas.width = width * scale;
      ctx.canvas.height = height * scale;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    }
    if (sea) request();
  }
  size();
  window.addEventListener('resize', size);
  function request() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function reset(atSea = false) {
    sea = atSea;
    cancelAnimationFrame(frame);
    frame = 0;
    paper = [];
    shells = [];
    sky.clearRect(0, 0, width, height);
    foreground.clearRect(0, 0, width, height);
    if (sea) request();
  }
  function scatter(x, y, n = 16) {
    if (reduced.matches) return;
    const wide = n > 25,
      speed = wide ? Math.min(width * 0.77, 520) : 170;
    for (let i = 0; i < n; i++) {
      const a = wide ? random(-2.7, -0.5) : random(-Math.PI, Math.PI);
      const v = speed * random(0.45, 1.45);
      paper.push({
        x,
        y,
        dx: Math.cos(a) * v,
        dy: Math.sin(a) * v,
        tint: ['#eaa159', '#ffecbb', '#e18c74', '#ffca67'][i % 4],
        age: 0,
        life: wide ? random(1.5, 2.7) : random(0.52, 1.1),
        angle: random(0, tau),
      });
    }
    request();
  }
  function drawPaper(dt) {
    const ctx = foreground;
    ctx.clearRect(0, 0, width, height);
    for (const p of paper) {
      p.age += dt;
      p.dx *= Math.exp(-dt * 1.9);
      p.dy += dt * (570 - 2.35 * p.dy);
      p.x += dt * (p.dx + 30 * Math.sin(p.age * 6 + p.angle));
      p.y += p.dy * dt;
      p.angle += dt * 6;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.globalAlpha = Math.max(0, Math.min(1, 2 * (1 - p.age / p.life)));
      ctx.fillStyle = p.tint;
      ctx.fillRect(-2, -3, 4 * Math.cos(p.angle * 1.8), 7);
      ctx.restore();
    }
    paper = paper.filter((p) => p.age < p.life && p.y < height + 8);
    if (!paper.length) ctx.clearRect(0, 0, width, height);
  }
  function launch(x, y, { soft = false } = {}) {
    if (!sea) return;
    if (reduced.matches) shells = [];
    if (shells.length >= 7) return;
    shells.push({
      x,
      y: Math.min(y, 0.66 * height),
      from: width * 0.5 + (x - width * 0.5) * 0.66,
      birth: performance.now(),
      soft,
      ascent: soft ? 0.95 : 0.62,
      intensity: soft ? 0.55 : 1,
      radius: reduced.matches
        ? Math.min(width * 0.25, height * 0.115)
        : Math.min(width * 0.32, height * 0.175) * random(0.78, 1.12) * (soft ? 0.57 : 1),
      sparks: Array.from({ length: soft ? 48 : 94 }, (_, i) => {
        const a = i * 2.4 + random(-0.05, 0.05),
          r = Math.sqrt(1 - Math.random() ** 2) * random(0.83, 1.07);
        return { dx: r * Math.cos(a), dy: r * Math.sin(a), life: random(0.88, 1.76), phase: random(0, tau) };
      }),
    });
    request();
  }
  function reflection(x, alpha, t) {
    sky.fillStyle = '#ffb876';
    for (const [d, off, phase] of ripples) {
      const w = (1 + d * 13) * (0.64 + Math.cos(t * 0.002 + phase) * 0.35);
      sky.globalAlpha = (1 - d * 0.6) * alpha * (0.5 + 0.5 * Math.sin(t * 0.004 + phase));
      sky.fillRect(
        x + off * width * (0.035 + 0.19 * d) + Math.sin(phase + t * 0.0018) * 5,
        height * (0.804 + 0.193 * d),
        w,
        1.1 + d
      );
    }
  }
  function glow(x, y, r, alpha) {
    const g = sky.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, '#fff8cc');
    g.addColorStop(0.09, '#ffcd7f');
    g.addColorStop(1, '#ff873000');
    sky.globalAlpha = alpha;
    sky.fillStyle = g;
    sky.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function drawSky(t) {
    sky.clearRect(0, 0, width, height);
    sky.globalCompositeOperation = 'lighter';
    sky.fillStyle = '#ffefdc';
    for (const [x, y, r, p] of stars) {
      sky.globalAlpha = 0.36 + 0.22 * Math.sin(p + t * 0.0015);
      sky.fillRect(x * width, y * height, r, r);
    }
    reflection(0.33 * width, 0.2, t);
    for (const shell of shells) {
      const { x, y, radius, from, sparks, ascent, intensity } = shell;
      const age = (t - shell.birth) / 1000;
      if (age < 0) continue;
      const a = age - ascent;
      if (a < 0 && !reduced.matches) {
        for (let i = 0; i < 32; i++) {
          const d = (age - i * 0.006) / ascent;
          if (d < 0) break;
          const px = from + (x - from) * d,
            py = height * 0.8 + (y - height * 0.8) * (1 - (1 - d) ** 1.57);
          if (!i) glow(px, py, 8, 0.97 * intensity);
          sky.globalAlpha = (1 - i / 32) ** 2 * intensity;
          sky.fillStyle = '#ffcc7a';
          sky.fillRect(px + random(-1.3, 1.3), py, 1.3, 3);
        }
        continue;
      }
      if (!shell.burst) {
        shell.burst = true;
        if (!shell.soft) audio.play('firework');
      }
      const s = reduced.matches ? 0.45 : a;
      glow(x, y, radius * 0.92, Math.exp(-s * 4) * 0.45 * intensity);
      reflection(x, Math.exp(-s * 1.8) * 0.78 * intensity, t);
      const travel = 1 - Math.exp(-2.9 * s);
      const tail = 1 - Math.exp(-2.9 * Math.max(0, s - 0.086));
      sky.lineCap = 'round';
      sky.strokeStyle = '#ffb13f';
      sky.fillStyle = '#fff8ca';
      for (const p of sparks) {
        if (s > p.life) continue;
        const dx = p.dx * radius,
          dy = p.dy * radius;
        const drop = radius * 0.23 * s * s;
        const px = x + dx * travel,
          py = y + dy * travel + drop;
        const alpha = intensity * Math.min(1, (p.life - s) * 1.75) * (0.77 + 0.23 * Math.sin(p.phase + 28 * s));
        sky.globalAlpha = alpha;
        sky.lineWidth = 1.3;
        sky.beginPath();
        sky.moveTo(x + dx * tail, y + dy * tail + drop * 0.91);
        sky.lineTo(px, py);
        sky.stroke();
        sky.fillRect(px - 0.85, py - 0.85, 1.8, 1.8);
        if (p.phase > 2) {
          sky.globalAlpha = alpha * 0.15;
          sky.fillRect(px - 2, py - 2, 4, 4);
        }
        if (p.phase > 3.2) {
          sky.globalAlpha = alpha * 0.67;
          for (let k = 1; k < 8; k++) {
            const u = Math.max(0, s - 0.035 * k),
              v = 1 - Math.exp(-2.9 * u);
            sky.fillRect(x + dx * v, y + dy * v + radius * 0.23 * u * u, 1, 1);
          }
        }
      }
    }
    shells = shells.filter((s) => t - s.birth < (s.ascent + 1.77) * 1000);
    sky.globalAlpha = 1;
  }
  function draw(t) {
    frame = 0;
    if (t - last < 30 && !reduced.matches) {
      request();
      return;
    }
    if (paper.length) drawPaper(Math.min(0.05, (t - last) * 0.001));
    if (sea) drawSky(t);
    last = t;
    if (paper.length || (sea && !reduced.matches)) request();
  }
  return { reset, scatter, launch };
}
