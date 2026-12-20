'use strict';

const GIFT_DATA = window.frameElement?.storyData || window.storySample;
const element = id => document.getElementById(id);
const { questions, recipientName, senderName } = GIFT_DATA;
const letters = 'ABCDEF';
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const music = element('music');
const sound = element('sound');
const book = element('book');
const pages = book.querySelectorAll('section');
let opening = false;

function validAnswer(letter, item) {
    return letter?.length === 1 && letters.slice(0, item.choices.length).includes(letter);
}

function validQuestion(item) {
    return item.question?.trim() && item.dare?.trim()
        && Array.isArray(item.choices) && item.choices.length >= 2 && item.choices.length <= 6
        && item.choices.every(choice => choice.trim())
        && validAnswer(item.answer, item);
}

// Only save answers, position and issue date. An editor preview has no key.
const attemptKey = window.frameElement?.storyData ? window.frameElement.attemptKey : 'demo';
const storageKey = attemptKey && 'foreverlink.boyfriend-board-exam.' + attemptKey;

function newAttempt() {
    return { position: 0, answers: [], issued: null };
}

function readAttempt() {
    if (!storageKey) return newAttempt();
    try {
        const saved = JSON.parse(localStorage.getItem(storageKey));
        if (Array.isArray(saved?.answers)
            && saved.answers.length <= questions.length
            && saved.answers.every((letter, i) => validAnswer(letter, questions[i]))
            && (!saved.issued || (Number.isFinite(saved.issued) && saved.answers.length === questions.length))) {
            const { answers, issued } = saved;
            let position = saved.position;
            if (position !== answers.length || position === questions.length) {
                position = Math.max(0, answers.length - 1);
            }
            return { position, answers, issued };
        }
    } catch {
        // The gift can still be played when local storage is disabled.
    }
    return newAttempt();
}

let attempt = readAttempt();

function remember() {
    if (!storageKey) return;
    try {
        localStorage.setItem(storageKey, JSON.stringify(attempt));
    } catch {
        // Keep the in-memory attempt in private browsers that block writes.
    }
}

function showPage(id, animate = true) {
    const page = element(id);
    for (const section of pages) section.hidden = section !== page;
    book.dataset.scene = id;
    page.classList.remove('turn');
    window.scrollTo(0, 0);
    page.querySelector('h1, h2').focus({ preventScroll: true });
    if (animate) {
        // Reset the turn between consecutive questions.
        page.getBoundingClientRect();
        page.classList.add('turn');
    }
}

// Preload short local clips, including when the gift is opened from disk.
const effects = new Map(
    ['letter', 'page', 'hug', 'dare', 'result', 'pop', 'close', 'saved']
        .map(name => [name, new Audio('assets/sfx/' + name + '.mp3')])
);
let activeEffect;
let soundEnabled = null; // No choice yet. Opening the letter starts sound by default.

function playEffect(name) {
    if (!soundEnabled || document.hidden) return;
    // A quick second tap replaces the previous sound, including any pending notes.
    activeEffect?.pause();
    activeEffect = effects.get(name);
    activeEffect.currentTime = 0;
    activeEffect.play().catch(() => {});
}

function pauseAudio() {
    music.pause();
    activeEffect?.pause();
}

function syncAudio() {
    if (!soundEnabled || document.hidden) return pauseAudio();
    // Effects still work without a soundtrack or if its playback is blocked.
    if (GIFT_DATA.music && music.paused) music.play().catch(() => {});
}

function setSound(enabled) {
    soundEnabled = enabled;
    sound.setAttribute('aria-pressed', String(enabled));
    sound.classList.toggle('muted', !enabled);
    sound.title = enabled ? 'Mute sound' : 'Play sound';
    syncAudio();
}

sound.addEventListener('click', () => {
    setSound(!soundEnabled);
    if (soundEnabled) playEffect('pop');
});
document.addEventListener('visibilitychange', syncAudio);
window.addEventListener('pagehide', pauseAudio);
window.addEventListener('pageshow', syncAudio);

function celebrate(anchor, count) {
    if (reducedMotion.matches || !anchor.animate) return;
    const rect = anchor.getBoundingClientRect();
    const charms = ['heart', 'star', 'pearl'];
    for (let i = 0; i < count; i++) {
        const charm = new Image();
        charm.src = 'assets/' + charms[i % charms.length] + '.webp';
        charm.alt = '';
        charm.style.left = rect.left + rect.width / 2 - 11 + 'px';
        charm.style.top = rect.top + rect.height / 2 - 11 + 'px';
        element('sparkles').append(charm);
        const distance = Math.min(220, window.innerWidth * .42);
        const x = (i / (count - 1) * 2 - 1) * distance;
        const y = 48 + Math.random() * 120;
        const motion = charm.animate([
            { transform: 'scale(.2)', opacity: 0 },
            { opacity: 1, offset: .15 },
            { transform: `translate(${x * .78}px, ${-y}px) rotate(${x}deg)`, opacity: .95, offset: .58 },
            { transform: `translate(${x}px, ${40 - y * .4}px) rotate(${x * 1.4}deg) scale(.65)`, opacity: 0 }
        ], { duration: 820 + Math.random() * 260, easing: 'ease-out', fill: 'both' });
        motion.onfinish = () => charm.remove();
    }
}

