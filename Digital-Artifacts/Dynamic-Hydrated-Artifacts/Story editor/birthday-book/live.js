'use strict';

// Use the same makeSpread(), page CSS and assets as the recipient. Keep a single
// book open and update its text in place so typing doesn't restart animations.
$('.desk').innerHTML = deskArt();
$('#sound').hidden = true;
let previous, update;
function bind(element, action, id) {
  if (!element) return;
  element.onclick = event => {
    event.stopPropagation();
    update(action, id);
  };
  element.classList.add('editable');
}
function paint(data, view, interact) {
  update = interact;
  Object.assign(gift, data);
  const {key,photo,note,cover,focus,caret} = view;
  document.body.classList.toggle('long-name', Math.max(gift.recipientName.length, gift.senderName.length) > 12);
  document.body.dataset.view = key;
  document.body.dataset.focus = focus || '';
  const layout = [key,wide.matches,photo,note,gift.portrait,gift.secondCover,...gift.memories.map(m => m.photo)];
  const redraw = !previous || layout.some((item,i) => item !== previous[i]);
  if (redraw) {
    previous = layout;
    story.unwrapped = story.unsealed = true;
    story.hearts = new Set([0,1,2,3,4]);
    story.photo = photo;
    story.note = note;
    story.read = new Set([note]);
    current = key === 'intro' && wide.matches ? 'present' : key;
    spread = makeSpread(current);
    spread.classList.add('active');
    book.replaceChildren(spread);
    book.dataset.page = current;
    for (const el of $$('.back, .action, .ribbon')) {
      el.tabIndex = -1;
      el.setAttribute('aria-hidden','true');
      bind(el,el.matches('.ribbon') ? 'play' : 'expand');
    }
    for (const el of $$('.lineup button')) bind(el,'pick',Number(el.dataset.id));
    for (const el of $$('.mailbox button')) bind(el,'note',Number(el.dataset.id));
    bind($('.card'),'pick',photo);
    bind($('.reason'),'note',note);
    bind($('.letter'),'letter');
    if (key === 'intro') bind($('.note'),'opening');
    bind($('.cover-art'),'to');
    bind($('.byline'),'from');
    bind($('.collage .first'),'cover',0);
    bind($('.collage .second'),'cover',1);
    bind($('.package-photo'),'cover',0);
    if ($('.cover-art')) $('.cover-art').setAttribute('aria-label','Edit the name on the cover');
    if ($('.card')) $('.card').setAttribute('aria-label','Edit photo ' + (photo+1));
    if (key === 'notes' && !reduced.matches) {
      $('.reason').animate([{opacity:.3,translate:'0 -9px'}, {opacity:1,translate:'0 0'}],{duration:180});
    }
  }
  // Preserve the original inline artwork on both sides of each name.
  const write = (selector, value) => {
    const el = $(selector);
    if (!el) return;
    const node = [...el.childNodes].find(n => n.nodeType === Node.TEXT_NODE);
    if (node && node.data !== value) node.data = value;
  };
  const name = data.recipientName, from = data.senderName;
  write('.cover-title .name', name + '’s');
  write('.byline','Handmade by ' + from + ' ');
  write('.birthday h1 em', name + '!');
  write('.note h2','Hey ' + name + ',');
  write('.note .sign','Love, ' + from + ' ');
  write('.letter h2','Dear ' + name + ',');
  write('.letter .sign','Yours, ' + from + ' ');
  write('.note p',data.note);
  write('.letter div',data.letter);
  write('.reason p',data.reasons[note]);
  write('.card .print span',data.memories[photo].caption);
  $$('.collage .mini').forEach((el,i) => el.classList.toggle('chosen',i === cover && !focus));
  const textBox = $('.letter div, .reason p, .note p:not(.sign)');
  if (textBox && focus) {
    const follow = () => { textBox.scrollTop = caret * (textBox.scrollHeight - textBox.clientHeight); };
    follow();
    window.onresize = follow;
  } else window.onresize = null;
}
window.paintBook = paint;
wide.addEventListener('change', () => window.frameElement.refresh?.());
