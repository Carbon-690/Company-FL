// Hardcoded local configuration for Our Love Story (Valentine Edition)
export const GIFT_DATA = {

    // 4-digit PIN lock
    pin: {
        enabled: true,
        code: '1402'
    },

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

    // Local image paths inside your asset/ folder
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

    // Set to null if you want no background music
    music: 'asset/music.mp3',
};