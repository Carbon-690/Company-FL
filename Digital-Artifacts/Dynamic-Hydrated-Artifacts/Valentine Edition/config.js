const valentineTemplate = {
    timeline: [
        {
            title: 'The First Meeting',
            desc: 'The moment our eyes met and everything quietly changed.',
        },
        {
            title: 'First Date',
            desc: 'Coffee, nervous smiles, and hours of endless laughter.',
        },
        {
            title: 'The Proposal',
            desc: 'Under the stars, you said yes and made me the happiest person alive!',
        },
    ],
    couponTitle: 'Promise Coupon 🎟️',
    finalMsg: 'Will you be my Valentine?',
    celebrationTitle: 'You are my home',
    music: 'asset/music.mp3',
};

export const valentineDemo = {
    recipient: 'Aashi',
    coupleNames: 'Kabir & Aashi',
    // Used for the live "Days / Hours / Mins / Secs" counter (YYYY-MM-DD)
    startTime: new Date('2025-07-21T00:00:00.000Z').getTime(),

    timeline: [
        {
            date: '21 July 2025',
            title: 'The Pen at Tuition',
            desc: 'You asked for a spare pen at maths tuition. I gave you the only one I had, so we spent the rest of class passing it back and forth.',
        },
        {
            date: '13 September 2025',
            title: 'Our First Momo Date',
            desc: 'You said you only wanted one momo and ate four. I was too nervous to ask if this counted as a date, so I just ordered another plate.',
        },
        {
            date: '18 October 2025',
            title: 'Official at the Bus Stop',
            desc: 'I finally asked if we were dating. You said, “Haan, obviously. Took you long enough.” Then your bus came before I could say anything back.',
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
        { text: 'Make a shared playlist for the bus ride home', done: false },
        { text: 'Get cold coffee after our last board exam', done: false },
        { text: 'Find matching keychains at the school mela', done: false },
    ],

    coupon: {
        title: 'Momos on Me 🥟',
        text: 'One plate of momos after tuition, my treat. If you say “bas ek”, I’m ordering two plates anyway.',
    },

    messages: [
        `Aashi,

I’d lend you my only pen again. Though next time I’m bringing a spare so Sir can’t catch us passing it back and forth.

You always text “ghar pahunch ke bata” even though my stop is two minutes from yours. I act like it’s obvious, but I always look for that text.

I like the big days too, but honestly I’d take ten more minutes at our bus stop any day.

Love you,
Kabir`,
    ],

    finalMsg: 'Aashi, will you be my Valentine?',
    celebrationTitle: 'Okay, I’m blushing',
    celebrationMsg: 'I practised asking you and still got nervous. Text me when you see this. I want to hear you laugh.',

    music: valentineTemplate.music,
};

// Schema-2 adapter. Dates are displayed and counted from UTC midnight so a
// recipient's timezone cannot shift the calendar dates chosen by the sender.
export function adaptValentineGift(payload, mediaUrl) {
    const text = (value, max) => {
        if (typeof value !== 'string' || !value.trim() || [...value].length > max) throw new Error('Invalid gift');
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
    const extra = payload.bucket_list_extra ?? [];
    if (!Array.isArray(extra) || extra.length > 2) throw new Error('Invalid gift');
    const descriptions = ['first_meeting_note', 'first_date_note', 'proposal_note'];
    const formatDate = new Intl.DateTimeFormat('en-GB', {
        day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
    });
    return {
        recipient, coupleNames: `${sender} & ${recipient}`, startTime: dates[0].getTime(), gallery,
        timeline: valentineTemplate.timeline.map((milestone, index) => ({
            ...milestone, date: formatDate.format(dates[index]),
            desc: payload[descriptions[index]] ? text(payload[descriptions[index]], 240) : milestone.desc,
        })),
        messages: [text(payload.message, 10000)],
        coupon: { title: valentineTemplate.couponTitle, text: text(payload.promise, 1000) },
        bucketList: [payload.bucket_list, ...extra].map(item => ({ text: text(item, 2000), done: false })),
        finalMsg: valentineTemplate.finalMsg,
        celebrationTitle: valentineTemplate.celebrationTitle,
        music: valentineTemplate.music,
        celebrationMsg: payload.final_message == null || payload.final_message === '' ? 'You make every day feel special. Thank you for choosing us. 💖' : text(payload.final_message, 1000),
    };
}
