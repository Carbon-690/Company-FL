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
    message: 'You are my calm, my home, my forever.\nEvery single star in this sky was made just for you.\n\nI will always choose you.',
    cta: 'Open Night Sky',
};

const storyIntroduction = 'Some stories begin quietly, yet become the most beautiful part of our lives.';
const storyPromise = "That when I look back on those days, you'll be there in the memories too.";
const storyClosing = "And if I could go back to that first day, I'd still lend you that pen. Every single time. ♡";

const demo = {
    recipient: 'Avery',
    story: `${storyIntroduction}

I still remember the day we met. Not because something extraordinary happened, but because neither of us knew how much that ordinary day would eventually mean.

It started with a borrowed pen, a random conversation outside our college classroom, and two people who had absolutely no idea they were about to become so important to each other.

At first, you were just another name in my notifications. Then came the silly conversations, the unexpected calls, the teasing, and those little “ghar pahunch gaye?” messages. Somewhere between sharing memes and telling each other about our days, talking to you became my favourite part of the evening.

I don't remember the exact moment I fell for you. Maybe it was when you remembered something I'd mentioned weeks ago. Maybe it was that rainy afternoon when we shared chai and talked about absolutely nothing. Or maybe it happened slowly, in a hundred little moments I didn't realise were turning into memories.

I remember our first proper outing, how we both pretended not to be nervous. The crowded streets, the terrible pictures we took, the way we kept finding excuses to walk a little longer because neither of us wanted to say goodbye yet.

Of course, not every chapter has been easy. We've misunderstood each other, had our stubborn moments, and sometimes struggled to find the right words. But we've also learned to listen, apologise, and choose kindness even when things aren't perfect.

And that's what makes us special to me.

It's not just the birthdays, the surprises, or the beautiful pictures. It's knowing your coffee order, recognising your mood from a single message, celebrating your smallest achievements, and being able to sit together in comfortable silence.

We started as two strangers with separate worlds. Now, somehow, your stories have become part of mine.

I don't know exactly what the future looks like. There are so many places we haven't visited, conversations we haven't had, and memories we haven't made.

But whenever I think about the chapters still waiting to be written, there's one thing I quietly hope for.

${storyPromise}

${storyClosing}`,
    storyPresentation: {
        title: 'Our Story ♡',
        emphasis: new Map([
            [storyIntroduction, 'em'],
            [storyPromise, 'strong'],
            [storyClosing, 'em'],
        ]),
    },
    photos: [
        'assets/demo/demo_img-1.webp', 'assets/demo/demo_img-2.webp',
        'assets/demo/demo_img-3.webp', 'assets/demo/demo_img-4.webp',
        'assets/demo/demo_img-5.webp', 'assets/demo/demo_img-6.webp',
        'assets/demo/demo_img-7.webp', 'assets/demo/demo_img-8.webp',
    ],
    dates: ['2025-09-18', '2025-10-04'],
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
