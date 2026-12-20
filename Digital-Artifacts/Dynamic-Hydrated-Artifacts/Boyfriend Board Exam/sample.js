// The Store shows this fictional example. Delivery never fills personal fields from it.
window.storySample = {
    recipientName: 'Aarav',
    senderName: 'Riya',
    music: 'assets/waltz.mp3',
    letter: 'You said you could ace an exam about us without studying. Obviously, I had to write one.\n\nI’m hoping you do well. I’ve been saving up those hugs.',
    closingNote: 'Next time it rains, let’s get two ginger chais and take another blurry photo. Whatever the marks say, I’d pick you again.',
    questions: [
        {
            question: 'When I say “I’m not hungry”, what do you order?',
            choices: ['Two drinks', 'Fries for both of us', 'Nothing for me', 'An extra momo'],
            answer: 'B',
            reaction: 'I love that you still let me pretend I’m only taking one fry.',
            dare: 'Write me a menu for our next lazy dinner. Name one dish after us.'
        },
        {
            question: 'Which habit of mine started on the walk home from our first date?',
            choices: ['I match your steps', 'I make you race me', 'I slip my hand into yours', 'I pretend I know the way'],
            answer: 'C',
            reaction: 'You slowed down for me. I took it as an invitation.',
            dare: 'Give our first walk together a three-word movie title.'
        },
        {
            question: 'What finally gets you out of bed on our lazy Sundays?',
            choices: ['Me stealing the blanket', 'My alarm', 'The smell of breakfast', 'A forehead kiss'],
            answer: 'A',
            reaction: 'You always get up to steal it right back.',
            dare: 'Leave me a good-morning voice note in your sleepiest voice.'
        },
        {
            question: 'Why do I still keep that blurry photo of us?',
            choices: ['It was our first selfie', 'You made me laugh as it clicked', 'I love what I was wearing', 'It’s the only one from that night'],
            answer: 'B',
            reaction: 'I can hear us laughing every time I look at it.',
            dare: 'Pick a photo of us and tell me what was happening just out of frame.'
        },
        {
            question: 'Where did we stop when it started pouring that night?',
            choices: ['Under the station awning', 'At the corner chai stall', 'In a bookshop', 'In a bus shelter'],
            answer: 'B',
            reaction: 'Two ginger chais and a very good excuse to stay out a little longer.',
            dare: 'Plan a rainy-day date for us with ₹100 and an umbrella.'
        },
        {
            question: 'When you’ve had a rough day, what do I always ask?',
            choices: ['“Want me to come over?”', '“Have you eaten?”', '“Want to talk?”', '“Can I hold you for a bit?”'],
            answer: 'D',
            reaction: 'We can talk whenever. I can hold you right now.',
            dare: 'Give me your tiniest pep talk in your loudest stadium-announcer voice.'
        },
        {
            question: 'What do I always say our dream home needs?',
            choices: ['A swing on the balcony', 'Room for a dog', 'A kitchen we can dance in', 'A window seat'],
            answer: 'C',
            reaction: 'We need just enough room for two people who can’t dance.',
            dare: 'Pick the first song for our kitchen dance and send it to me.'
        },
        {
            question: 'Which of these would I bottle up and keep forever?',
            choices: ['The rose from our first date', 'Our first movie ticket', 'The last fry', 'The feeling of doing nothing together'],
            answer: 'D',
            reaction: 'Even when we do nothing, it’s the part of the day I look forward to.',
            dare: 'Finish this sentence for me. “One day, our ordinary Tuesday will…”'
        }
    ]
};

window.storyFields = {
    recipient: window.storySample.recipientName,
    sender: window.storySample.senderName,
    message: window.storySample.letter,
    closing_note: window.storySample.closingNote,
    questions: window.storySample.questions,
};
