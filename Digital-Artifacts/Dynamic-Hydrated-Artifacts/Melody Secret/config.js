// Schema-2 recipient adapter. Only fixed template assets live in this bundle.
export const melodyDemoPayload = {
    recipient: 'My Love',
    message: 'Every moment with you feels like my favorite song on repeat. From our random late-night talks to the quiet moments in between, you have become my favorite part of every single day. There is something I have been holding onto for a while now...',
};

export function adaptMelodyGift(payload, mediaUrl) {
    const text = (value, max) => {
        if (typeof value !== 'string' || !value.trim() || [...value].length > max) throw new Error('Invalid gift');
        return value;
    };
    if (!payload) throw new Error('Invalid gift');
    const tracks = payload.music == null ? [] : payload.music;
    if (!Array.isArray(tracks) || tracks.length > 2) throw new Error('Invalid gift');
    const recipient = text(payload.recipient, 120);
    const message = text(payload.message, 10000);
    const username = payload.instagram == null || payload.instagram === '' ? null : text(payload.instagram, 30);
    if (username && !/^[A-Za-z0-9._]+$/.test(username)) throw new Error('Invalid gift');
    const music = tracks.map(track => mediaUrl(track));
    if (new Set(tracks.map(track => track.id)).size !== music.length) throw new Error('Invalid gift');
    return {
        recipientName: recipient,
        images: { introBackground: 'asset/background.jpg', musicCardBackground: 'asset/burgundy-sky.webp', mainMusicBackground: 'asset/burgundy-sky.webp' },
        assets: { introVideo: 'asset/Bg.mp4', loopVideo: 'asset/Bg1.mp4' },
        audios: { typingSound: 'asset/typewriter.mp3' },
        sequence: { step1: 'Welcome', tiltHint: 'Please rotate your phone', step3: 'Sit & Relax', step4: 'Today, I want to tell you something....', step5: 'interested !! ➳' },
        musicCardText: { fakePersonalText: message, confessionLines: ['So...', "What I'm really trying to say is...", 'I Love You.'] },
        instagramUrl: username ? `https://ig.me/m/${encodeURIComponent(username)}` : null,
        timing: { readTime: 2500, transitionGap: 800 },
        playlist: music.length ? music.map((file, index) => ({ file, title: ['Forever yours', 'Wanna be yours'][index] })) : [
            { file: 'asset/music1.mp3', title: 'Samjho Na' }, { file: 'asset/music2.mp3', title: 'Paro' },
        ],
    };
}
