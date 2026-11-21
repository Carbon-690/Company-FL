export const valentineDemo = {
    recipient: 'My Love',
    coupleNames: 'Veer & My Love',
    // Used for the live "Days / Hours / Mins / Secs" counter (YYYY-MM-DD)
    startTime: new Date('2023-02-14T00:00:00.000Z').getTime(),

    timeline: [
        {
            date: '14 February 2023',
            title: 'The First Meeting',
            desc: 'The moment our eyes met and everything quietly changed.',
        },
        {
            date: '28 February 2023',
            title: 'First Date',
            desc: 'Coffee, nervous smiles, and hours of endless laughter.',
        },
        {
            date: '14 February 2024',
            title: 'The Proposal',
            desc: 'Under the stars, you said yes and made me the happiest person alive!',
        },
    ],

    gallery: [
        'asset/mene1.jpg',
        'asset/mene2.jpg',
        'asset/mene3.jpg',
        'asset/mene4.jpg',
        'asset/mene5.jpg',
    ],

    bucketList: [
        { text: 'Watch the sunrise together from a mountain top', done: true },
        { text: 'Take a spontaneous midnight drive with our favorite playlist', done: false },
        { text: 'Cook a three-course dinner from scratch together', done: false },
        { text: 'Travel to our dream destination hand in hand', done: false },
    ],

    coupon: {
        title: 'Promise Coupon 🎟️',
        text: 'Good for one cozy movie night, your favorite takeout, and zero chores — redeemable anytime!',
    },

    // Multiple cards let the recipient tap through the deck inside the envelope
    messages: [
        'Every single day with you feels like my favorite chapter. Thank you for being my safe place, my best friend, and my greatest adventure.',
        'No matter how busy or chaotic life gets, coming back to you always feels like coming home.',
        'Here is to a lifetime of inside jokes, quiet mornings, and choosing each other every single day. I love you endlessly.',
    ],

    finalMsg: 'Will you be my Valentine?',
    celebrationMsg: 'You are my home and my favorite forever. Thank you for choosing us, today and always. ❤️',

    music: 'asset/music.mp3',
};

// Schema-2 adapter. Dates are displayed and counted from UTC midnight so a
// recipient's timezone cannot shift the calendar dates chosen by the sender.
export function adaptValentineGift(payload, mediaUrl) {
    const text = (value, max) => {
        if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error('Invalid gift');
        return value;
    };
    const calendarDate = value => {
        if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) throw new Error('Invalid date');
        const date = new Date(`${value}T00:00:00.000Z`);
        if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new Error('Invalid date');
        return date;
    };
    if (!payload || !Array.isArray(payload.photos) || payload.photos.length !== 5) throw new Error('Invalid gift');
    const sender = text(payload.sender, 120);
    const recipient = text(payload.recipient, 120);
    const dates = [payload.first_meeting, payload.first_date, payload.proposal_date].map(calendarDate);
    const gallery = payload.photos.map(mediaUrl);
    if (new Set(payload.photos.map(photo => photo.id)).size !== 5) throw new Error('Invalid gift');
    const formatDate = new Intl.DateTimeFormat('en-GB', {
        day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
    });
    return {
        recipient, coupleNames: `${sender} & ${recipient}`, startTime: dates[0].getTime(), gallery,
        timeline: valentineDemo.timeline.map((milestone, index) => ({
            ...milestone, date: formatDate.format(dates[index]),
        })),
        messages: [text(payload.message, 10000)],
        coupon: { title: valentineDemo.coupon.title, text: text(payload.promise, 1000) },
        bucketList: [{ text: text(payload.bucket_list, 2000), done: false }],
        finalMsg: valentineDemo.finalMsg,
        music: valentineDemo.music,
        celebrationMsg: payload.final_message == null || payload.final_message === '' ? 'You make every day feel special. Thank you for choosing us. 💖' : text(payload.final_message, 1000),
    };
}
