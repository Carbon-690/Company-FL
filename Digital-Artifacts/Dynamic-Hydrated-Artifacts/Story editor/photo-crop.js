'use strict';

window.createPhotoCrop = function ({ $, replaceCrop }) {
  // Keep the original file only in this tab. Drafts continue to contain just
  // the square JPEG the recipient sees, never the parts the buyer cropped out.
  const crop = document.createElement('dialog');
  crop.id = 'crop';
  crop.setAttribute('aria-labelledby','crop-title');
  crop.innerHTML = '<h2 id="crop-title">Crop photo</h2>' +
    '<p class="hint">Drag the photo to position it, or use the arrow keys.</p>' +
    '<canvas width="480" height="480" tabindex="0" aria-label="Photo position"></canvas>' +
    '<label>Zoom<input type="range" min="1" max="4" step=".01" value="1"></label>' +
    '<p class="error" role="alert"></p><div class="actions"><button type="button">Cancel</button>' +
    '<button type="button" class="main">Save crop</button></div>';
  document.body.append(crop);
  const canvas = $('canvas',crop), scale = $('input',crop), commit = $('.main',crop);
  let image, target, drag, x, y, side;
  const limitTo = (n, max) => Math.min(max - side, Math.max(0,n));
  function draw() {
    x = limitTo(x,image.naturalWidth);
    y = limitTo(y,image.naturalHeight);
    const context = canvas.getContext('2d');
    context.fillStyle = '#fffaf3';
    context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(image,x,y,side,side,0,0,canvas.width,canvas.height);
  }
  async function adjust(card) {
    if (!card?.url || target) return;
    target = card;
    image = new Image();
    const temporary = card.source instanceof Blob;
    const src = temporary ? URL.createObjectURL(card.source) : card.source || card.url;
    image.crossOrigin = 'anonymous';
    image.src = src;
    try {
      await image.decode();
      if (!card.source) card.source = src;
      const {naturalWidth:w,naturalHeight:h} = image;
      side = card.crop?.side ?? Math.min(w,h);
      x = card.crop?.x ?? (w-side)/2;
      y = card.crop?.y ?? (h-side)/2;
      scale.value = Math.min(w,h)/side;
      canvas.width = canvas.height = Math.min(1200,w,h);
      draw();
      $('.error',crop).textContent = '';
      crop.showModal();
    } catch {
      target = image = null;
      $('#form-error').textContent = 'Couldn’t open this photo. Try replacing it.';
    } finally {
      if (temporary) URL.revokeObjectURL(src);
    }
  }
  scale.oninput = () => {
    const size = Math.min(image.naturalWidth,image.naturalHeight)/Number(scale.value);
    x += (side-size)/2;
    y += (side-size)/2;
    side = size;
    draw();
  };
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId);
    drag = {x,y,left:e.clientX,top:e.clientY};
  };
  canvas.onlostpointercapture = () => { drag = null; };
  canvas.onpointermove = e => {
    if (!drag || !canvas.hasPointerCapture(e.pointerId)) return;
    x = drag.x - (e.clientX-drag.left)*side/canvas.clientWidth;
    y = drag.y - (e.clientY-drag.top)*side/canvas.clientWidth;
    draw();
  };
  canvas.onkeydown = e => {
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    x += ((e.key === 'ArrowLeft') - (e.key === 'ArrowRight'))*side/40;
    y += ((e.key === 'ArrowUp') - (e.key === 'ArrowDown'))*side/40;
    draw();
  };
  $('.actions button',crop).onclick = () => crop.close();
  crop.onclose = () => { target = image = drag = null; commit.disabled = false; canvas.width = 1; };
  commit.onclick = async () => {
    const card = target;
    const position = {x,y,side};
    commit.disabled = true;
    try {
      const blob = await new Promise(resolve => canvas.toBlob(resolve,'image/jpeg',.92));
      if (!blob) throw Error();
      if (target !== card || !crop.open) return;
      replaceCrop(card,{id:'local-'+crypto.randomUUID(), url:URL.createObjectURL(blob),blob,crop:position});
      crop.close();
    } catch {
      $('.error',crop).textContent = 'Couldn’t save the crop. Try replacing the photo.';
      commit.disabled = false;
    }
  };

  return adjust;
};
