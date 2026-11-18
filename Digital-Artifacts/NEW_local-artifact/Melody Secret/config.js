// Hardcoded local configuration for Forever Link
export const GIFT_DATA = {
    recipientName: 'My Love',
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
        // Sentences separated by periods or commas automatically scroll like synced lyrics
        fakePersonalText: 'Every moment with you feels like my favorite song on repeat. From our random late-night talks to the quiet moments in between, you have become my favorite part of every single day. There is something I have been holding onto for a while now...',
        confessionLines: [
            'So...',
            "What I'm really trying to say is...",
            'I Love You.',
        ],
    },
    // Set to null if you want to hide the "I feel the same way" button
    instagramUrl: 'https://ig.me/m/your_instagram_username',
    timing: {
        readTime: 2500,
        transitionGap: 800,
    },
    playlist: [
        { file: 'asset/music1.mp3', title: 'Samjho Na' },
        { file: 'asset/music2.mp3', title: 'Paro' },
    ],
};