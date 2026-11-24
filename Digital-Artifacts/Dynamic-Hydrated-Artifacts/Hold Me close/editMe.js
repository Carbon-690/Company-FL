const captions = ['Forever yours ..', 'My favorite person', 'Home is wherever you are'];
const letterTitle = 'Dearest My Love,';
const defaultMessage = 'Distance means so little when someone means so much. Until I can hold you in person, let this carry all my warmth to you.';
const memoryCard = (img, index) => ({ text: captions[index], img, alt: `Memory ${index + 1}` });

export const demoGift = {
    receiverName: 'Jiya',
    senderName: 'Aaryan',
    message: defaultMessage,
    letter: {
        title: letterTitle,
        body: 'In a world that moves way too fast, you are my favorite place to slow down.\n\nWhenever the days feel heavy or quiet, close your eyes and remember that my arms are always open for you—today, tomorrow, and every day after.',
    },
    cards: captions.map((_, index) => memoryCard(`assets/demo-memory-${index + 1}.jpg`, index)),
};

// Maps the authorized Hold Me Close v2 payload onto the redesigned gift.
export function adaptHoldGift(payload, mediaUrl) {
    const text = (value, limit) => {
        if (typeof value !== 'string' || !value.trim() || [...value].length > limit) {
            throw new Error('Invalid gift text');
        }
        return value;
    };

    const photos = payload?.photos;
    if (!Array.isArray(photos) || photos.length !== 3 || new Set(photos.map(photo => photo?.id)).size !== 3) {
        throw new Error('Invalid gift photos');
    }

    const finalMessage = payload.final_message ?? '';

    return {
        receiverName: text(payload.recipient, 120),
        senderName: text(payload.sender, 120),
        message: typeof finalMessage === 'string' && !finalMessage.trim() ? defaultMessage : text(finalMessage, 1000),
        letter: {
            title: letterTitle,
            body: text(payload.message, 10000),
        },
        cards: photos.map((photo, index) => memoryCard(mediaUrl(photo), index)),
    };
}
