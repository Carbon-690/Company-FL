'use strict';

// Cut paper, glass and icing. All dimensions below are in the SVG's local coordinates.
const decor = (() => {
  const svg = (viewBox, body) =>
    `<svg viewBox="${viewBox}" aria-hidden="true" focusable="false">${body}</svg>`;
  const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');
  const path = (d, fill, attrs = '') => `<path d="${d}" fill="${fill}" ${attrs}/>`;
  const palette = ['#ff526b', '#ffb82f', '#9082ee', '#31c0ab', '#ff82ac'];
  const heart = 'M0 12 C-3 9 -18 -1 -12 -9 C-9 -13 -3 -13 0 -7 C4 -13 10 -13 13 -8 C17 -1 5 9 0 12Z';
  const twinkle = 'M0 -16 Q2 -2 12 0 Q2 2 0 16 Q-2 2 -12 0 Q-2 -2 0 -16Z';
  const starPath =
    'M60 9 C71 9 74 30 82 34 C91 39 111 34 112 47 C114 58 97 65 94 73 C91 82 102 100 91 106 C82 112 69 98 60 98 C50 98 38 112 29 106 C18 100 29 82 26 73 C23 65 6 58 8 47 C9 34 29 39 38 34 C46 30 49 9 60 9Z';

  function star(id, hat = false) {
    return svg(
      '0 0 120 116',
      `
      <defs>
        <radialGradient id="${id}sun" cx=".37" cy=".32" r=".68">
          <stop stop-color="#fff39c"/><stop offset=".62" stop-color="#ffdb50"/>
          <stop offset=".9" stop-color="#ffb52b"/><stop offset="1" stop-color="#fc9222"/>
        </radialGradient>
      </defs>
      ${path(starPath, `url(#${id}sun)`, 'stroke="#ffb225" stroke-width=".8"')}
      <path d="M14 50Q14 43 28 43M49 27Q57 11 63 17" fill="none" stroke="#fff8c4" stroke-width="4" stroke-linecap="round"/>
      <ellipse cx="34" cy="72" rx="8.3" ry="5.3" fill="#ff8b70"/>
      <ellipse cx="86" cy="72" rx="8.3" ry="5.3" fill="#ff8b70"/>
      <g class="eyes">
        ${[41, 79].map((x) => `<ellipse cx="${x}" cy="60" rx="4.3" ry="6.1" fill="#4f2c38"/><circle cx="${x - 1}" cy="57.5" r="1.4" fill="#fff"/>`).join('')}
      </g>
      <g stroke="#502736" stroke-width="3" fill="none" stroke-linecap="round">
        <path class="sleep" d="M35 60q6 7 12 0m26 0q6 7 12 0"/>
        <path d="M54 68 C55 75 65 75 66 68"/>
      </g>
      ${
        hat
          ? `<g transform="rotate(18 74 10)">
        <path d="M51 24L67 -17L89 19Q73 30 51 24" fill="#fa597c"/>
        <path d="M55 14L58 6L78 1L81 7ZM52 22L85 13L88 18L61 26Z" fill="#ffe7be"/>
        <circle cx="67" cy="-17" r="6.5" fill="#77dbc4"/></g>`
          : ''
      }
    `
    );
  }
  function seal() {
    // A ridged edge around the raised heart.
    return svg(
      '-50 -50 100 100',
      `
      <defs>
        <linearGradient id="wax" x2=".45" y2="1">
          <stop stop-color="#ff8291"/><stop offset=".5" stop-color="#f52c52"/><stop offset=".92" stop-color="#d5113d"/><stop offset="1" stop-color="#ff4360"/>
        </linearGradient>
        <linearGradient id="candy" x2=".26" y2="1">
          <stop stop-color="#fffef1"/><stop offset=".7" stop-color="#ffe4ce"/><stop offset="1" stop-color="#ffbeac"/>
        </linearGradient>
      </defs>
      <g fill="url(#wax)">
        <circle r="42"/>
        ${repeat(18, (i) => `<circle transform="rotate(${20 * i})" cy="-37" r="9" fill="#ed2f51"/>`)}
        <circle r="44"/>
        <circle r="37" stroke="#f66671" stroke-width="1.4"/>
        <circle r="34" stroke="#c2163e" stroke-width="1.1" transform="rotate(162)"/>
      </g>
      <path d="M-37 -18Q-31 -33 -15 -38" stroke="#ffb0ac" stroke-width="3" stroke-linecap="round" fill="none"/>
      <g transform="translate(0 3) rotate(-8) scale(1.64)">${path(heart, '#ae1732')}
      ${path(heart, 'url(#candy)', 'transform="translate(0 -2)"')}</g>
    `
    );
  }

  function pennants(side) {
    const flags = repeat(7, (i) => {
      const t = (i + 0.5) / 7;
      const x = -35 + 590 * t;
      const y = 28 + 336 * t - 449 * t * t;
      const angle = (Math.atan((336 - 898 * t) / 590) * 180) / Math.PI;
      const color = palette[(i + side * 2) % 5];
      return `<g transform="translate(${x} ${y}) rotate(${angle})">
        <path d="M-40 -1 L40 -1 L3 78 Q0 84 -3 78Z" fill="${color}"/>
        <path d="M-40 -1 L40 -1 L3 78 Q0 84 -3 78Z" fill="url(#print${side}${i % 3})"/>
        <path d="M-39 1H39" stroke="#fff8df" stroke-opacity=".7" stroke-width="3"/>
        <path d="M-36 7H36" stroke="#842230" stroke-opacity=".12" stroke-width="2"/>
      </g>`;
    });
    return svg(
      '0 0 555 185',
      `
      <defs>
        <pattern id="print${side}0" width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="6" cy="6" r="3.7" fill="#fffbe0"/><circle cx="18" cy="18" r="3.7" fill="#fffbe0"/></pattern>
        <pattern id="print${side}1" width="18" height="18" patternTransform="rotate(34)" patternUnits="userSpaceOnUse">
          <rect width="8" height="19" fill="#fff7d9" opacity=".86"/></pattern>
        <linearGradient id="print${side}2"><stop stop-color="#d04545" stop-opacity=".22"/>
          <stop offset=".4" stop-color="#fffdd5" stop-opacity=".27"/>
          <stop offset="1" stop-color="#9c4113" stop-opacity=".1"/></linearGradient>
      </defs>
      <path d="M-35 28Q260 196 555 -85" fill="none" stroke="#bf845d" stroke-width="3.5"/>
      ${flags}`
    );
  }

  function lights(side) {
    return svg(
      '0 0 720 100',
      `
      <defs><radialGradient id="lamp${side}">
        <stop stop-color="#fffacc"/><stop offset="0.3" stop-color="#ffbe46" stop-opacity=".61"/>
        <stop offset="1" stop-color="#ffce64" stop-opacity="0"/>
      </radialGradient></defs>
      <path d="M-8 0Q360 141 728 0" fill="none" stroke="currentColor" stroke-width="1.4"/>
      ${repeat(17, (i) => {
        const t = (i + 0.5) / 17;
        return `<g style="--lag:${Math.abs(8 - i) * 0.045}s" transform="translate(${-8 + 736 * t} ${282 * t * (1 - t)})">
          <path d="M0 0v9" stroke="currentColor" stroke-width="1.5"/>
          <rect x="-2.7" y="8" width="5.4" height="5" rx="1.5" fill="currentColor"/>
          <circle cy="18" r="19" fill="url(#lamp${side})"/>
          <ellipse cy="18" rx="4.8" ry="6.8"/>
        </g>`;
      })}`
    );
  }

  const shades = [
    ['#ffadb2', '#ff5779', '#de1d52', '#ff7a86'],
    ['#fff299', '#ffc838', '#ee8721', '#ffd76e'],
    ['#e6cdff', '#b394ff', '#8864dc', '#c4b1ff'],
    ['#abf6df', '#46d8c4', '#1ba6ac', '#87e7de'],
    ['#ffc6d9', '#ff87b3', '#ef477d', '#ffb4d5']
  ];
  function balloon(i, color) {
    const [light, mid, dark, rim] = shades[color];
    const id = 'rubber' + i;
    return svg(
      '0 0 152 196',
      `
      <defs>
        <radialGradient id="${id}" cx=".35" cy=".28" r=".74">
          <stop stop-color="${light}"/><stop offset=".48" stop-color="${mid}"/>
          <stop offset=".86" stop-color="${dark}"/><stop offset=".98" stop-color="${rim}"/><stop offset="1" stop-color="${mid}"/>
        </radialGradient>
        <linearGradient id="${id}light" x2="0" y2="1">
          <stop stop-color="white" stop-opacity=".89"/><stop offset="1" stop-color="white" stop-opacity=".06"/>
        </linearGradient>
      </defs>
      <path d="M76 185Q64 214 86 246T77 315Q58 347 70 378T84 479T82 720" stroke="#a46d55" stroke-width="1.3" opacity=".6" fill="none"/>
      <path d="M76 181L68 193Q76 196 84 193Z" fill="${dark}"/>
      <path d="M76 184C59 184 4 135 4 79C4 33 33 4 76 4C119 4 148 33 148 79C148 135 92 184 76 184" fill="url(#${id})"/>
      <path d="M12 95Q10 36 51 18Q-1 36 12 95M142 95Q133 142 100 163Q135 134 142 95" fill="white" opacity=".57"/>
      <ellipse cx="42" cy="46" rx="12" ry="24" transform="rotate(38 42 46)" fill="url(#${id}light)"/>
      <circle cx="68" cy="23" r="4.8" fill="white" opacity=".8"/>
      <path d="M71 184q5 2 10 0" fill="none" stroke="${dark}" stroke-width="4" stroke-linecap="round"/>`
    );
  }

  function scraps() {
    const points = [
      [4, 29, 0],
      [14, 32, 1],
      [25, 28, 4],
      [37, 9, 3],
      [69, 14, 1],
      [78, 29, 2],
      [91, 27, 0],
      [97, 43, 1],
      [18, 52, 2],
      [29, 47, 1],
      [25, 69, 3],
      [24, 81, 2],
      [73, 66, 0],
      [78, 53, 1],
      [81, 73, 4],
      [96, 82, 0],
      [14, 90, 3],
      [31, 93, 0],
      [58, 91, 1],
      [73, 87, 2],
      [87, 96, 1],
      [6, 10, 1],
      [50, 6, 0],
      [73, 43, 3],
      [11, 69, 1],
      [22, 84, 4],
      [91, 15, 4],
      [71, 32, 0],
      [42, 94, 1],
      [84, 39, 3],
      [28, 63, 0],
      [4, 93, 2]
    ];
    const shapes = [
      path('M-6 -8L6 -8L5 9L-5 8Z', 'currentColor'),
      path(twinkle, 'currentColor'),
      '<circle r="6" fill="currentColor"/>',
      '<path d="M-7 -7Q-9 3 5 7" stroke-width="6" fill="none" stroke="currentColor"/>'
    ];
    return (
      points
        .map(
          ([x, y, c], i) =>
            `<i class="${y > 21 && y < 80 ? 'wide' : ''}" style="left:${x}%;top:${y}%;color:${palette[c]};--rot:${i * 51}deg;--delay:-${i * 0.71}s">${svg('-15 -16 30 32', shapes[i % 4])}</i>`
        )
        .join('') +
      [0, 1, 2, 3]
        .map(
          (i) =>
            `<i class="streamer">${svg(
              '0 0 65 110',
              `
        <path d="M7 3C10 35 65 43 56 23S-4 41 23 65 68 55 51 56 18 84 39 105" stroke="currentColor" stroke-width="8" fill="none"/>
        <path d="M32 31C46 37 62 36 56 23M32 71C48 78 62 63 55 57" stroke="#8e274e" stroke-opacity=".35" stroke-width="8" fill="none"/>`
            )}</i>`
        )
        .join('')
    );
  }

  const arrow = svg('0 0 24 24', '<path d="M4 12h16m-7-7 7 7-7 7"/>');
  const curl = svg(
    '0 0 94 57',
    '<path d="M4 50C45 60 63 29 48 28S38 57 69 36Q80 29 84 8M69 18L85 5 90 23" />'
  );
  const rays = svg('0 0 34 32', '<path d="M4 16L10 3 M13 20L26 10 M18 27L31 25" />');
  const flourish = svg(
    '0 0 96 96',
    `${path(twinkle, '#ffb224', 'transform="translate(31 48) scale(1.55)"')}${path(twinkle, '#ffab24', 'transform="translate(61 26) scale(.85)"')}${path(twinkle, '#ffb224', 'transform="translate(57 74) scale(.55)"')}`
  );

  const candleX = [124, 195, 265, 336];
  const shift = 44;
  function candle(i) {
    const x = candleX[i],
      y = i === 0 || i === 3 ? 20 : 0;
    const color = [palette[2], palette[0], palette[3], palette[1]][i];
    return `<g transform="translate(${x} ${y})">
      <ellipse cy="111" rx="14" ry="5" fill="#ad444c" opacity=".24"/>
      <rect x="-9" y="42" width="18" height="70" rx="5" fill="${color}"/>
      <g clip-path="url(#waxStick)">
        ${repeat(5, (j) => path(`M-10 ${j * 17 + 50}l20 -12v8l-20 12z`, '#fffbeb'))}
        <rect x="-9" y="42" width="18" height="70" fill="url(#round)"/>
      </g>
      <ellipse cy="43" rx="9" ry="3" fill="#fff7dc"/>
      <path d="M0 43q3 -8 -2 -12" fill="none" stroke="#823649" stroke-width="2.6"/>
      <g class="fire" style="--delay:-${i * 0.28}s">
        <circle cy="26" r="51" fill="url(#halo)"/>
        <path d="M0 0Q-23 38 0 38Q22 37 0 0" fill="url(#flame)"/>
        <path d="M0 15Q-11 36 0 37Q11 37 0 15" fill="#fffde4"/>
      </g>
      <path class="smoke" d="M0 34q12 -9 1 -19t0 -21" fill="none" stroke="#fff4e3" stroke-width="4" stroke-linecap="round"/>
    </g>`;
  }

  function cake() {
    const drip = repeat(11, (i) => {
      const x = 230 - 157 * Math.cos((Math.PI * (i + 0.5)) / 11);
      const w = 8 + 8 * Math.sin((Math.PI * (i + 0.5)) / 11);
      const y = 141 + 45 * Math.sin((Math.PI * (i + 0.5)) / 11);
      const h = [35, 53, 41, 61, 44, 54, 40, 63, 44, 56, 39][i];
      return `<rect x="${x - w * 0.67}" y="${y - 15}" width="${w * 1.34}" height="${h}" rx="${w * 0.67}"/>`;
    });
    const cherries = [
      [94, 111],
      [155, 88],
      [305, 88],
      [366, 111],
      [144, 146],
      [316, 146]
    ];
    const rosette = `<path d="M-19 0Q-26 -8 -14 -15Q-13 -21 -5 -24Q2 -25 2 -33Q15 -30 14 -16Q28 -7 19 0Q6 10 -19 0" fill="url(#cream)"/>
      <path d="M-14 0Q-18 -6 -7 -12T4 -27M0 3Q-5 -3 6 -9T13 -17M11 2Q10 -3 18 -7" fill="none" stroke="#fffbf0" stroke-width="4" stroke-linecap="round"/>`;
    const tier = `
      <path d="M73 130H387V262A157 46 0 0 1 73 262Z" fill="url(#sponge)"/>
      ${[228, 178]
        .map(
          (y) =>
            path(`M73 ${y}a157 46 0 0 0 314 0v22a157 46 0 0 1 -314 0Z`, 'url(#cream)') +
            path(`M73 ${y - 4}a157 46 0 0 0 314 0v6a157 46 0 0 1 -314 0Z`, '#e95858')
        )
        .join('')}
      ${repeat(52, (i) => {
        const a = (i * 2.38) % Math.PI,
          x = 230 - 153 * Math.cos(a),
          y = 46 * Math.sin(a) + (i % 2 ? 208 : 257) + 6 * Math.sin(i * 41);
        return `<ellipse cx="${x}" cy="${y}" rx="${1 + (i % 3)}" ry="1.8" fill="#be541f" opacity=".22"/>`;
      })}
      <g fill="#b42942" opacity=".23" transform="translate(0 4)">${drip}</g>
      <g fill="#f66e8e">${drip}<path d="M68 131h324v19a162 48 0 0 1 -324 0Z"/></g>
      <path d="M68 131h324v20a162 48 0 0 1 -324 0Z" fill="url(#round)"/>
      <ellipse cx="230" cy="131" rx="162" ry="50" fill="url(#icing)"/>
      <path d="M75 133C91 189 360 193 384 135" fill="none" stroke="#ffd1cb" stroke-width="3.5" stroke-linecap="round"/>
      ${repeat(43, (i) => {
        const a = i * 2.4,
          x = 230 + Math.sin(a) * Math.sqrt(i / 43) * 144,
          y = 134 + Math.cos(a) * Math.sqrt(i / 43) * 40;
        return `<rect x="-4.4" y="-2" width="9" height="4.2" rx="2" fill="${[...palette, '#fffde6'][i % 6]}" transform="translate(${x} ${y}) rotate(${i * 67})"/>`;
      })}
      ${repeat(21, (i) => `<g transform="translate(${230 - 152 * Math.cos((i * Math.PI) / 20)} ${266 + 44 * Math.sin((i * Math.PI) / 20)}) scale(.56)">${rosette}</g>`)}
      ${cherries
        .map(
          ([x, y], i) => `<g transform="translate(${x} ${y})">
        <ellipse rx="22" ry="8" fill="#c42c4c" opacity=".27"/>${rosette}
        <g transform="translate(0 -27) rotate(${i % 2 ? 12 : -12})">
          <path d="M0 -5Q-3 -25 14 -34" fill="none" stroke="#664335" stroke-width="2.6" stroke-linecap="round"/>
          <circle r="15" fill="url(#cherry)"/>
          <ellipse cx="-6" cy="-7" rx="5" ry="2.7" fill="#ffe4d7" transform="rotate(-28 -6 -7)"/>
        </g></g>`
        )
        .join('')}
      ${[191, 269].map((x) => `<g transform="translate(${x} 166) scale(.92)">${rosette}</g>`).join('')}
    `;
    return svg(
      '0 0 460 388',
      `
      <defs>
        <linearGradient id="round"><stop stop-color="#994137" stop-opacity=".3"/><stop offset=".26" stop-color="#ffecd7" stop-opacity=".3"/><stop offset=".64" stop-color="#ffdbbf" stop-opacity="0"/><stop offset="1" stop-color="#97263d" stop-opacity=".38"/></linearGradient>
        <linearGradient id="sponge"><stop stop-color="#e98842"/><stop offset=".21" stop-color="#ffc665"/><stop offset=".6" stop-color="#ffd384"/><stop offset="1" stop-color="#de743f"/></linearGradient>
        <linearGradient id="icing" x2=".2" y2="1"><stop stop-color="#ffd6cf"/><stop offset="1" stop-color="#ff8daa"/></linearGradient>
        <linearGradient id="cream"><stop stop-color="#ffcca8"/><stop offset=".38" stop-color="#fff9dc"/><stop offset=".7" stop-color="#fff5d8"/><stop offset="1" stop-color="#f7bb8c"/></linearGradient>
        <linearGradient id="plate"><stop stop-color="#2aa6a0"/><stop offset=".29" stop-color="#9af6d6"/><stop offset=".5" stop-color="#6fdabd"/><stop offset=".94" stop-color="#26909d"/><stop offset="1" stop-color="#5ac5b2"/></linearGradient>
        <radialGradient id="cherry" cx=".27" cy=".21" r=".84"><stop stop-color="#ff7b67"/><stop offset=".6" stop-color="#fd2046"/><stop offset="1" stop-color="#bb1434"/></radialGradient>
        <radialGradient id="halo"><stop stop-color="#ffef8e" stop-opacity=".8"/><stop offset="1" stop-color="#ffc241" stop-opacity="0"/></radialGradient>
        <linearGradient id="flame" x2=".2" y2="1"><stop stop-color="#ff6620"/><stop offset="1" stop-color="#ffdc31"/></linearGradient>
        <clipPath id="waxStick"><rect x="-9" y="42" width="18" height="70" rx="5"/></clipPath>
        <clipPath id="leftPiece"><rect width="230.4" height="340"/></clipPath>
        <clipPath id="rightPiece"><rect x="230" width="230" height="340"/></clipPath>
        <g id="tier">${tier}</g>
        <g id="layers">
          <path d="M230 176L259 154V288L230 310Z" fill="#f4a653"/>
          ${[0, 49, 99].map((y) => path(`M230 ${173 + y}l29 -22v21l-29 22Z`, '#ffe7ba') + path(`M230 ${192 + y}l29 -22v7l-29 22Z`, '#d94254')).join('')}
          <path d="M230 84L259 154L230 180Z" fill="#ff90aa"/>
          <path d="M230 84L259 154V288L230 310Z" fill="#943725" opacity=".18"/>
        </g>
      </defs>
      <path d="M125 365C131 340 203 366 200 300H260C257 366 329 340 335 365Q337 390 230 387Q123 390 125 365" fill="url(#plate)"/>
      <path d="M125 365C125 394 335 394 335 365" fill="none" stroke="#16768a" stroke-width="3"/>
      <path d="M11 265A219 66 0 0 1 449 265V276A219 66 0 0 1 11 276Z" fill="url(#plate)"/>
      <ellipse cx="230" cy="265" rx="219" ry="65" fill="#bbffe5" stroke="#edfff2" stroke-width="4"/>
      <ellipse cx="230" cy="267" rx="197" ry="52" fill="#61b8a7"/>
      ${['left', 'right']
        .map(
          (side, i) => `<g class="piece ${side}">
        <use href="#layers" class="inside" transform="${i ? 'translate(460) scale(-1 1)' : ''}"/>
        <use href="#tier" clip-path="url(#${side}Piece)"/>
        ${candle(2 * i)}${candle(2 * i + 1)}
      </g>`
        )
        .join('')}
      <path class="cut-line" stroke-dasharray="5 8" d="M230 73V310" stroke="#a81e49" stroke-width="3.5" stroke-linecap="round"/>
      <path class="cut-move" d="M230 73V310" stroke="#fffce4" stroke-width="5" stroke-linecap="round"/>
    `
    );
  }

  return {
    star,
    seal,
    pennants,
    lights,
    balloon,
    scraps,
    arrow,
    curl,
    rays,
    flourish,
    cake,
    candleX,
    shift,
    palette
  };
})();
