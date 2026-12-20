'use strict';

// Each layer shares the same paper coordinates, so the front and back of the
// flap meet along the crease and the letter can slip between the folds.
const invitation = (() => {
  const svg = (name, body) => `<svg class="iv-${name}" viewBox="0 0 440 310" focusable="false">${body}</svg>`;
  const wash = (id, direction, stops) =>
    `<linearGradient id="iv-${id}" ${direction}>${stops
      .map(([offset, color]) => `<stop offset="${offset}" stop-color="${color}"/>`)
      .join('')}</linearGradient>`;

  function materials() {
    const vertical = 'x2="0" y2="1"';
    const side = 'x2="1" y2=".7"';
    return svg(
      'materials',
      `<defs>
      ${wash('ivory', side, [
        [0, '#fffef5'],
        [0.48, '#fff7e9'],
        [1, '#ecd4b6'],
      ])}
      ${wash('fold', 'x2=".18" y2="1"', [
        [0, '#eee0c9'],
        [0.56, '#e6ceb2'],
        [1, '#f8edda'],
      ])}
      ${wash('front', 'x1=".3" x2=".44" y2="1"', [
        [0, '#eddbc3'],
        [0.45, '#f8eedf'],
        [1, '#fff8e9'],
      ])}
      ${wash('lining', vertical, [
        [0, '#752c37'],
        [1, '#af5861'],
      ])}
      ${wash('gilt', 'x2="1"', [
        [0, '#ac7235'],
        [0.28, '#f5d38b'],
        [0.48, '#a16c30'],
        [0.74, '#f6d084'],
        [1, '#9e6a31'],
      ])}
      ${wash('silk', vertical, [
        [0, '#914248'],
        [0.04, '#efb4a9'],
        [0.13, '#ce8381'],
        [0.3, '#b66269'],
        [0.67, '#993f51'],
        [0.9, '#853448'],
        [0.96, '#ba6466'],
        [1, '#75263a'],
      ])}
      ${wash('tail', 'x2=".8" y2=".6"', [
        [0, '#702135'],
        [0.21, '#ce8081'],
        [0.34, '#f7bdb0'],
        [0.62, '#a64d5b'],
        [0.79, '#852f41'],
        [0.92, '#b65b61'],
        [1, '#7e2837'],
      ])}
      ${wash('shine', 'x2="1"', [
        [0, '#361326'],
        [0.04, '#ffd2bb'],
        [0.09, '#d1717c'],
        [0.4, '#db777a'],
        [0.6, '#ffccba'],
        [0.78, '#a74454'],
        [1, '#2c000e'],
      ])}
      ${wash('leaf', 'x2="1" y2=".3"', [
        [0, '#525337'],
        [0.5, '#a8a374'],
        [0.51, '#76774d'],
        [1, '#c1b384'],
      ])}
      ${wash('petal', vertical, [
        [0, '#fffcf0'],
        [0.57, '#fbdfb8'],
        [1, '#a17447'],
      ])}
      ${wash('wax', side, [
        [0, '#691528'],
        [0.19, '#c84f57'],
        [0.37, '#872135'],
        [0.71, '#560e23'],
        [0.92, '#a23541'],
        [1, '#500f21'],
      ])}
      ${wash('face', side, [
        [0, '#5e0d24'],
        [0.26, '#8f243a'],
        [0.68, '#a83245'],
        [0.9, '#6a1026'],
        [1, '#460d16'],
      ])}
      ${wash('bevel', 'x2=".4" y2="1"', [
        [0, '#ffc4a3'],
        [0.4, '#c85358'],
        [0.8, '#4c0817'],
        [1, '#31000b'],
      ])}
      <pattern id="iv-weave" width="1.8" height="1.8" patternUnits="userSpaceOnUse" patternTransform="rotate(18)">
        <path stroke="#ffe3c8" stroke-opacity=".32" stroke-width=".5" d="M0 0V2"/>
      </pattern>
      <filter id="iv-fiber" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency=".76" numOctaves="3" seed="5" stitchTiles="stitch"/>
        <feColorMatrix type="saturate" values="0"/>
      </filter>
      <pattern id="iv-grain" width="120" height="120" patternUnits="userSpaceOnUse">
        <rect width="120" height="120" filter="url(#iv-fiber)" opacity=".23"/>
      </pattern>
      <path id="iv-lid" d="M0 3Q0 0 4 0H436Q440 0 440 3L241 174Q220 192 199 174Z"/>
      <path id="iv-pocket" d="M0 307L204 143Q220 130 236 143L440 307Q440 310 437 310H3Q0 310 0 307Z"/>
      <path id="iv-sides" d="M0 3L220 175L440 3V307H0Z"/>
      ${wax()}
    </defs>`
    );
  }

  function wax() {
    return `
      <path id="iv-pool" d="M-9 -45C2 -44 5 -49 14 -46C28 -44 28 -37 36 -31C49 -25 43 -17 46 -7C51 4 45 9 43 21C40 30 34 28 30 36C27 43 19 44 8 44C-3 47 -7 49 -17 45C-23 40 -33 44 -38 33C-40 24 -49 23 -47 12C-43 0 -51 -7 -46 -18C-39 -29 -40 -34 -31 -36C-23 -37 -24 -48 -9 -45Z"/>
      <path id="iv-heart" d="M0 17C-4 11 -21 2 -19 -9C-18 -19 -6 -20 0 -10C4 -21 19 -19 19 -8C19 2 5 11 0 17Z"/>
      <g id="iv-medallion" transform="translate(220 170) rotate(-8)">
        <use href="#iv-pool" x="1" y="3" fill="#450f1b"/>
        <use href="#iv-pool" fill="url(#iv-wax)" stroke="url(#iv-bevel)" stroke-width="1.2"/>
        <path d="M-43 -14Q-38 -32 -28 -33M-21 -39Q-17 -44 -9 -43M6 -43Q14 -46 21 -41M-45 13Q-47 18 -41 22"
          stroke="#ffccaf" stroke-opacity=".65" stroke-width="1.6" stroke-linecap="round" fill="none"/>
        <circle r="38" fill="#660e24" stroke="url(#iv-bevel)" stroke-width="2.2"/>
        <circle r="35" fill="url(#iv-face)" stroke="#510d20"/>
        <circle cy="1" r="31" fill="none" stroke="#561226" stroke-width="1.8"/>
        <circle r="31" fill="none" stroke="url(#iv-bevel)" stroke-width="1.7"/>
        <circle r="27" fill="none" stroke="#ee9382" stroke-dasharray=".25 4" stroke-linecap="round" stroke-width="1.4" opacity=".66"/>
        <use href="#iv-heart" fill="#5a071d" stroke="#570d22" stroke-width="2.5" y="2.3"/>
        <use href="#iv-heart" fill="url(#iv-wax)" stroke="url(#iv-bevel)" stroke-width="2"/>
        <path d="M-15 -7C-16 -11 -11 -15 -8 -13M4 -10Q9 -16 14 -12" fill="none" stroke="#ffa08f" stroke-width="1.6" stroke-linecap="round" opacity=".84"/>
        <use href="#iv-pool" fill="url(#iv-grain)" opacity=".48"/>
      </g>`;
  }

  function folds() {
    return svg(
      'folds',
      `
      <use href="#iv-sides" fill="url(#iv-fold)" stroke="#e7ceb4"/>
      <use href="#iv-sides" fill="url(#iv-grain)"/>
      <use href="#iv-pocket" y="-2" fill="#805133" opacity=".18"/>
      <use href="#iv-pocket" fill="url(#iv-front)" stroke="#fffbed" stroke-width="1.5"/>
      <use href="#iv-pocket" fill="url(#iv-grain)"/>`
    );
  }

  function flap() {
    return `<span class="iv-hinge">
      ${svg(
        'lid',
        `
        <use href="#iv-lid" fill="url(#iv-ivory)" stroke="#fffcf4" stroke-width="1.6"/>
        <use href="#iv-lid" fill="url(#iv-grain)"/>
        <path fill="none" stroke="url(#iv-gilt)" stroke-width="1.3" d="M6 0L203 169Q220 184 237 169L434 0"/>`
      )}
      ${svg(
        'inside',
        `
        <use href="#iv-lid" fill="url(#iv-ivory)"/>
        <use href="#iv-lid" fill="url(#iv-lining)" transform="translate(15 -2) scale(.932)"/>
        <use href="#iv-lid" fill="url(#iv-grain)"/>
        <path fill="none" stroke="url(#iv-gilt)" stroke-width="1.3" d="M27 0L207 153Q220 164 233 153L413 0"/>`
      )}
    </span>`;
  }

  function sprig() {
    const foliage = [
      [258, 129, 9, 1],
      [261, 125, 69, 1.1],
      [283, 106, 10, 0.97],
      [289, 102, 75, 0.92],
      [307, 87, 23, 0.78],
      [312, 85, 80, 0.72],
      [327, 75, 52, 0.66],
    ]
      .map(
        ([x, y, a, s]) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">
        <path d="M0 0C-2 -8 -18 -22 0 -47C12 -29 9 -16 0 0" fill="url(#iv-leaf)"/>
        <path d="M0 1Q-1 -25 0 -44" fill="none" stroke="#dfd5a4" stroke-width=".8"/>
      </g>`
      )
      .join('');
    const flowers = [
      [294, 116],
      [318, 115],
      [332, 102],
      [340, 111],
      [349, 95],
      [353, 103],
      [361, 99],
      [369, 87],
      [279, 73],
      [270, 66],
      [275, 58],
      [286, 63],
      [291, 48],
      [300, 52],
      [301, 41],
      [309, 34],
      [314, 46],
      [308, 50],
      [239, 100],
      [223, 93],
      [230, 85],
      [217, 76],
      [235, 72],
      [241, 77],
      [235, 58],
      [249, 61],
      [252, 47],
    ]
      .map(
        (
          [x, y],
          i
        ) => `<g transform="translate(${x} ${y}) rotate(${i * 31}) scale(${[0.7, 0.94, 0.84, 1.13][i % 4]})">
        <path d="M0 0C-9 1 -7 -6 -2 -4C-6 -10 3 -10 3 -5Q9 -7 6 -1Q9 5 2 4Q-2 8 -4 3Z"
          fill="url(#iv-petal)" stroke="#d4a86b" stroke-width=".5"/>
        <circle r="1.9" fill="#c8914a"/><circle cx="1" cy="-1" r="1.2" fill="#fff5da"/>
      </g>`
      )
      .join('');
    return svg(
      'flowers',
      `
      <g fill="none" stroke-linecap="round">
        <path d="M185 212Q270 104 330 75M206 204Q242 144 279 75M194 211Q240 144 238 99" stroke="#85623b" stroke-width="2.7"/>
        <path d="M185 211Q270 103 330 74M206 203Q242 143 279 74M194 210Q240 143 238 98" stroke="#d9bc7c"/>
        <path d="M230 162Q286 103 340 111L361 99M301 116L294 116M313 111L318 115M333 110L332 102M341 111L349 95M354 104L369 87
          M270 91L279 73L275 58M276 80L270 66M278 75L286 63L291 48M288 60L309 34M300 46L301 41M291 57L314 46
          M238 100L235 59M238 93L217 76M237 82L230 85M237 74L252 47M244 62L249 61M237 84L241 77" stroke="#a28451" stroke-width="1.4"/>
      </g>${foliage}${flowers}`
    );
  }

  // Each side of the satin sash has a loose, notched end under the wax.
  function silk(side) {
    const band = 'M-1 146C77 147 154 151 222 159L218 181C141 179 89 187 -1 185Q-4 165 -1 146Z';
    const tail = 'M213 164Q180 215 94 233L124 247L111 271Q194 248 230 180Z';
    return svg(
      side,
      `<g ${side === 'right' ? 'transform="translate(440 1) scale(-1 1)"' : ''}>
      <path d="${band}" fill="url(#iv-silk)"/>
      <path d="${band}" fill="url(#iv-shine)" opacity=".46"/>
      <path d="${band}" fill="url(#iv-weave)"/>
      <path d="M223 168Q149 158 95 162Q169 165 220 175M212 163Q151 155 110 154Q172 158 208 166" fill="#62192e" opacity=".42"/>
      <path d="M218 172Q165 166 128 167Q174 169 204 177" fill="#ffc8bd" opacity=".37"/>
      <path d="M0 184Q1 165 0 149" fill="none" stroke="#fff1dc" opacity=".6"/>
      <g ${side === 'right' ? 'transform="translate(221 170) rotate(-16) scale(.83 .92) translate(-221 -170)"' : ''}>
        <path d="${tail}" fill="url(#iv-tail)" stroke="#a24b57" stroke-width=".7"/>
        <path d="${tail}" fill="url(#iv-weave)"/>
        <path d="M101 234Q162 219 195 190Q159 224 101 234" fill="#ffe3da"/>
      </g>
    </g>`
    );
  }

  // A small engraving of the evening by the sea from the letter.
  function sunset() {
    const rays = Array.from(
      { length: 15 },
      (_, i) => `<path transform="rotate(${12 * (i - 7)} 80 34)" d="M80 12V${i % 2 ? 6 : 1}"/>`
    ).join('');
    return `<svg class="iv-sunset" viewBox="0 0 160 62" focusable="false">
      <g stroke="#af793f" stroke-width="1.7" stroke-linecap="round" fill="none">
        ${rays}
        <path d="M64 34a16 16 0 0 1 32 0M12 34h136M20 40h35m5 0h25m5 0h20m9 0h19
          M32 46h13m7 0h18m8 0h28m7 0h11M50 52h12m7 0h14m6 0h21M66 58h27"/>
        <path d="M105 9q6 0 9 5q1 -6 7 -8m4 16q4 0 6 3q2 -4 6 -4"/>
      </g>
    </svg>`;
  }

  function render() {
    return (
      materials() +
      `
      <span class="iv-card">
        <span class="iv-date date"></span>
        <span class="iv-for">For <i class="name"></i></span>
        <span class="iv-from">With love, <span class="sender"></span></span>
        ${sunset()}
      </span>
      ${folds()}${flap()}${sprig()}${silk('left')}${silk('right')}
      <span class="iv-seal">
        ${svg('upper', '<use href="#iv-medallion"/>')}
        ${svg('lower', '<use href="#iv-medallion"/>')}
      </span>`
    );
  }
  return { render };
})();
