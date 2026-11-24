'use strict';

const form = document.querySelector('form');
const picker = document.querySelector('#template');
const input = document.querySelector('#gift-url');
const generate = document.querySelector('#generate');
const download = document.querySelector('#download');
const status = document.querySelector('#status');
const card = document.querySelector('#card');
const output = card.getContext('2d');
const goldInk = '#ffe5c9';

const templates = {
  cosmic: {
    name: 'Cosmic Moonlit Glow',
    filename: 'cosmic-moonlit-glow-qr.png',
    image: new Image(),
    center: { x: 635, y: 590 },
    symbolSize: 430,
    paper: '#0c121b',
    // Follow the edge of the moon near the top-left finder.
    mask: [[409, 368], [876, 368], [876, 808], [399, 809], [397, 411], [400, 396]],
    stops: [[0, '#0d141d'], [0.72, '#0c121b'], [1, '#10161e']],
  },
  vinyl: {
    name: 'Maroon Vinyl',
    filename: 'maroon-vinyl-qr.png',
    image: new Image(),
    center: { x: 627, y: 690 },
    symbolSize: 460,
    paper: '#430d0e',
    mask: [[373, 452], [880, 452], [880, 927], [373, 927]],
    stops: [[0, '#5c1213'], [0.1, '#4c0e0d'], [0.42, '#410c0b'], [1, '#3e0b0c']],
    heart: [575, 652, 107, 97],
  },
  valentine: {
    name: 'Me & My Love Valentine',
    filename: 'me-and-my-love-valentine-qr.png',
    image: new Image(),
    center: { x: 626, y: 568 },
    symbolSize: 536,
    ink: '#580104',
    paper: '#fcc4bc',
    mask: [[326, 284], [926, 284], [926, 852], [326, 852]],
    glow: { x: 626, y: 690, radius: 525 },
    stops: [[0, '#fdd2cc'], [0.42, '#fdd0ca'], [0.57, '#fdc3bd'], [0.66, '#fdbcb6'],
      [0.78, '#f1a09e'], [0.9, '#e48a8b'], [1, '#d16e73']],
    blur: 7,
    heart: [570, 526, 117, 105],
  },
};

let template = templates[picker.value];
let generatedLink = '';

function showStatus(message, error = false) {
  status.textContent = message;
  status.toggleAttribute('data-error', error);
}

function drawBlankCard() {
  output.drawImage(template.image, 0, 0);

  // Clear the decorative QR with a gradient sampled from its original field.
  const [[left, top]] = template.mask;
  const bottom = Math.max(...template.mask.map(([, y]) => y));
  const glow = template.glow;
  const fill = glow
    ? output.createRadialGradient(glow.x, glow.y, 0, glow.x, glow.y, glow.radius)
    : output.createLinearGradient(0, top, 0, bottom);
  for (const [offset, color] of template.stops) {
    fill.addColorStop(offset, color);
  }
  output.save();
  output.fillStyle = fill;
  output.filter = `blur(${template.blur ?? 3}px)`;
  output.beginPath();
  output.moveTo(left, top);
  for (const [x, y] of template.mask.slice(1)) {
    output.lineTo(x, y);
  }
  output.closePath();
  output.fill();
  output.restore();
  card.setAttribute('aria-label', template.name + ' template preview');
}

function parseGiftLink(value) {
  const link = value.trim();
  try {
    const parsed = new URL(link);
    if (/^https?:\/\//i.test(link) && !/[\s\\]/.test(link) && !parsed.username && !parsed.password) {
      return link;
    }
  } catch {
    // Display the same error for incomplete and malformed links.
  }
  throw new Error('Enter a complete gift link beginning with https:// or http://.');
}

function drawFinder(x, y, cell) {
  // Rounded finder corners echo the reference. The three nested areas keep
  // their seven-, five- and three-module dimensions.
  const ink = template.ink ?? goldInk;
  const rings = [
    { inset: 0, side: 7, radius: 1.65, color: ink },
    { inset: 1, side: 5, radius: 1, color: template.paper },
    { inset: 2, side: 3, radius: 0.75, color: ink },
  ];
  for (const { inset, side, radius, color } of rings) {
    const startX = x + inset * cell;
    const startY = y + inset * cell;
    output.fillStyle = color;
    output.beginPath();
    output.roundRect(startX, startY, side * cell, side * cell, radius * cell);
    output.fill();
  }
}

function drawQr(modules) {
  const { size } = modules;
  // The source artwork already has space around the live QR area.
  // Size the visible matrix independently of the number of data modules.
  const side = template.symbolSize;
  const cell = side / size;
  if (cell < 5) {
    throw new Error('This link is too long for a clear QR code in the card.');
  }

  const gridX = template.center.x - side / 2;
  const gridY = template.center.y - side / 2;
  const finders = [
    { row: 0, column: 0 },
    { row: 0, column: size - 7 },
    { row: size - 7, column: 0 },
  ];
  const isDark = (row, column) =>
    row >= 0 && row < size && column >= 0 && column < size && modules.get(row, column);

  const radius = cell * 0.23;
  output.fillStyle = template.ink ?? goldInk;
  output.beginPath();
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      if (!modules.get(row, column)) continue;
      const inFinder = finders.some((finder) =>
        row >= finder.row && row < finder.row + 7 &&
        column >= finder.column && column < finder.column + 7);
      if (inFinder) continue;

      // Round exposed corners while retaining solid joins between modules.
      const above = isDark(row - 1, column);
      const right = isDark(row, column + 1);
      const below = isDark(row + 1, column);
      const left = isDark(row, column - 1);
      output.roundRect(gridX + column * cell, gridY + row * cell, cell, cell, [
        above || left ? 0 : radius,
        above || right ? 0 : radius,
        below || right ? 0 : radius,
        below || left ? 0 : radius,
      ]);
    }
  }
  output.fill();
  for (const { row, column } of finders) {
    drawFinder(gridX + column * cell, gridY + row * cell, cell);
  }
  if (template.heart) {
    // Keep the original heart in the center of the live symbol.
    output.drawImage(template.image, ...template.heart, ...template.heart);
  }
  card.setAttribute('aria-label', 'Generated ' + template.name + ' gift QR card');
}

function refreshPreview() {
  download.disabled = true;
  drawBlankCard();
  if (!generatedLink) return;

  try {
    const { modules } = QRCode.create(generatedLink, { errorCorrectionLevel: 'M' });
    drawQr(modules);
    download.disabled = false;
    showStatus('Your card is ready to download.');
  } catch {
    showStatus('This link is too long for a clear QR code in the card.', true);
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (generate.disabled) return;

  try {
    generatedLink = parseGiftLink(input.value);
  } catch (error) {
    input.setAttribute('aria-invalid', 'true');
    showStatus(error.message, true);
    input.focus();
    return;
  }

  refreshPreview();
});

picker.addEventListener('change', () => {
  template = templates[picker.value];
  refreshPreview();
});

input.addEventListener('input', () => {
  input.removeAttribute('aria-invalid');
  showStatus('');
  if (!generatedLink) return;

  generatedLink = '';
  refreshPreview();
});

download.addEventListener('click', () => {
  const file = document.createElement('a');
  file.download = template.filename;
  file.href = card.toDataURL('image/png');
  file.click();
});

Promise.all(Object.entries(templates).map(([id, design]) => {
  design.image.src = TEMPLATE_IMAGES[id];
  return design.image.decode();
})).then(() => {
  refreshPreview();
  picker.disabled = false;
  generate.disabled = false;
}).catch(() => showStatus('The card templates could not load.', true));