element('open').addEventListener('click', () => {
    if (opening) return;
    opening = true;
    if (soundEnabled === null) setSound(true);
    playEffect('letter');
    element('start-label').textContent = attempt.issued ? 'View my result'
        : attempt.answers.length ? 'Continue the exam' : 'Start the exam';
    celebrate(document.querySelector('.envelope'), 11);
    element('cover').classList.add('opening');
    window.setTimeout(() => {
        showPage('letter');
        element('cover').classList.remove('opening');
        opening = false;
    }, reducedMotion.matches ? 0 : 610);
});

document.querySelector('.back').addEventListener('click', () => {
    showPage('cover');
    playEffect('page');
});
element('start').addEventListener('click', () => {
    if (attempt.issued) showResult();
    else showQuestion(attempt.position);
});

function score() {
    return attempt.answers.filter((answer, i) => answer === questions[i].answer).length;
}

function countText(number, noun) {
    return number + ' ' + noun + (number === 1 ? '' : 's');
}

function updateProgress() {
    const hugs = score();
    element('hugs').textContent = countText(hugs, 'hug');
    element('dares').textContent = countText(attempt.answers.length - hugs, 'dare');
    const progress = element('progress');
    progress.classList.toggle('many', questions.length > 10);
    progress.replaceChildren();
    questions.forEach((_, i) => {
        const heart = document.createElement('i');
        if (i < attempt.answers.length) heart.className = 'filled';
        else if (i === attempt.position) heart.className = 'current';
        progress.append(heart);
    });
}

function showQuestion(index) {
    if (attempt.position !== index) {
        attempt.position = index;
        remember();
    }
    const item = questions[index];
    element('after').hidden = true;
    element('quiz').classList.remove('marked');
    element('number').textContent = `Question ${index + 1} of ${questions.length}`;
    const setup = element('setup');
    const reveal = element('reveal');
    setup.hidden = false;
    const illustration = examIllustration(index, 'question');
    setup.alt = illustration.alt;
    setup.src = illustration.src;
    reveal.hidden = true;
    reveal.alt = '';
    reveal.removeAttribute('src');
    // Warm just this page's two possible reactions while the recipient thinks.
    if (!attempt.answers[index]) {
        for (const outcome of ['hug', 'dare']) {
            const image = new Image();
            image.src = examIllustration(index, outcome).src;
        }
    }
    element('question').setAttribute('aria-describedby', 'number setup');
    element('question').textContent = item.question;
    const answers = element('answers');
    answers.replaceChildren();
    item.choices.forEach((choice, i) => {
        const option = document.createElement('button');
        option.type = 'button';
        option.className = 'answer';
        const letter = document.createElement('span');
        letter.className = 'choice';
        letter.textContent = letters[i];
        const label = document.createElement('span');
        label.textContent = choice;
        option.append(letter, label);
        option.addEventListener('click', () => {
            if (attempt.answers.length !== index) return;
            attempt.answers.push(letters[i]);
            remember();
            markAnswer();
        });
        answers.append(option);
    });
    updateProgress();
    showPage('quiz', !attempt.answers[index]);
    playEffect('page');
    if (attempt.answers[index]) markAnswer(true);
}

