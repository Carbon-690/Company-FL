const dateBounds = 'min="0001-01-01" max="9999-12-31"';

export function field(id, label, {
  type = 'text', required = false, limit, rows, hint, placeholder, pattern, count = false, options,
} = {}) {
  const descriptions = [hint && id + '-hint', id + '-error', count && id + '-count'].filter(Boolean).join(' ');
  const attributes = [
    `id="${id}" aria-describedby="${descriptions}"`,
    required && 'required',
    limit && `maxlength="${limit}"`,
    placeholder && `placeholder="${placeholder}"`,
    pattern && `pattern="${pattern}"`,
  ].filter(Boolean).join(' ');
  let control;
  if (options) {
    control = `<select ${attributes}><option value="">Select</option>
      ${options.map(([value, text]) => `<option value="${value}">${text}</option>`).join('')}
    </select>`;
  } else if (rows) {
    control = `<textarea rows="${rows}" ${attributes}></textarea>`;
  } else {
    control = `<input type="${type}" ${attributes} ${type === 'date' ? dateBounds : 'autocomplete="off"'}
        ${type === 'password' ? 'class="pin" inputmode="numeric"' : ''}>`;
  }
  return `<div class="field">
    <label for="${id}">${label} ${required ? '<span class="required" aria-hidden="true">*</span>' : ''}</label>
    ${hint ? `<p class="hint" id="${id}-hint">${hint}</p>` : ''}
    ${control}
    ${count ? `<p class="hint character-count" id="${id}-count"></p>` : ''}
    <p class="error" id="${id}-error"></p>
  </div>`;
}

function section(id, title, body, description = '', badge = '') {
  return `<section id="${id}" class="form-section" aria-labelledby="${id}-heading">
    <div class="section-head${badge ? ' split' : ''}">
      <div><h2 id="${id}-heading">${title}</h2>${description ? `<p>${description}</p>` : ''}</div>
      ${badge}
    </div>
    ${body}
  </section>`;
}

function names(withSender, recipientLabel = 'Their name') {
  const sender = withSender ? field('sender', 'Your name', { required: true, limit: 120 }) : '';
  const recipient = field('recipient', recipientLabel, { required: true, limit: 120 });
  return section('names', withSender ? 'Your names' : 'Who is it for?',
    `<div class="fields${withSender ? ' pair' : ''}">${sender}${recipient}</div>`,
    withSender ? 'These appear together on the opening screen.' : 'Use the name you want them to see in the gift.');
}

function photoSection(title, description, count, promises = false) {
  const content = promises
    ? Array.from({ length: count }, (_, index) => {
      const s = index + 1;
      return `<div class="promise-pair" role="group" aria-label="Promise and photo ${s}">
        ${field('promise-' + s, 'Promise ' + s, { required: true, rows: 3, limit: 1000, placeholder: 'I promise…' })}
        <div data-promise-photo></div>
      </div>`;
    }).join('')
    : '';
  return section('photo-section', title,
    `<div id="photos" class="${promises ? 'fields' : 'photos'}" data-count="${count}">${content}</div>
    <p class="error" id="photos-error" aria-live="polite"></p>
    <p class="hint photo-help" id="photos-hint">JPG, PNG or WebP, up to 10 MB each.</p>`,
    description, '<span class="count" id="photo-count" role="status"></span>');
}

function finishing(extraFields = '') {
  return section('finishing', 'Finishing touches', `
    <div class="fields">${extraFields}
      ${field('pin', '4-digit gift PIN <span class="optional">(optional)</span>', {
        type: 'password', pattern: '[0-9]{4}', limit: 4, hint: 'They’ll enter this PIN before opening the gift.',
      })}
    </div>`);
}

export const songFormats = ['mp3', 'm4a', 'wav', 'ogg', 'opus', 'aac'];
function musicSection() {
  const songSlots = [1, 2].map(number => `<div class="milestone song-slot">
    <div class="song-row">
      <strong class="song-name" id="song-name-${number}">Song ${number}</strong>
      <label class="button"><span>Choose song</span>
        <input type="file" class="sr-only" aria-label="Choose song ${number}"
          aria-describedby="songs-hint songs-error" accept="${songFormats.map(format => '.' + format).join(',')},audio/*">
      </label>
    </div>
    <audio controls preload="none" aria-label="Preview song ${number}" hidden></audio>
    <div class="song-actions" hidden>
      <button class="button" type="button" data-move>${number === 1 ? 'Move later' : 'Move earlier'}</button>
      <button class="button" type="button" data-remove>Remove song</button>
    </div>
  </div>`).join('');
  return section('songs', 'Your songs', `<div class="fields">
      <label class="choice"><input type="checkbox" id="existing-songs" checked> Use existing songs</label>
      <details class="optional-fields" id="custom-songs">
        <summary>Add your own songs <span class="optional">(optional)</span></summary>
        <div class="fields">
          <p class="hint" id="songs-hint">Add up to two songs in play order. MP3 up to 20 MB, or M4A, WAV, OGG, OPUS or AAC up to 50 MB.</p>
          ${songSlots}
        </div>
      </details>
      <p class="hint" id="saved-songs" hidden>Your custom songs stay in this draft. Uncheck Use existing songs to use them.</p>
      <p class="error" id="songs-error" aria-live="polite"></p>
    </div>`);
}

function specialDates() {
  return section('special-dates', 'Special dates', `
    <div class="fields">
      <div class="fields" id="date-list"></div>
      <p class="error" id="special-dates-error" role="alert"></p>
      <div><button class="button" id="add-date" type="button" aria-describedby="special-dates-error">Add date</button></div>
    </div>`,
    'You can add upto 12 dates');
}

