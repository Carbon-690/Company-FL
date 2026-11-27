// Hardcoded local configuration for Forever Link
const GIFT_DATA = {
    recipientName: 'My Love',
    pin: '2749', // Use a four-digit string, or null to skip the PIN screen.
    images: {
        introBackground: 'asset/background.jpg',
        musicCardBackground: 'asset/card_bg1.jpg',
        mainMusicBackground: 'asset/musicCard_bg.jpg',
    },
    assets: {
        introVideo: 'asset/Bg.mp4',
        loopVideo: 'asset/Bg1.mp4',
    },
    audios: {
        typingSound: 'asset/typewriter.mp3',
    },
    sequence: {
        step1: 'Welcome',
        step2: 'My Love  ',
        tiltHint: 'Please rotate your phone',
        step3: 'Sit & Relax',
        step4: 'Today, I want to tell you something....',
        step5: 'interested !! ➳  ',
    },
    musicCardText: {
        // The message scrolls in short phrases timed to the music.
        fakePersonalText: `Every moment with you feels like my favorite song on repeat. From our random late-night talks to the quiet moments in between, you have become my favorite part of every single day. Sometimes we say goodnight and keep talking anyway. Those are the nights I catch myself smiling long after I put my phone down.

I've almost told you how I feel a dozen times. If you were sitting beside me right now, I'd need to take a deep breath. Would you go on a date with me? I'd love to spend an evening with you somewhere we can talk until we forget to check the time. There's one more thing I want you to hear...`,
        confessionLines: [
            'So...',
            "What I'm really trying to say is...",
            'I Love You',
        ],
    },
    // Set this to your full HTTPS Instagram DM link to enable the "I feel the same way" button.
    instagramUrl: null,
    timing: {
        readTime: 2500, // Hold the first reveal line for this many milliseconds.
        transitionGap: 800,
    },
    playlist: [
        { file: 'asset/music1.mp3', title: 'Samjho Na' },
        { file: 'asset/music2.mp3', title: 'Paro' },
    ],
};
