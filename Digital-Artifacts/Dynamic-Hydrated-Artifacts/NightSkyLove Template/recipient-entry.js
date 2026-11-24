import { applyGiftStyles, mountGift } from './gift.js';
import { loadRecipientGift } from './gift-loader.js';

const envelope = {
    inscription: 'Speed',
    recipient: 'To : My everything ✨✍️',
    addressTitle: 'Address :',
    address: 'In the chest, specifically in the middle-left area, b/w the lungs and protected by the rib cage.',
    sender: 'From : my Heart ',
};
const letter = {
    message: `I made this for the nights I can’t reach over and hold your hand.

Every single star in this sky was just made for you.

Follow the lights, love. I tucked a few of my favourite memories up there.`,
    cta: 'Open Night Sky',
};
const finaleMessage = 'You are my home, my calm, my forever.\nIn the sky full of stars, I will still choose you.';

const storyIntroduction = 'You were halfway through saying bye when I told you I wanted to kiss you. I’d been thinking about it since you took my hand on the walk back.';
const storyClosing = '“Haan,” I wrote. “Can I see you tomorrow?”';

const demo = {
    recipient: 'Aditi',
    story: `${storyIntroduction}

You went quiet for a second. Then you said, “I was hoping you would.” You came a little closer, and I remember the feel of your fingers on my sleeve when you kissed me. It had stopped raining. I could still hear water dripping off the shop awning.

Later, when your “ghar pahunch gaye?” came through, I was sitting on the edge of my bed, still thinking about it.

${storyClosing}`,
    storyPresentation: {
        title: 'Our Story ♡',
        emphasis: new Map([
            [storyIntroduction, 'em'],
            [storyClosing, 'em'],
        ]),
    },
    photos: [
        'assets/demo/demo_img-1.webp', 'assets/demo/demo_img-2.webp',
        'assets/demo/demo_img-3.webp', 'assets/demo/demo_img-4.webp',
        'assets/demo/demo_img-5.webp', 'assets/demo/demo_img-6.webp',
        'assets/demo/demo_img-7.webp', 'assets/demo/demo_img-8.webp',
    ],
    dates: [
        '2025-09-18', '2025-10-04', '2025-10-25', '2025-11-16',
        '2025-12-21', '2026-01-11', '2026-02-14', '2026-03-22',
        '2026-04-19', '2026-05-10', '2026-06-20', '2026-07-12',
    ],
};

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDate(value) {
    if (typeof value !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value) || value.startsWith('0000')) {
        throw new Error('Invalid special date');
    }
    const date = new Date(value + 'T00:00:00Z');
    if (!Number.isFinite(date.getTime()) || !date.toISOString().startsWith(value)) {
        throw new Error('Invalid special date');
    }
    return `${date.getUTCDate()} ${months[date.getUTCMonth()]}`;
}

function mount({ recipient, story, storyPresentation, photos, dates }) {
    const content = document.getElementById('gift-content');
    const scene = document.getElementById('gift-scene');
    const gift = {
        envelope,
        letter: { ...letter, greeting: recipient },
        finaleMessage,
        story,
        storyPresentation,
        photos,
        dates: dates.map(formatDate),
        memoryPrompt: "What's Inside my Heart ??? ",
    };
    content.replaceChildren(scene.content.cloneNode(true));
    content.hidden = false;
    return mountGift(gift);
}

function hydrate(payload, resolveMedia) {
    const { recipient, story, photos, dates } = payload;
    if (typeof recipient !== 'string' || !recipient.trim() || Array.from(recipient).length > 120 ||
        typeof story !== 'string' || !story.trim() || Array.from(story).length > 4000 ||
        !Array.isArray(photos) || photos.length < 1 || photos.length > 8 ||
        !Array.isArray(dates) || dates.length > 12) {
        throw new Error('Invalid Constellation Love personalisation');
    }
    return mount({ recipient, story, photos: photos.map(resolveMedia), dates });
}

applyGiftStyles();
loadRecipientGift({
    templateKey: 'night-sky-love',
    templateVersion: 2,
    mountDemo: () => mount(demo),
    hydrate,
});