export const gifts = {
  'valentine-edition': {
    title: 'Valentine Edition',
    cover: 'cover.webp',
    photoCount: 5,
    photoError: 'Add five different photos to continue.',
    sample: {
      sender: 'Kabir',
      recipient: 'Aashi',
      meeting: '2025-07-21',
      'meeting-note': 'We met at maths tuition and spent the whole class sharing a pen.',
      date: '2025-09-13',
      'date-note': 'You said you only wanted one momo. I ordered a second plate.',
      proposal: '2025-10-18',
      'proposal-note': 'I finally asked you at the bus stop. You said, “Obviously. Took you long enough.”',
      letter: 'Aashi,\n\nI’d lend you my only pen again. I’d take ten more minutes at our bus stop any day.\n\nLove you,\nKabir',
      promise: 'One plate of momos after tuition, my treat. I’m ordering two plates anyway.',
      bucket: 'Make a shared playlist for the bus ride home',
      'bucket-2': 'Get cold coffee after our last board exam',
      'bucket-3': 'Find matching keychains at the school mela',
      'final-note': 'I practised asking you and still got nervous. Text me when you see this.',
    },
  },
  'hold-me-close': {
    title: 'Hold Me Close',
    cover: 'hold-me-close.webp',
    photoCount: 3,
    photoError: 'Add three different photos to continue.',
    sample: {
      sender: 'Sam', recipient: 'Alex', letter: 'Alex,\n\nI wish I could give you this hug in person. Until then, here’s a little one from me.\n\nLove,\nSam',
      'final-note': 'Keep this hug for a day when you need it.',
    },
    sections: [
      names(true),
      photoSection('Your photos', 'Choose three different photos in the order you want them to appear.', 3),
      section('words', 'Your words', field('letter', 'Letter inside the envelope', {
        required: true, rows: 5, limit: 3000, count: true, hint: 'They’ll read this when they open the envelope.',
      })),
      finishing(field('final-note', 'Message after the hug <span class="optional">(optional)</span>', {
        rows: 2, limit: 1000, hint: 'Leave blank to use the gift’s built-in message.',
      })),
    ],
  },
  'promises-i-made': {
    title: 'Promises I Made',
    cover: 'promises-i-made.webp',
    photoCount: 5,
    photoError: 'Add a different photo for each promise.',
    sample: {
      recipient: 'Alex',
      'promise-1': 'I promise to keep making time for our evening walks.',
      'promise-2': 'I promise to take more photos of the ordinary days.',
      'promise-3': 'I promise to listen when you need to talk.',
      'promise-4': 'I promise to leave you the last bite, sometimes.',
      'promise-5': 'I promise to keep finding reasons to celebrate you.',
    },
    sections: [
      names(false),
      photoSection('Promises and photos', 'Add a different photo to go with each promise.', 5, true),
      finishing(),
    ],
  },
  'warm-of-kiss': {
    title: 'Warm of Kiss',
    cover: 'warm-of-kiss.webp',
    photoCount: 5,
    photoError: 'Add five different photos to continue.',
    sections: [
      photoSection('Your photos', 'Choose five different photos in the order you want them to appear.', 5),
      finishing(),
    ],
  },
  'melody-secret': {
    title: 'Melody Secret',
    cover: 'melody-secret.webp',
    sample: { recipient: 'Alex', letter: 'That first song on the train still makes me think of you. Will you make more memories with me?' },
    sections: [
      names(false),
      section('words', 'Your words', field('letter', 'Proposal message', {
        required: true, rows: 5, limit: 2900, count: true,
      })),
      musicSection(),
      finishing(field('instagram', 'Instagram reply username <span class="optional">(optional)</span>', {
        limit: 30, pattern: '[A-Za-z0-9._]{1,30}', hint: 'Enter the username that should receive their reply, without @ or a link.',
      })),
    ],
  },
  'constellation-love': {
    title: 'Constellation Love',
    cover: 'constellation-love.webp',
    photoCount: 8,
    sequentialPhotos: true,
    photoError: 'Add all eight memory photos to continue.',
    extraSamplePhotos: [
      'assets/constellation-memory-6.webp',
      'assets/constellation-memory-7.webp',
      'assets/constellation-memory-8.webp',
    ],
    sample: {
      recipient: 'Aditi',
      story: `You were halfway through saying bye when I told you I wanted to kiss you. I’d been thinking about it since you took my hand on the walk back.

You went quiet for a second. Then you said, “I was hoping you would.” You came a little closer, and I remember the feel of your fingers on my sleeve when you kissed me. It had stopped raining. I could still hear water dripping off the shop awning.

Later, when your “ghar pahunch gaye?” came through, I was sitting on the edge of my bed, still thinking about it.

“Haan,” I wrote. “Can I see you tomorrow?”`,
    },
    dates: [
      '2025-09-18', '2025-10-04', '2025-10-25', '2025-11-16',
      '2025-12-21', '2026-01-11', '2026-02-14', '2026-03-22',
      '2026-04-19', '2026-05-10', '2026-06-20', '2026-07-12',
    ],
    sections: [
      names(false, 'Recipient’s name'),
      section('words', 'Your words', field('story', 'Our Story', {
        required: true, rows: 7, count: true, hint: 'Your story appears in Star 1 of the gift.',
      })),
      photoSection('Memory photos', 'All eight photos are required. They appear in the order you add them.', 8),
      specialDates(),
      finishing(),
    ],
  },
};
