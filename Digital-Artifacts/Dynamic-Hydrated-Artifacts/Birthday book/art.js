'use strict';

const gift = GIFT_DATA;
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const text = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (ch) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      })[ch]
  );
const recipient = text(gift.recipientName);
const sender = text(gift.senderName);
const repeat = (n, build) => Array.from({ length: n }, (_, i) => build(i)).join('');
const art = (src, alt = '') => `<img draggable="false" src="${text(src)}" alt="${text(alt)}">`;
const bear = 'assets/teddy.webp';
const parcel = 'assets/parcel.webp';
const envelope = 'assets/envelope.webp';
const cake = 'assets/cake.webp';
const svg = (cls, viewBox, paths) =>
  `<svg class="${cls}" aria-hidden="true" viewBox="0 0 ${viewBox}">${paths}</svg>`;
const arrow = svg('arrow', '36 20', '<path d="M2 11Q17 9 33 10M24 2q3 5 10 8-6 2-10 8"/>');
const replay = svg('replay', '24 24', '<path d="M4 5v6h6M4 11a8 8 0 1 1 2 6"/>');
const heart = svg(
  'heart',
  '60 54',
  `
  <path d="M30 51C20 42 1 31 2 16 3 1 22-3 30 14 40-4 58 2 58 16 58 30 42 45 30 51Z"/>
  <path d="M10 19q-1-8 7-9"/>`
);
const gold = svg(
  'gold',
  '50 50',
  '<path d="M24 1L32 16 49 19 37 31 39 48 24 40 9 47 12 30 1 18 17 16Z"/>'
);
const rays = svg('rays', '52 54', '<path d="M44 22L33 5M36 32L5 20M33 43L15 47"/>');
const spark = svg('spark', '34 46', '<path d="M16 1Q16 20 32 21Q18 22 16 44Q15 24 1 23Q15 21 16 1Z"/>');
const curl = svg('curl', '122 90', '<path d="M2 86C26 72 73 20 46 18S5 78 62 52C94 38 96 22 115 4"/>');
const handHeart = svg(
  'hand-heart',
  '78 72',
  '<path d="M39 66C20 46-9 22 10 8Q24-1 39 25C58-14 82 12 69 31Q59 48 34 65M37 62Q-8 22 11 11M43 20Q67-10 71 16"/>'
);
const underline = svg('underline', '240 25', '<path d="M5 17Q100-3 235 12Q116 9 54 21"/>');
const tape = '<i class="washi" aria-hidden="true"></i>';
const clip = '<i class="clip" aria-hidden="true"></i>';
const flower = svg(
  'flower',
  '60 60',
  repeat(
    10,
    (i) => `<ellipse cx="30" cy="16.5" rx="6.2" ry="15" transform="rotate(${i * 36} 30 30)"/>`
  ) + '<circle cx="30" cy="30" r="10"/>'
);
const garland = svg(
  'garland',
  '480 100',
  `
  <path class="string" d="M1 4Q234 89 479 4"/>
  ${repeat(11, (i) => {
    const x = (i + 0.5) * 43.6;
    const y = 4 + 170 * (x / 480) * (1 - x / 480);
    return `<g transform="translate(${x} ${y}) rotate(${(5 - i) * 3.95})"><g class="flag" style="--i:${i}">
      <path d="M-18 0H18L1 ${i % 2 ? 40 : 45}Z"/>
      <path d="M-13 5L1 34 13 5Z"/>
      <path d="M-17 2H17"/></g></g>`;
  })}`
);
const plane = svg(
  'plane',
  '180 90',
  `
  <path d="M4 42C24 96 94 68 78 40S34 68 71 73Q101 77 123 38"/>
  <path d="M108 21L174 4 142 56 132 35 122 42 123 30Z"/>
  <path d="M123 30L174 4 132 35"/>`
);
const sky = `<div class="sky" aria-hidden="true">${repeat(
  38,
  (i) =>
    `<i style="left:${(i * 57.73 + 3) % 98}%;top:${(i * 33.91 + 3) % 91}%;--i:${i % 13}">${i % 4 === 0 ? spark : ''}</i>`
)}
  </div>`;
const cutHills = svg(
  'hills',
  '500 158',
  `
  <path fill="#36527b" d="M0 42Q149 2 285 94T500 5V158H0Z"/>
  <path fill="#283b65" d="M0 78Q76 120 253 61T500 84V158H0Z"/>
  <path fill="#182946" d="M0 96Q124 51 288 109T500 87V158H0Z"/>`
);
const skyline = svg(
  'city',
  '500 158',
  `
  <path d="M0 54Q76 142 192 76T500 68V158H0Z" fill="#bed4b4"/>
  ${repeat(14, (i) => {
    const y = 35 + ((i * 51) % 81);
    return `<g transform="translate(${i * 36 - 6} ${y})">
      <path d="M0 0H44V130H0Z" fill="${['#e2a580', '#ffe8b3', '#82adb9', '#f5b8ab'][i % 4]}"/>
      <path d="M-3 0L20 -21 46 0Z" fill="${i % 2 ? '#b8554e' : '#416183'}"/>
      <path d="M7 10H14V22H7ZM25 10H32V22H25ZM7 32H14V44H7ZM25 32H32V44H25Z" fill="#fff7c8"/>
    </g>`;
  })}
  <path d="M0 134Q90 106 275 140T500 121V158H0Z" fill="#8ea980"/>`
);

const mini = (src, cls) => `<span class="mini ${cls}" aria-hidden="true">${art(src)}${tape}</span>`;
function deskArt() {
  const lights = repeat(24, (i) => {
    const x = i * (1200 / 23);
    const y = 8 + Math.sin((Math.PI * i) / 11.5) ** 2 * 79;
    return `<g transform="translate(${x} ${y}) rotate(${18 * Math.cos(i * 1.76)})">
      <path d="M0 0v10" stroke="#665746" stroke-width="4"/>
      <ellipse cy="15" rx="4.8" ry="7.5" style="--i:${i % 7}"/></g>`;
  });
  return `<div class="desk-art">
    <div class="mail">${art(envelope)}</div>
    <div class="package">${art(parcel)}</div>
    <div class="loose">${flower}${flower}${gold}${gold}${gold}${heart}${clip}</div>
    <div class="crumbs">${repeat(42, (i) => `<i style="left:${(i * 78.678 + 4) % 100}%;top:${Math.sin(23 * i + 4) * 48 + 50}%;transform:rotate(${i * 229}deg)"></i>`)}</div>
  </div><div class="dimmer"></div>${svg(
    'lights',
    '1200 120',
    `
    <path d="M-2 8Q65 6 150 47.5T300 87Q365 86 450 47.5T600 8Q665 7 750 47.5T900 87Q965 86 1050 47.5T1202 8" stroke="#584337" stroke-width="2"/>${lights}`
  )}`;
}
