// Hold Me close schema-2 adapter. This module contains template defaults only.
// It validates the complete payload before any personalized DOM is created.
export function adaptHoldGift(payload, mediaUrl) {
    const text = (value, max) => {
        if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error('Invalid gift');
        return value;
    };
    if (!payload || !Array.isArray(payload.photos) || payload.photos.length !== 3) throw new Error('Invalid gift');
    const receiverName = text(payload.recipient, 200);
    const senderName = text(payload.sender, 200);
    const captions = ['Forever yours ..🌸', 'I Love you 💗', 'My home 🫂💞'];
    const cards = payload.photos.map((photo, index) => ({
        text: captions[index], img: mediaUrl(photo), alt: `Memory ${index + 1}`,
    }));
    if (new Set(payload.photos.map(photo => photo.id)).size !== 3) throw new Error('Invalid gift');
    return {
        receiverName, senderName, buttonText: 'SEND HUG NOW',
        message: payload.final_message == null || payload.final_message === ''
            ? 'Sending you the warmest hug. ❤️' : text(payload.final_message, 10000),
        images: {
            waiting: 'assets/sad_bear.gif', leftChar: 'assets/bear_left.gif',
            rightChar: 'assets/bear_right.gif', hugging: 'assets/hug.gif',
        },
        letter: { title: `To ${receiverName},`, body: text(payload.message, 10000) },
        cards, music: payload.music == null ? null : mediaUrl(payload.music),
    };
}
