// A single-tier, hand-piped cake. The sugar border, frosting and sponge on
// the slice all share the same two radial cuts and travel out together.
const patisserie = (() => {
  const cx = 209,
    cy = 187,
    rx = 151,
    ry = 47,
    depth = 106;
  const wicks = [
    [119, 76, 187],
    [181, 54, 172],
    [243, 63, 170],
    [305, 75, 185],
  ];
  const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
  const round = (n) => Math.round(n * 100) / 100;
  const ring = (angle, dy = 0, inset = 0) => {
    const a = (angle * Math.PI) / 180;
    return [round(cx + (rx - inset) * Math.cos(a)), round(cy + dy + (ry - inset * 0.31) * Math.sin(a))];
  };
  const a = 72,
    b = 12;

  // Keep the ids local to the dessert, including inside the portable file.
  const fill = (id) => 'url(#pastry-' + id + ')';
  function gradient(id, colors, direction = '') {
    const tag = direction.startsWith('cx') ? 'radialGradient' : 'linearGradient';
    const stops = colors.split(' ');
    return (
      '<' +
      tag +
      ' id="pastry-' +
      id +
      '" ' +
      direction +
      '>' +
      stops
        .map((color, i) => {
          const [hex, alpha = 1, pos = i / (stops.length - 1)] = color.split('/');
          return `<stop offset="${pos}" stop-color="#${hex}" stop-opacity="${alpha}"/>`;
        })
        .join('') +
      '</' +
      tag +
      '>'
    );
  }
  const down = 'x2="0" y2="1"';
  const lighting = [
    gradient('shade', '270d0c/.92 36110b/.7/.64 421707/0', 'cx=".5" cy=".5" r=".5"'),
    gradient('plate', 'b27550 edcead/1/.13 fff4dd/1/.33 f4e8d6 d2a080/1/.9 975131'),
    gradient('rim', 'ce945b fff4be/1/.11 a5693c fdf2c0 a75a36/1/.77 ffe3a3 975521'),
    gradient('china', '805541 27100c/0/.65 fff6db/.7/.88 f0dbc6 bd8860', 'cx=".49" cy=".51" r=".58"'),
    gradient('frost', 'a34e47 e99586/1/.12 f7b8a3/1/.25 f8bfad/1/.4 e99c8c/1/.7 ae544f/1/.94 d78369'),
    gradient(
      'top',
      'fff6dd ffe2c1/1/.46 ffc5a8/1/.84 ed937e',
      'cx="188" cy="187" r="178" gradientUnits="userSpaceOnUse" gradientTransform="translate(0 129) scale(1 .31)"'
    ),
    gradient('sideLight', '8b3828/.62 9e4027/0/.16 fffdd3/.06/.53 82311f/.23/.91 792817/.65', down),
    gradient('petal', 'fff1d7 ffb49c/1/.48 e2796c/1/.8 b95351', 'cx=".32" cy=".29" r=".76"'),
    gradient('rose', 'fff1ce ffae97/1/.24 dc7267 a33e41', 'x1=".23" y1="0" x2=".6" y2="1"'),
    gradient('leaf', '987b42 737039/1/.42 4d5127/1/.5 364324', down),
    gradient('pearl', 'fffdda fff4b0/1/.16 d1943a/1/.42 874921/1/.79 f3c569', 'cx=".36" cy=".3" r=".76"'),
    gradient('berry', 'ff9081 d02e37/1/.32 7b0e1e/1/.78 460f1a', 'cx=".32" cy=".28" r=".68"'),
    gradient('cream', 'fffce8 ffeacb/1/.37 e9a480/1/.77 954030', 'cx=".4" cy=".15" r=".88"'),
    gradient('sponge', 'e2a55f f3b776 f8ca83 de8c50 a04f2b', down),
    gradient('jam', 'ffedbf ec9e80/1/.37 a42e34/1/.47 b23c35/1/.7 f9cfa8/1/.81 f6dfa6', down),
    gradient('inside', '431311/.94 571a0f/.56 8d391c/.21'),
    gradient('wax', '9e5343 ffb483/1/.17 ffe7c5/1/.42 e09573/1/.85 ad6355'),
    gradient('litWax', 'fff6cd ffee90/.53/.27 ff9238/0', down),
    gradient('aura', 'fffaa1/.92 ffa249/.37/.25 ff8321/.1/.61 ff6a00/0', 'cx=".5" cy=".5" r=".5"'),
    gradient('flame', 'ffab40 ffe892/1/.27 fffdd7/1/.68 f4b67d/.94/.87 7677a5/.65', down),
  ].join('');

  const decorations = `
    <g id="pastry-item-shell">
      <ellipse cy="3" rx="10" ry="5.7" fill="#872c27" opacity=".35"/>
      <path d="M13 4C5 4 6-7-3-8C-12-10-15 1-8 5Q-1 10 13 4" fill="${fill('cream')}"/>
      <path d="M11 4C5 5 2-1-2-3Q-7-6-11-1Q-9-7-4-6C3-6 3 3 11 4" fill="#fff8df"/>
      <path d="M10 4Q4 6-1 2Q-7-3-10 0Q-7-5-2-2C2 1 5 5 10 4" fill="#ca7852" opacity=".53"/>
      <path d="M8 5Q1 7-4 3Q-8 0-10 2Q-8-1-4 1Q1 5 8 5" fill="#ffeed0"/>
    </g>
    <g id="pastry-item-rose">
      <ellipse cy="8" rx="28" ry="12" fill="${fill('shade')}" opacity=".7"/>
      <path fill="${fill('petal')}" d="M-22 1Q-28-7-16-10Q-12-17 2-16Q12-18 17-10Q27-8 23 1Q23 13 6 14Q-9 19-18 11Q-26 9-22 1"/>
      <path fill="${fill('rose')}" d="M-17 4Q-24-11-6-11Q8-16 16-9Q24 2 9 9Q-11 16-17 4"/>
      <path fill="${fill('petal')}" d="M-14 4C-18-8 0-12 9-9C19-6 19 4 6 7Q-6 12-14 4"/>
      <path fill="${fill('rose')}" d="M-8 3Q-13-3-5-6Q5-10 11-2Q12 5-2 5Q9 1 2-3Q-3-5-8 3"/>
      <path fill="#ac4643" d="M-4 3Q-7-3-2-3Q2-3 3 0Q-3-2-4 3"/>
      <path fill="${fill('petal')}" d="M-13-5C-10 4 12 1 13 7C0 17-19 9-13-5"/>
      <path fill="${fill('rose')}" d="M-23-5C-15 6-10 6 4 9Q-14 20-23 5Z"/>
      <path fill="${fill('petal')}" d="M21-8Q24 1 9 6Q-7 9-12 13Q8 18 19 9Q27 2 21-8"/>
      <path d="M-23-5Q-15 6 4 9M-11 13Q-6 9 9 6M-11-3Q-8 0 3 3M-5-6Q3-10 9-4" stroke="#ffe0c6" stroke-width="1.25" stroke-linecap="round" fill="none" opacity=".8"/>
    </g>
    <g id="pastry-item-raspberry">
      <ellipse cy="6" rx="14" ry="6" fill="${fill('shade')}" opacity=".55"/>
      <path d="M-10 2Q-8-13 0-13Q8-13 10 2Q10 9 0 9Q-10 9-10 2" fill="#691227"/>
      ${times(4, (j) =>
        times(3 + Math.floor(j / 2), (i) => {
          const x = 5 * (i - 1 - Math.floor(j / 2) / 2);
          return `<circle cx="${x + Math.cos(j)}" cy="${j * 4.6 - 9}" r="${j === 0 ? 3 : 3.6}" fill="${fill('berry')}"/>`;
        })
      )}
    </g>
    <g id="pastry-item-leaf">
      <path d="M0 0Q4-10 29-1Q15 9 0 0" fill="${fill('leaf')}"/>
      <path d="M0 0L25-1" fill="none" stroke="#ad9a56" stroke-width=".6"/>
    </g>
    <g id="pastry-item-pearl"><circle cy=".8" r="3.8" fill="#95372a" opacity=".45"/><circle r="3.6" fill="${fill('pearl')}"/></g>
    <g id="pastry-item-crumb">
      <path d="M0 0L2-1L4 2L2 3L0 2Z" fill="#bf6537"/>
      <path d="M0 1L2-1L4 1" fill="#ffcf8a"/>
    </g>
    <pattern id="pastry-spongeCrumbs" width="31" height="19" patternUnits="userSpaceOnUse">
      ${times(23, (i) => `<ellipse cx="${(i * 23 + 7) % 31}" cy="${(i * i * 13 + i) % 19}" rx="${(i % 7) / 5 + 0.4}" ry="${(i % 4) / 4 + 0.36}" fill="${i % 2 ? '#8d3717' : '#fff5ac'}" opacity=".33"/>`)}
    </pattern>`;

  function use(id, x, y, scale = 1, rotate = 0) {
    return `<use href="#pastry-item-${id}" transform="translate(${x} ${y}) rotate(${rotate}) scale(${scale})"/>`;
  }

  function china() {
    return `
      <ellipse cx="219" cy="340" rx="211" ry="58" fill="${fill('shade')}" opacity=".6"/>
      <ellipse cx="220" cy="345" rx="138" ry="31" fill="${fill('plate')}"/>
      <path d="M28 305C28 395 412 395 412 305" fill="${fill('plate')}"/>
      <ellipse cx="220" cy="306" rx="193" ry="59" fill="${fill('plate')}" stroke="${fill('rim')}" stroke-width="2.6"/>
      <ellipse cx="220" cy="306" rx="187" ry="56" fill="${fill('china')}" stroke="#fff7dd" stroke-width="1"/>
      <ellipse cx="213" cy="302" rx="171" ry="51" fill="${fill('shade')}"/>
    `;
  }
  // Each sweep is a ridge left by the spatula. Seeded variation keeps the
  // displaced slice's pattern continuous with the sides when it is in place.
  function frosting() {
    return `
      <g id="pastry-frosting">
        <rect x="58" y="185" width="302" height="157" fill="${fill('frost')}"/>
        ${times(22, (i) => {
          const y = 185 + i * 5.05;
          const path =
            `M58 ${round(y)}` +
            times(25, (j) => {
              const [x, h] = ring(180 - (j + 1) * 7.2, y - cy + Math.sin(i * 9 + j * 0.83) * 1.3);
              return 'L' + x + ' ' + h;
            });
          return `
            <path d="${path}" fill="none" stroke="#8e3126" stroke-width="${round(1.4 + Math.cos(i * 3))}" opacity="${i % 4 === 0 ? '.14' : '.065'}"/>
            <path d="${path}" transform="translate(0 1.7)" fill="none" stroke="#fff2dc" stroke-width="${round(1.5 + Math.cos(i * 2))}" opacity=".19"/>`;
        })}
        <rect x="58" y="185" width="302" height="157" fill="${fill('sideLight')}"/>
        ${times(28, (i) => {
          const [x, y] = ring(
            ((i * 79) % 168) + 5 + 3 * Math.cos(i),
            10 + ((i * 37) % 84) + 6 * Math.sin(i * 3)
          );
          return `<path transform="translate(${x} ${y}) rotate(${i * 103}) scale(${round(0.85 + 0.38 * Math.cos(i))})" d="M0 0l2 -2 1 2 2 .2 -4 2Z" fill="${fill('pearl')}" opacity=".85"/>`;
        })}
      </g>`;
  }

  function surface(start, end, id) {
    const side = `M${ring(start)} A${rx} ${ry} 0 0 0 ${ring(end)} v${depth} A${rx} ${ry} 0 0 1 ${ring(start, depth)} Z`;
    return `
      <clipPath id="pastry-${id}"><path d="${side}"/></clipPath>
      <use href="#pastry-frosting" clip-path="${fill(id)}"/>`;
  }
  function sponge(angle, interior = false) {
    const [x, y] = ring(angle);
    const w = x - cx;
    return `
      <g transform="matrix(1 ${(y - cy) / w} 0 1 ${cx} ${cy})">
        <rect width="${w}" height="${depth}" fill="#ffe4ba"/>
        ${times(
          3,
          (i) => `
          <rect y="${7 + i * 34}" width="${w}" height="28" fill="${fill('sponge')}"/>
          <rect y="${7 + i * 34}" width="${w}" height="28" fill="${fill('spongeCrumbs')}"/>
        `
        )}
        ${times(
          2,
          (i) => `
          <path transform="translate(0 ${34 + i * 34})" fill="${fill('jam')}" d="M0 0q${w / 4} -2 ${w / 2} 0t${w / 2} 0v10Q${w / 3} 7 0 10Z"/>
        `
        )}
        <rect width="${w}" height="${depth}" fill="${fill('inside')}" opacity="${interior ? 1 : 0.25}"/>
      </g>`;
  }

  // Small shell swirls placed in perspective around the upper and lower rims.
  function border(first, last, base = false) {
    const n = Math.round(Math.abs(last - first) / 6);
    return times(n, (i) => {
      const angle = first + ((i + 0.5) * (last - first)) / n;
      const [x, y] = ring(angle, base ? depth - 1 : -2, base ? -1 : 5);
      const rad = (angle * Math.PI) / 180;
      const scale = 0.84 + 0.11 * Math.cos(i * 1.8) + Math.sin(rad) * 0.1;
      const twist = (-Math.atan((Math.cos(rad) * 0.31) / Math.sin(rad)) * 180) / Math.PI;
      return use(
        'shell',
        x,
        round(y + 0.6 * Math.sin(i * 0.6)),
        round(scale),
        round(twist * (base ? 0.49 : 0.68))
      );
    });
  }
  function bouquet() {
    return [
      ['leaf', 90, 178, 1.48, 196],
      ['leaf', 96, 176, 1.4, 238],
      ['leaf', 100, 172, 1.1, 290],
      ['leaf', 155, 146, 0.95, 242],
      ['leaf', 151, 146, 0.78, 331],
      ['leaf', 321, 167, 1.3, 302],
      ['leaf', 320, 167, 1.26, 345],
      ['leaf', 319, 166, 1.1, 257],
      ['rose', 148, 144, 0.63, -8],
      ['raspberry', 130, 148, 0.86, -9],
      ['rose', 267, 143, 0.56, 9],
      ['raspberry', 285, 145, 0.97, 6],
      ['rose', 318, 163, 0.98, 15],
      ['raspberry', 336, 174, 0.83, -8],
      ['rose', 94, 173, 1.02, -18],
      ['raspberry', 73, 186, 0.86, -16],
      ['pearl', 110, 179, 0.82],
      ['pearl', 106, 185, 1.2],
      ['pearl', 98, 187, 0.56],
      ['pearl', 294, 164, 1.14],
      ['pearl', 287, 164, 0.7],
      ['pearl', 290, 159, 0.5],
      ['pearl', 169, 151, 0.68],
      ['pearl', 256, 160, 0.79],
    ]
      .map((item) => use(...item))
      .join('');
  }

  function candle([x, y, bottom], i) {
    const h = bottom - y - 19;
    return `
      <g class="candle" transform="translate(${x} ${y})" style="--burn:${1.22 + i * 0.17}s;--phase:-${0.21 + i * 0.52}s">
        <ellipse cy="${h + 20}" rx="8" ry="2.8" fill="${fill('shade')}" opacity=".46"/>
        <rect x="-3.6" y="19" width="7.2" height="${h}" rx="2" fill="${fill('wax')}"/>
        <rect x="-3.6" y="19" width="7.2" height="${h}" rx="2" fill="${fill('litWax')}" class="pastry-warmth"/>
        <ellipse cy="19" rx="3.56" ry="1.65" fill="#f9e1bd"/>
        <path d="M-3.6 19Q-3 23-1.2 22Q.1 22 .3 28Q1.5 31 2 25L3.5 19Q0 21-3.6 19" fill="#ffeab9"/>
        <path d="M0 20Q1 16 -1 10" stroke="#553325" stroke-width="1.65" fill="none"/>
        <g class="pastry-fire">
          <ellipse rx="74" ry="74" fill="${fill('aura')}"/>
          <g class="pastry-flash">
            <path d="M0 18C-11 13-8 0 1-19C2-10 9-5 7 6Q7 15 0 18" fill="${fill('flame')}"/>
            <path d="M0 12C-6 10-6 4 0-10Q11 9 0 12" fill="#fffee8"/>
          </g>
        </g>
        <g transform="scale(${i % 2 === 0 ? 1 : -0.7} ${round(0.82 + 0.2 * Math.sin(i * 2))})">
          <g class="pastry-smoke" stroke="#fff4db" stroke-linecap="round" fill="none">
            <path stroke-width="2.1" d="M0 12C-12 -3 14 -8 4 -19S-13 -30 -2 -41Q14 -57 3 -66"/>
            <path stroke-width=".9" d="M1 10C-8 0 11 -8 8 -17S-5 -24 -7 -32Q-10 -42 4 -52"/>
          </g>
        </g>
      </g>`;
  }

  const style = `
    #cake .patisserie { display:block; width:100%; height:auto; overflow:visible }
    .patisserie .pastry-flash, .patisserie .pastry-fire {
      transform-box:fill-box; transform-origin:50% 94%;
    }
    .patisserie .pastry-fire { transform-origin:50% 60%; transition:opacity .17s, transform .19s }
    .patisserie .pastry-warmth { transition:opacity .48s }
    .patisserie .candle.out .pastry-warmth, .patisserie .candle.out .pastry-fire { opacity:0 }
    .patisserie .candle.out .pastry-fire { transform:skewX(24deg) scale(.6,.22) }
    body[data-scene="cut"] .patisserie .candle { opacity:0; translate:0 -31px }
    .patisserie .pastry-smoke { opacity:0 }
    .patisserie .pastry-score {
      stroke-dasharray:1;
      stroke-dashoffset:calc(1 - var(--slice, 0));
    }
    #cake.cut .pastry-score { stroke-dashoffset:0; opacity:0 }
    .patisserie .pastry-piece, .patisserie .pastry-shadow {
      transform:translate(calc(var(--slice,0) * 3px),calc(var(--slice,0) * 2px));
      transition:transform .16s ease-out;
    }
    #cake.cut .pastry-piece, #cake.cut .pastry-shadow { transform:translate(60px, 23px) }
    .patisserie .pastry-crumbs { opacity:0 }
    #cake.cut .pastry-crumbs { opacity:1; transition:opacity .44s .4s }
    @media (prefers-reduced-motion: no-preference) {
      .patisserie .pastry-flash { animation:pastry-flicker var(--burn) ease-in-out var(--phase) infinite alternate }
      .patisserie .candle.out .pastry-smoke { animation:pastry-wisp 1.8s ease-out both }
      body[data-scene="cut"] .patisserie .candle {
        transition:opacity .36s .13s, translate .53s cubic-bezier(.39,.06,.31,1);
      }
      #cake.cut .pastry-score { transition:stroke-dashoffset .22s,opacity .15s .25s }
      #cake.cut .pastry-shadow { transition:transform .69s .19s cubic-bezier(.4,.02,.32,1) }
      #cake.cut .pastry-piece { animation:pastry-lift .89s both ease-in-out }
    }
    @keyframes pastry-flicker {
      0%,100% { transform:rotate(-5deg) scale(.97,1.04) }
      34% { transform:rotate(4deg) scale(1,.91) }
      47% { transform:rotate(1deg) scale(1.07,.85) }
      68% { transform:rotate(-3deg) scale(.93,1.08) }
      81% { transform:rotate(5deg) scale(1,.99) }
    }
    @keyframes pastry-wisp {
      0% { transform:translateY(8px) scale(.4,.18);opacity:0 }
      14% { opacity:.62 }
      50% { transform:translateY(-8px) skewX(-4deg) scale(.95,.88);opacity:.4 }
      100% { transform:translate(4px,-38px) skewX(11deg) scale(1.6,1.25);opacity:0 }
    }
    @keyframes pastry-lift {
      0%,18% { transform:translate(2px,1px) }
      47% { transform:translate(21px,1px) }
      86% { transform:translate(60px,18px) }
      100% { transform:translate(60px,23px) }
    }
  `;

  function render() {
    const sliceTop = `M${cx} ${cy}L${ring(a)}A${rx} ${ry} 0 0 0 ${ring(b)}Z`;
    const fullTop = `M${cx} ${cy}L${ring(a)}A${rx} ${ry} 0 1 1 ${ring(b)}Z`;
    const top = (d) => `<path d="${d}" fill="${fill('top')}" stroke="${fill('top')}" stroke-width="1.5"/>`;
    return `<svg class="patisserie" viewBox="0 0 440 420" aria-hidden="true" focusable="false">
      <style>${style}</style>
      <defs>${lighting}${decorations}${frosting()}
        <clipPath id="pastry-join"><rect x="${ring(a)[0]}" y="182" width="200" height="200"/></clipPath>
      </defs>
      ${china()}
      <g class="pastry-shadow">
        <ellipse cx="301" cy="315" rx="82" ry="34" opacity=".68" fill="${fill('shade')}"/>
      </g>
      ${sponge(b, true)}
      ${surface(180, a - 0.38, 'left')}${surface(b + 0.62, 0, 'right')}
      ${top(fullTop)}${border(180, 360)}${border(180, a, true)}${border(b, 0, true)}
      ${border(180, a)}${border(b, 0)}
      ${bouquet()}
      ${use('rose', 126, 222, 0.76, 8)}${use('raspberry', 148, 224, 0.92, 13)}
      ${use('pearl', 159, 226, 0.76)}${use('pearl', 162, 222, 0.62)}
      <g class="pastry-crumbs">
        ${times(8, (i) => use('crumb', 264 + i * 5.5, 343 + Math.sin(i * 7) * 5, 0.48 + (i % 3) * 0.21, i * 77))}
      </g>
      <g clip-path="${fill('join')}">
        <g class="pastry-piece">${sponge(a)}</g>
      </g>
      <g class="pastry-piece">
        ${surface(a, b, 'slice')}${top(sliceTop)}
        ${border(a, b, true)}${border(a, b)}
        ${use('rose', 306, 220, 0.77, -11)}${use('leaf', 295, 219, 1.02, 170)}
        ${use('raspberry', 284, 225, 0.83, -11)}${use('pearl', 297, 227, 1.05)}
        ${use('pearl', 303, 229, 0.58)}
      </g>
      <g stroke="#71261e" stroke-width="1.6" opacity=".72" fill="none">
        ${[a, b].map((angle) => `<path class="pastry-score" pathLength="1" d="M${cx} ${cy}L${ring(angle)}v${depth}"/>`).join('')}
      </g>
      ${wicks.map(candle).join('')}
    </svg>`;
  }

  return { render, candles: wicks.map(([x, y]) => [(x / 440) * 100, (y / 420) * 100]) };
})();
