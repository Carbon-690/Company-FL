// Schema-2 adapter. Dates are displayed and counted from UTC midnight so a
// recipient's timezone cannot shift the calendar dates chosen by the sender.
export function adaptValentineGift(payload, mediaUrl) {
    const text = (value, max) => {
        if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error('Invalid gift');
        return value;
    };
    const calendarDate = value => {
        if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Invalid date');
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
    const titles = ['The First Meeting', 'First Date', 'The Proposal'];
    const descriptions = ['The moment our eyes met.', 'Coffee and endless laughter.', 'Under the stars, you said yes!'];
    return {
        recipient, coupleNames: `${sender} & ${recipient}`, startTime: dates[0].getTime(), gallery,
        timeline: dates.map((date, index) => ({ date: new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date), title: titles[index], desc: descriptions[index] })),
        messages: [text(payload.message, 10000)],
        coupon: { title: 'Promise Coupon ✨', text: text(payload.promise, 1000) },
        bucketList: [{ text: text(payload.bucket_list, 2000), done: false }],
        finalMsg: 'Will you be my Valentine?',
        celebrationMsg: payload.final_message == null || payload.final_message === '' ? 'You make every day feel special. Thank you for choosing us. 💖' : text(payload.final_message, 1000),
    };
}
