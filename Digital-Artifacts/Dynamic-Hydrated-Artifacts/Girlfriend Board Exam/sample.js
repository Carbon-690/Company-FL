// The Store shows this fictional example. Delivery never fills personal fields from it.
window.storySample = {
    recipientName: 'Riya',
    senderName: 'Aarav',
    music: 'assets/waltz.mp3',
    letter: 'You keep saying you know me better than I know myself. So I made you a little exam.\n\nBetween us, I’m hoping you get every single one right. I could use the hugs.',
    closingNote: 'My favourite thing about us? I still get excited when your name lights up my phone.',
    questions: [
        {
            question: 'What do I always steal from your plate?',
            choices: ['The last momo', 'Your fries', 'A bite of dessert', 'The crispy bits'],
            answer: 'B',
            reaction: 'And somehow you still order a small.',
            dare: 'Give me a new nickname and use it for the rest of today.'
        },
        {
            question: 'Where did I first hold your hand?',
            choices: ['In the cinema', 'At the bus stop', 'Crossing the road', 'On the college steps'],
            answer: 'C',
            reaction: 'The road ended. We kept holding hands.',
            dare: 'Tell me what you first thought of me, in just three words.'
        },
        {
            question: 'My “five more minutes” usually turns into…',
            choices: ['Half an hour', 'Exactly five minutes', 'An entire afternoon'],
            answer: 'A',
            reaction: 'You’ve started setting my alarms early.',
            dare: 'Record your best impression of me trying to wake up.'
        },
        {
            question: 'Which photo of us is still my favourite?',
            choices: ['The wedding selfie', 'Our café date', 'The one in the lift', 'The blurry one in the rain'],
            answer: 'D',
            reaction: 'We were soaked. You were laughing so hard.',
            dare: 'Pick a photo of us and tell me one thing the camera missed.'
        },
        {
            question: 'What do I order every time it rains?',
            choices: ['Hot chocolate', 'Ginger chai', 'Cold coffee', 'Masala Maggi'],
            answer: 'B',
            reaction: 'Two cups, extra ginger. You know the drill.',
            dare: 'Plan a rainy-day date for us on a budget of ₹100.'
        },
        {
            question: 'When I’ve had a bad day, what helps most?',
            choices: ['A long, quiet hug', 'A pep talk', 'A funny reel', 'A walk by myself'],
            answer: 'A',
            reaction: 'I think we should practise this one.',
            dare: 'Make up a tiny pep talk for me in your most dramatic voice.'
        },
        {
            question: 'What did I do after our first date?',
            choices: ['Called my best friend', 'Missed my train', 'Took the long way home', 'Wrote you a poem'],
            answer: 'C',
            reaction: 'I wanted ten more minutes to replay it all.',
            dare: 'Send me a song that takes you back to our first date.'
        },
        {
            question: 'Which little moment would I bottle up forever?',
            choices: ['Our midnight calls', 'Dancing in the kitchen', 'Our Sunday walks', 'All of them, obviously'],
            answer: 'D',
            reaction: 'Every ordinary day with you is a keeper.',
            dare: 'Finish this sentence for me. “One day, you and I will…”'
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
