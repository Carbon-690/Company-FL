import { adaptHoldGift, demoGift } from './editMe.js?v=public-demo-2';
import { loadRecipientGift } from './gift-loader.js?v=public-demo';

function initializeGift(config) {
    const content = document.getElementById('gift-content');
    const template = document.getElementById('gift-template');
    content.replaceChildren(template.content.cloneNode(true));

    const listeners = new AbortController();
    const { signal } = listeners;
    const timers = new Set();
    const later = (callback, delay) => {
        const timer = setTimeout(() => {
            timers.delete(timer);
            callback();
        }, delay);
        timers.add(timer);
    };
    const nextFrame = callback => requestAnimationFrame(() => {
        if (!signal.aborted) callback();
    });

    const play = audio => {
        const result = audio.play();
        if (result) result.catch(() => {});
    };

    // --- 0. AMBIENT FLOATING PETALS ---
    const particleContainer = document.getElementById('floating-particles');
    for (let i = 0; i < 16; i++) {
        const petal = document.createElement('div');
        petal.className = 'floating-petal';
        const size = Math.random() * 10 + 8;
        petal.style.width = `${size}px`;
        petal.style.height = `${size}px`;
        petal.style.left = `${Math.random() * 100}vw`;
        petal.style.animationDuration = `${Math.random() * 10 + 12}s`;
        petal.style.animationDelay = `${Math.random() * 10}s`;
        particleContainer.appendChild(petal);
    }

    // --- 1. HYDRATE CONTENT ---
    document.getElementById('waiting-text').textContent = `${config.senderName} is waiting to hold you, ${config.receiverName}…`;
    document.getElementById('final-message').textContent = config.message;
    document.getElementById('sender-name').textContent = config.senderName;
    document.title = `A Hug for ${config.receiverName}`;

    document.getElementById('letter-title').textContent = config.letter.title;
    document.getElementById('letter-body').textContent = config.letter.body;

    function setupCard(id, data) {
        const frame = document.createElement('span');
        frame.className = 'polaroid-photo-frame';
        const image = document.createElement('img');
        image.referrerPolicy = 'no-referrer';
        image.src = data.img;
        image.alt = data.alt;
        frame.appendChild(image);

        const caption = document.createElement('span');
        caption.className = 'polaroid-caption';
        caption.textContent = data.text;
        document.getElementById(id).replaceChildren(frame, caption);
    }

    config.cards.forEach((card, index) => setupCard(`card${index + 1}`, card));

    // --- 2. AUDIO & MUSIC PILL ---
    const bgMusic = document.getElementById('bg-music');
    const musicToggle = document.getElementById('music-toggle');
    const musicLabel = document.getElementById('music-label');

    musicToggle.addEventListener('click', () => {
        if (bgMusic.paused) {
            play(bgMusic);
            musicToggle.classList.remove('paused');
            musicLabel.textContent = 'Playing';
        } else {
            bgMusic.pause();
            musicToggle.classList.add('paused');
            musicLabel.textContent = 'Muted';
        }
    }, { signal });

    const clickSound = document.getElementById('click-sound');
    const runSound = document.getElementById('run-sound');
    const yaySound = document.getElementById('yay-sound');
    const paperSound = document.getElementById('paper-sound');
    const swipeSound = document.getElementById('swipe-sound');

    // --- 3. MAIN HUG SEQUENCE ---
    const startBtn = document.getElementById('start-btn');
    const mainScreen = document.getElementById('main-screen');
    const waitingScreen = document.getElementById('waiting-screen');
    const celebrationScreen = document.getElementById('celebration-screen');
    const scrollHint = document.getElementById('scroll-hint');
    const chapterNav = document.getElementById('chapter-nav');
    const bonusSection = document.getElementById('bonus-section');

    const charLeft = document.getElementById('char-left');
    const charRight = document.getElementById('char-right');
    const hugGif = document.getElementById('hug-gif');
    const hugAnimation = hugGif.getAttribute('src');

    startBtn.addEventListener('click', () => {
        play(clickSound);
        bgMusic.volume = 0.22;
        play(bgMusic);
        musicToggle.classList.remove('hidden');

        waitingScreen.classList.add('hidden');
        celebrationScreen.classList.remove('hidden');
        window.scrollTo({ top: 0, behavior: 'instant' });

        // Step 1: Commit off-screen start positions, then run at a steady linear speed
        nextFrame(() => {
            nextFrame(() => {
                play(runSound);
                charLeft.classList.add('rush-in-left');
                charRight.classList.add('rush-in-right');
            });
        });

        // Step 2: Bears reach the center and STOP (at 2.5s)
        later(() => {
            runSound.pause();
            runSound.currentTime = 0;
        }, 2500);

        // Step 3: After a brief pause together, swap into hug.gif from Frame 1
        later(() => {
            document.getElementById('dust-cloud').classList.add('dust-active');
            charLeft.classList.add('fade-out');
            charRight.classList.add('fade-out');

            hugGif.removeAttribute('src');
            hugGif.src = hugAnimation;
            hugGif.classList.remove('hidden');

            startConfetti();

            later(() => {
                charLeft.style.display = 'none';
                charRight.style.display = 'none';
            }, 250);
        }, 2850);

        // Step 4: Reveal love note & unlock interactive storybook scroll
        later(() => {
            play(yaySound);
            const msgCard = document.getElementById('message-card');
            msgCard.classList.remove('hidden');
            nextFrame(() => msgCard.classList.add('show-card'));

            scrollHint.classList.remove('hidden-hint');
            scrollHint.style.opacity = '1';
            document.documentElement.classList.add('scroll-unlocked');
            bonusSection.hidden = false;
            chapterNav.classList.remove('hidden');
        }, 3600);
    }, { once: true, signal });

    scrollHint.addEventListener('click', () => {
        document.getElementById('chapter-letter').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, { signal });

    // --- 4. INTERACTIVE STORYBOOK SCROLL EFFECTS (3D REVEAL + PARALLAX + NAV) ---
    const chapterDots = document.querySelectorAll('.chapter-dot');
    const snapSections = document.querySelectorAll('.snap-section');

    chapterDots.forEach(dot => {
        dot.addEventListener('click', () => {
            const target = document.getElementById(dot.dataset.target);
            if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, { signal });
    });

    const sectionObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                // Trigger 3D staggered reveal on chapters
                if (entry.target.classList.contains('reveal-chapter')) {
                    entry.target.classList.add('in-view');
                }
                // Highlight matching dot in the side chapter rail
                const id = entry.target.id;
                chapterDots.forEach(dot => {
                    dot.classList.toggle('active', dot.dataset.target === id);
                });
            }
        });
    }, { threshold: 0.45 });

    snapSections.forEach(sec => sectionObserver.observe(sec));

    // Scroll-linked parallax depth for bokeh orbs & hero embrace stage
    const orb1 = document.getElementById('orb-1');
    const orb2 = document.getElementById('orb-2');
    const orb3 = document.getElementById('orb-3');
    const heroParallax = document.getElementById('hero-stage-parallax');

    let ticking = false;
    window.addEventListener('scroll', () => {
        if (!ticking) {
            nextFrame(() => {
                const y = window.scrollY;
                const vh = window.innerHeight;

                // Subtle depth shift on ambient background orbs
                orb1.style.transform = `translate3d(0, ${y * 0.14}px, 0)`;
                orb2.style.transform = `translate3d(0, ${-y * 0.12}px, 0)`;
                orb3.style.transform = `translate3d(${-y * 0.06}px, ${y * 0.08}px, 0)`;

                // Start fading after the full hug message has come into view.
                const fadeStart = Math.max(0, mainScreen.offsetHeight - vh);
                const progress = Math.min(Math.max(0, y - fadeStart) / vh, 1);
                heroParallax.style.transform = `translate3d(0, ${progress * vh * 0.28}px, 0) scale(${1 - progress * 0.06})`;
                heroParallax.style.opacity = `${1 - progress * 0.85}`;

                ticking = false;
            });
            ticking = true;
        }
    }, { passive: true, signal });

    // --- 5. WAX-SEALED ENVELOPE ---
    const envelopeWrapper = document.getElementById('envelope-wrapper');
    const envelope = document.querySelector('.envelope');
    const waxSeal = envelope.querySelector('.wax-seal');
    const letterSheet = document.getElementById('letter-sheet');
    const envelopeHint = document.getElementById('envelope-hint');
    let isEnvelopeOpen = false;

    envelopeWrapper.addEventListener('click', () => {
        if (!isEnvelopeOpen) {
            play(paperSound);
            envelope.classList.add('open');
            letterSheet.inert = false;
            if (document.activeElement === waxSeal) letterSheet.focus({ preventScroll: true });
            waxSeal.inert = true;
            envelopeHint.textContent = 'Scroll down to unwrap your memories';
            isEnvelopeOpen = true;
        }
    }, { signal });

    // --- 6. FANNED POLAROID CARD DECK ---
    const cardDeck = document.getElementById('card-deck');
    const deckCounter = document.getElementById('deck-counter');
    let currentCardNumber = 1;
    let isCardAnimating = false;

    function updateStack() {
        const cards = Array.from(cardDeck.children);
        cards.forEach((card, index) => {
            card.style.zIndex = cards.length - index;
            card.inert = index !== 0;
        });
    }

    updateStack();

    cardDeck.addEventListener('click', (e) => {
        const clickedCard = e.target.closest('.polaroid-card');
        if (isCardAnimating || !clickedCard || clickedCard !== cardDeck.firstElementChild) return;
        isCardAnimating = true;

        swipeSound.currentTime = 0;
        play(swipeSound);

        const direction = Math.random() > 0.5 ? 'animate-right' : 'animate-left';
        clickedCard.classList.add(direction);

        clickedCard.addEventListener('animationend', () => {
            const wasFocused = document.activeElement === clickedCard;
            cardDeck.appendChild(clickedCard);
            clickedCard.classList.remove(direction);
            clickedCard.classList.add('animate-back');

            later(() => {
                clickedCard.classList.remove('animate-back');
            }, 500);

            updateStack();
            if (wasFocused) cardDeck.firstElementChild.focus({ preventScroll: true });
            const count = cardDeck.children.length;
            currentCardNumber = (currentCardNumber % count) + 1;
            deckCounter.textContent = `${currentCardNumber} / ${count}`;
            isCardAnimating = false;
        }, { once: true, signal });
    }, { signal });

    // --- 7. ROSE-GOLD & CRIMSON CONFETTI ---
    function startConfetti() {
        const colors = ['#b83353', '#e89eb0', '#c99a5b', '#ffffff'];
        const container = document.getElementById('confetti-container');
        for (let i = 0; i < 45; i++) {
            const confetti = document.createElement('div');
            confetti.style.position = 'absolute';
            confetti.style.width = `${Math.random() * 6 + 6}px`;
            confetti.style.height = `${Math.random() * 6 + 6}px`;
            confetti.style.borderRadius = i % 2 === 0 ? '50%' : '2px';
            confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
            confetti.style.left = `${Math.random() * 100}vw`;
            confetti.style.top = '-15px';
            confetti.style.animation = `fall ${Math.random() * 3 + 2.5}s ease-in infinite`;
            container.appendChild(confetti);
        }
    }

    return () => {
        listeners.abort();
        timers.forEach(clearTimeout);
        sectionObserver.disconnect();
        content.querySelectorAll('audio').forEach(audio => audio.pause());
        particleContainer.replaceChildren();
        for (const orb of [orb1, orb2, orb3]) orb.style.removeProperty('transform');
        document.documentElement.classList.remove('scroll-unlocked');
        window.scrollTo({ top: 0, behavior: 'instant' });
    };
}

loadRecipientGift({
    templateKey: 'hold-me-close',
    templateVersion: 2,
    hydrate: (payload, mediaUrl) => initializeGift(adaptHoldGift(payload, mediaUrl)),
    mountDemo: () => initializeGift(demoGift),
});