function markAnswer(resuming = false) {
    const oldTop = book.getBoundingClientRect().top;
    const index = attempt.position;
    const item = questions[index];
    const answer = attempt.answers[index];
    const correct = answer === item.answer;
    const outcome = correct ? 'hug' : 'dare';
    const options = element('answers').querySelectorAll('button');
    options.forEach((option, i) => {
        option.disabled = true;
        const picked = answer === letters[i];
        const right = item.answer === letters[i];
        if (right) option.classList.add('correct');
        else if (picked) option.classList.add('wrong');
        const description = [letters[i], item.choices[i]];
        if (picked) description.push('Your answer');
        if (right) description.push('Correct answer');
        option.setAttribute('aria-label', description.join(', '));
    });
    updateProgress();
    element('setup').hidden = true;
    const reveal = element('reveal');
    const illustration = examIllustration(index, outcome);
    reveal.src = illustration.src;
    reveal.alt = illustration.alt;
    reveal.hidden = false;
    element('question').setAttribute('aria-describedby', 'number reveal');
    const feedback = element('after');
    feedback.classList.toggle('earned', correct);
    element('reaction').src = `assets/rules/${outcome}.webp`;
    element('outcome').textContent = correct ? '+1 hug' : 'Your dare';
    element('reply').textContent = correct ? item.reaction || 'I owe you a hug!' : item.dare;
    element('next-label').textContent = index === questions.length - 1 ? 'See my result' : 'Next question';
    element('quiz').classList.add('marked');
    feedback.hidden = false;
    element('next').focus({ preventScroll: true });
    const paper = book.getBoundingClientRect();
    const sceneTop = element('exam-scene').getBoundingClientRect().top;
    const shift = oldTop - paper.top;
    if (shift && !resuming && !reducedMotion.matches && book.animate) {
        book.animate([{ transform: `translateY(${shift}px)` }, { transform: 'translateY(0)' }],
            { duration: 280, easing: 'ease-out' });
    }
    if (!resuming) {
        playEffect(correct ? 'hug' : 'dare');
        if (correct) celebrate(options[letters.indexOf(answer)], 7);
    }
    // Show the next button when it fits, but keep the reaction in view on short screens.
    const scroll = Math.min(sceneTop - 8, Math.max(0, paper.bottom - window.innerHeight + 12));
    if (scroll) {
        window.scrollBy({ top: scroll, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    }
}

element('next').addEventListener('click', () => {
    const nextIndex = attempt.position + 1;
    if (attempt.answers.length !== nextIndex) return;
    if (nextIndex < questions.length) showQuestion(nextIndex);
    else showResult();
});

function assessment(marks) {
    const percent = marks * 100 / questions.length;
    if (percent === 100) return ['A+', 'Full marks! Are you reading my diary?'];
    if (percent >= 85) return ['A', 'You know me down to the last little detail.'];
    if (percent >= 70) return ['B', 'You’ve been paying attention, haven’t you?'];
    if (percent >= 55) return ['C', 'Let’s revise the rest over a long date.'];
    if (percent >= 40) return ['D', 'I volunteer for extra classes. Just us two.'];
    return ['F', 'F is for forever. Let’s study together over chai.'];
}

function showResult() {
    const firstVisit = !attempt.issued;
    if (firstVisit) {
        attempt.issued = Date.now();
        remember();
    }
    const marks = score();
    const [grade, verdict] = assessment(marks);
    element('score').textContent = marks + '/' + questions.length;
    element('grade').textContent = grade;
    element('verdict').textContent = verdict;
    element('date').textContent = new Date(attempt.issued).toLocaleDateString('en-GB', {
        day: 'numeric', month: 'short', year: 'numeric'
    });
    element('download-status').textContent = '';
    showPage('result');
    // The first reveal includes the page turn, grade stamp and celebration.
    playEffect(firstVisit ? 'result' : 'page');
    if (firstVisit) celebrate(document.querySelector('.graduates'), 20);
}

const downloadButton = element('download-result');
const downloadStatus = element('download-status');

downloadButton.addEventListener('click', async () => {
    downloadButton.disabled = true;
    downloadStatus.textContent = 'Preparing your image…';

    try {
        const dares = questions.filter((item, i) => attempt.answers[i] !== item.answer).map(item => item.dare);
        const file = await resultImage({
            recipient: recipientName,
            sender: senderName,
            marks: element('score').textContent,
            grade: element('grade').textContent,
            date: element('date').textContent,
            verdict: element('verdict').textContent,
            hugs: countText(score(), 'hug'),
            dares,
            graduates: document.querySelector('.graduates')
        });
        const url = URL.createObjectURL(file);
        const link = document.createElement('a');
        link.href = url;
        link.download = file.name;
        // Give the browser time to start reading the file before releasing it.
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        link.click();
        downloadStatus.textContent = '';
        playEffect('saved');
    } catch {
        downloadStatus.textContent = 'Couldn’t download the image. Try again.';
    } finally {
        downloadButton.disabled = false;
    }
});

const retry = element('retry-dialog');
element('again').addEventListener('click', () => {
    retry.returnValue = '';
    retry.showModal();
    playEffect('pop');
});
retry.addEventListener('close', () => {
    if (retry.returnValue !== 'again') return playEffect('close');
    attempt = newAttempt();
    remember();
    showQuestion(0);
});

function initialise() {
    if (!recipientName?.trim() || !senderName?.trim() || !Array.isArray(questions)
        || !questions.length || questions.length > examScenes.length || !questions.every(validQuestion)) {
        element('cover').hidden = true;
        sound.hidden = true;
        element('error').hidden = false;
        element('error').textContent = 'This exam is unavailable. Please ask the sender to check the gift.';
        return;
    }
    document.querySelectorAll('[data-recipient]').forEach(label => label.textContent = recipientName);
    document.querySelectorAll('[data-sender]').forEach(label => label.textContent = senderName);
    element('question-count').textContent = countText(questions.length, 'question');
    element('message').textContent = GIFT_DATA.letter;
    element('closing').textContent = GIFT_DATA.closingNote;
    element('closing').parentElement.hidden = !GIFT_DATA.closingNote?.trim();
    if (GIFT_DATA.music) {
        music.src = GIFT_DATA.music;
        music.volume = .36;
    }
    book.dataset.scene = 'cover';
}

initialise();
