'use strict';
const decor = (() => {
  const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
  const arrow = '<svg aria-hidden="true" viewBox="0 0 26 18"><path d="M1 9h23m-7-7 7 7-7 7"/></svg>';
  const stars = (n) =>
    repeat(n, (i) => {
      const s = ((i * 3.51) % 2.2) + 0.75;
      return `<i style="width:${s}px;left:${(i * 38.197 + 3) % 100}%;top:${(i * i * 15.21 + 7) % 98}%;animation-delay:-${i * 0.46}s"></i>`;
    });

  // A cut-metal pendant with polished facets, suspended from a jump ring.
  const charm = `<svg viewBox="-80 -90 160 180" aria-hidden="true">
    <defs>
      <linearGradient id="gold" x2=".7" y2=".95">
        <stop stop-color="#d48a33"/><stop offset=".26" stop-color="#fff0a6"/>
        <stop offset=".52" stop-color="#b86e20"/><stop offset=".78" stop-color="#ffe49f"/><stop offset="1" stop-color="#a0470d"/>
      </linearGradient>
      <radialGradient id="amber" cx=".27" cy=".18" r=".85">
        <stop stop-color="#fffde7"/><stop offset=".21" stop-color="#ffdd8d"/>
        <stop offset=".74" stop-color="#eaa533"/><stop offset=".91" stop-color="#a9561c"/><stop offset="1" stop-color="#ffdc8a"/>
      </radialGradient>
      <radialGradient id="shine"><stop stop-color="#fffbe1"/><stop offset="1" stop-color="#ffbf47" stop-opacity="0"/></radialGradient>
    </defs>
    <g stroke="url(#gold)" fill="none"><ellipse cy="-76" rx="6" ry="9" stroke-width="2.6"/><ellipse cy="-83" rx="2" ry="5" stroke-width="1.8"/></g>
    ${repeat(8, (i) => {
      const l = [69, 45, 56, 45, 78, 45, 56, 45][i];
      return `<g transform="rotate(${i * 45})">
        <path d="M-8 -20L0 -${l} 8 -20 0 0Z" fill="url(#gold)" stroke="#ffdf95" stroke-width=".9"/>
        <path d="M0 -${l} 8 -20 0 0" fill="${i % 2 ? '#9e5319' : '#cb8027'}" opacity=".82"/>
        <path d="M0 -${l - 1}V0L-8 -20Z" fill="${i === 5 || i === 1 ? '#ffdb86' : '#fff6bf'}" opacity=".82"/>
        <path d="M-6 -20 0 -${l - 9}V-14" stroke="#fffad7" stroke-width=".85" fill="none"/>
        <circle cy="-${l}" r="1.25" fill="#ffde93"/>
        <g transform="rotate(22.5)" fill="url(#amber)"><circle cy="-25" r="2"/><circle cy="-31" r="1.25"/></g>
      </g>`;
    })}
    <circle r="20" fill="url(#gold)" stroke="#fff6bd"/>
    <circle r="16" fill="url(#amber)" stroke="#a97030" stroke-width="1.5"/>
    <circle r="11" fill="#fff5be"/><circle r="25" fill="url(#shine)"/>
    <g class="glint" fill="#fff"><path d="M0 -55Q2 -2 39 0Q2 2 0 55Q-2 2 -39 0Q-2 -2 0 -55"/></g>
  </svg>`;
  // Strings follow quadratic arcs. Each bulb switches on after its neighbour.
  function lights(id) {
    const count = Math.max(12, Math.round(window.innerWidth / 34));
    const [a, b, c] = id ? [72, 175, -78] : [-46, 198, 25];
    const arc = (t) => (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c;
    return `<div class="strand"><svg width="100%" height="100%" viewBox="0 0 1000 120" preserveAspectRatio="none">
      <path d="M0 ${a}Q500 ${b} 1000 ${c}" stroke="#bb8548" stroke-width="1.1" vector-effect="non-scaling-stroke" fill="none"/></svg>
      ${repeat(count, (i) => {
        const t = (i + 0.5) / count;
        return `<b style="left:${t * 100}%;top:${arc(t) / 1.2}%;--lag:${Math.abs(0.5 - t) * 1.4 + id * 0.16}s;--angle:${14 * Math.sin(i * 77)}deg;--phase:-${i * 0.7}s"></b>`;
      })}</div>`;
  }

  const colors = [
    ['#fffbe3', '#fdd897', '#cb8a42', '#663014', '#ffc67d'],
    ['#fff3d9', '#ffceb0', '#cd7163', '#77292b', '#ffab8c'],
    ['#fff9df', '#f5d4ae', '#c5875f', '#814931', '#ffe1ae'],
  ];
  function balloon(i) {
    const metal = colors[i % 3],
      id = 'foil' + i;
    return `<svg viewBox="0 0 150 194" aria-hidden="true">
      <defs>
        <radialGradient id="${id}" cx=".41" cy=".35" r=".69" fx=".25" fy=".21">
          ${metal.map((hex, n) => `<stop offset="${[0, 0.28, 0.53, 0.82, 1][n]}" stop-color="${hex}"/>`).join('')}
        </radialGradient>
        <linearGradient id="${id}reflect" x2=".35" y2=".94">
          <stop stop-color="#fffef7"/><stop offset=".4" stop-color="#fff" stop-opacity=".3"/>
          <stop offset=".48" stop-color="#5d0a00" stop-opacity=".25"/><stop offset=".6" stop-color="#ffcca0" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <path d="M76 178Q80 184 85 188Q75 193 68 188L74 178" fill="url(#${id})"/>
      <path d="M76 179C47 179 3 120 3 77C3 35 30 4 75 4C119 4 147 36 147 78C147 121 106 179 76 179" fill="url(#${id})" stroke="${metal[4]}" stroke-width=".7"/>
      <path d="M12 92C6 42 31 14 70 9C110 5 141 34 141 80Q87 58 12 92" fill="url(#${id}reflect)" opacity=".5"/>
      <g fill="#fff8e1">
        <path d="M19 63Q27 28 61 21Q45 27 35 48Z" opacity=".59"/>
        <path d="M36 48Q48 24 67 23L59 42Z" opacity=".48"/>
        <path d="M9 78Q8 27 62 10Q12 31 9 78" opacity=".78"/>
        <path d="M139 61Q154 116 96 163Q140 120 139 61" opacity=".51"/>
        <ellipse rx="2.8" ry="6.4" cx="17" cy="71" opacity=".94"/>
        <ellipse rx="1.8" ry="3" cx="113" cy="34" opacity=".86"/>
      </g>
      <path d="M11 91Q39 153 65 164Q29 143 11 91" fill="${metal[4]}" opacity=".57"/>
      <path d="M71 181q4 2 10 0" stroke="#ffde9f" stroke-width="2" fill="none"/>
    </svg><svg class="thread" viewBox="0 0 60 330" aria-hidden="true">
      <path d="M30 1C-13 62 78 131 39 185S34 286 55 328" fill="none" stroke="${metal[1]}" stroke-width="1" />
      <path d="M30 1Q68 44 32 69Q2 90 37 117Q2 94 27 66Q61 36 30 1" fill="${metal[2]}"/>
    </svg>`;
  }
  return { arrow, charm, balloon, lights, stars };
})();
