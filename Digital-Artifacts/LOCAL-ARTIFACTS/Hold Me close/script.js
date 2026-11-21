import { GIFT_DATA } from './editMe.js';

function initializeGift(CONFIG) {

    // =========================================
    // ROMANTIC PIN LOCK CONTROLLER
    // =========================================

    const pinScreen = document.getElementById('pin-lock-screen');
    const pinForm = document.getElementById('pin-form');
    const pinInput = document.getElementById('pin-input');
    const pinBoxes = document.getElementById('pin-boxes');
    const pinBoxItems = [...pinBoxes.querySelectorAll('.pin-box')];
    const pinError = document.getElementById('pin-error');
    const pinButton = document.getElementById('pin-unlock-btn');
    const giftContent = document.getElementById('gift-content');

    const pinConfig = CONFIG.pinLock || {};
    const pinEnabled = pinConfig.enabled === true;

    let pinBusy = false;
    let failedAttempts = 0;
    let cooldownUntil = 0;

    function unlockGift() {
        giftContent.classList.remove('pin-locked');
        giftContent.removeAttribute('inert');

        pinScreen.classList.add('pin-unlocking');
        document.getElementById('start-btn').focus({ preventScroll: true });

        setTimeout(() => {
            pinScreen.classList.add('hidden');
            pinScreen.setAttribute('aria-hidden', 'true');
        }, 700);
    }

    if (!pinEnabled) {
        pinScreen.classList.add('hidden');
        pinScreen.setAttribute('aria-hidden', 'true');
        giftContent.classList.remove('pin-locked');
        giftContent.removeAttribute('inert');
    } else {
        const correctPin = String(pinConfig.pin ?? '');

        if (!/^\d{4}$/.test(correctPin)) {
            pinError.textContent =
                'Please configure a valid 4-digit PIN.';
            pinInput.disabled = true;
            pinButton.disabled = true;
        } else {
            document.getElementById('pin-title').textContent =
                pinConfig.title || 'A Little Love, Locked Away';

            document.getElementById('pin-subtitle').textContent =
                pinConfig.subtitle ||
                'Enter your secret code to unwrap your surprise.';

            document.getElementById('pin-hint').textContent =
                pinConfig.hint ||
                'Made with love, sealed with a secret ♡';

            function updatePinBoxes() {
                const value = pinInput.value;

                pinBoxItems.forEach((box, index) => {
                    box.classList.toggle(
                        'filled',
                        index < value.length
                    );

                    box.classList.toggle(
                        'active',
                        index === value.length &&
                        value.length < 4
                    );
                });
            }

            function resetPin(message) {
                pinError.textContent = message;
                pinBoxes.classList.remove('shake');

                // Restart the shake animation
                void pinBoxes.offsetWidth;
                pinBoxes.classList.add('shake');

                pinInput.value = '';
                updatePinBoxes();

                if (!pinInput.disabled) {
                    pinInput.focus({ preventScroll: true });
                }
            }

            function verifyPin() {
                if (pinBusy || pinInput.disabled) return;

                if (Date.now() < cooldownUntil) {
                    const seconds = Math.ceil(
                        (cooldownUntil - Date.now()) / 1000
                    );

                    pinError.textContent =
                        `Please wait ${seconds}s before trying again.`;
                    return;
                }

                const enteredPin = pinInput.value;

                if (enteredPin.length !== 4) {
                    pinError.textContent =
                        'Enter all four digits, sweetheart ♡';
                    pinInput.focus({ preventScroll: true });
                    return;
                }

                if (enteredPin === correctPin) {
                    pinBusy = true;
                    pinError.textContent = 'A little love, unlocked ♥';
                    pinButton.disabled = true;

                    // Play existing click sound if available
                    const clickAudio =
                        document.getElementById('click-sound');

                    if (clickAudio) {
                        const result = clickAudio.play();
                        if (result) result.catch(() => {});
                    }

                    pinBoxes.classList.add('pin-success');

                    setTimeout(unlockGift, 450);
                    return;
                }

                failedAttempts++;

                if (failedAttempts >= 5) {
                    failedAttempts = 0;
                    cooldownUntil = Date.now() + 30000;

                    resetPin(
                        'Too many tries. Please wait 30 seconds ♡'
                    );
                } else {
                    resetPin(
                        'That little secret doesn’t match. Try again ♡'
                    );
                }
            }

            pinInput.addEventListener('input', () => {
                pinInput.value = pinInput.value
                    .replace(/\D/g, '')
                    .slice(0, 4);

                pinError.textContent = '';
                updatePinBoxes();
            });

            pinForm.addEventListener('submit', (event) => {
                event.preventDefault();
                verifyPin();
            });

            pinBoxes.addEventListener('click', () => {
                pinInput.focus({ preventScroll: true });
            });

            updatePinBoxes();
        }
    }

    // =========================================
    // END PIN LOCK CONTROLLER
    // =========================================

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
    document.getElementById('waiting-text').textContent = `${CONFIG.senderName} is waiting to hold you, ${CONFIG.receiverName}…`;
    document.getElementById('btn-label').textContent = CONFIG.buttonText;
    document.getElementById('final-message').textContent = CONFIG.message;
    document.getElementById('sender-name').textContent = CONFIG.senderName;
    document.title = `A Hug for ${CONFIG.receiverName}`;

    document.getElementById('letter-title').textContent = CONFIG.letter.title;
    document.getElementById('letter-body').textContent = CONFIG.letter.body;

    function setupCard(id, data) {
        const frame = document.createElement('span');
        frame.className = 'polaroid-photo-frame';
        const image = document.createElement('img');
        image.src = data.img;
        image.alt = data.alt;
        frame.appendChild(image);

        const caption = document.createElement('span');
        caption.className = 'polaroid-caption';
        caption.textContent = data.text;
        document.getElementById(id).replaceChildren(frame, caption);
    }

    setupCard('card1', CONFIG.cards[0]);
    setupCard('card2', CONFIG.cards[1]);
    setupCard('card3', CONFIG.cards[2]);

    document.getElementById('waiting-img').src = CONFIG.images.waiting;
    document.getElementById('char-left').src = CONFIG.images.leftChar;
    document.getElementById('char-right').src = CONFIG.images.rightChar;
    document.getElementById('hug-gif').src = CONFIG.images.hugging;

    // --- 2. AUDIO & MUSIC PILL ---
    const bgMusic = document.getElementById('bg-music');
    const musicToggle = document.getElementById('music-toggle');
    const musicLabel = document.getElementById('music-label');

    if (CONFIG.music) {
        bgMusic.src = CONFIG.music;
    }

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
    });

    const clickSound = document.getElementById('click-sound');
    const runSound = document.getElementById('run-sound');
    const yaySound = document.getElementById('yay-sound');
    const paperSound = document.getElementById('paper-sound');
    const swipeSound = document.getElementById('swipe-sound');

    // --- 3. MAIN HUG SEQUENCE ---
    const startBtn = document.getElementById('start-btn');
    const waitingScreen = document.getElementById('waiting-screen');
    const celebrationScreen = document.getElementById('celebration-screen');
    const scrollHint = document.getElementById('scroll-hint');
    const chapterNav = document.getElementById('chapter-nav');
    const bonusSection = document.getElementById('bonus-section');

    const charLeft = document.getElementById('char-left');
    const charRight = document.getElementById('char-right');
    const hugGif = document.getElementById('hug-gif');

    startBtn.addEventListener('click', () => {
        play(clickSound);
        if (CONFIG.music) {
            bgMusic.volume = 0.22;
            play(bgMusic);
            musicToggle.classList.remove('hidden');
        }

        waitingScreen.classList.add('hidden');
        celebrationScreen.classList.remove('hidden');

        // Step 1: Commit off-screen start positions, then run at a steady linear speed
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                play(runSound);
                charLeft.classList.add('rush-in-left');
                charRight.classList.add('rush-in-right');
            });
        });

        // Step 2: Bears reach the center and STOP (at 2.5s)
        setTimeout(() => {
            runSound.pause();
            runSound.currentTime = 0;
        }, 2500);

        // Step 3: After a brief pause together, swap into hug.gif from Frame 1
        setTimeout(() => {
            document.getElementById('dust-cloud').classList.add('dust-active');
            charLeft.classList.add('fade-out');
            charRight.classList.add('fade-out');

            hugGif.src = '';
            hugGif.src = CONFIG.images.hugging;
            hugGif.classList.remove('hidden');

            startConfetti();

            setTimeout(() => {
                charLeft.style.display = 'none';
                charRight.style.display = 'none';
            }, 250);
        }, 2850);

        // Step 4: Reveal love note & unlock interactive storybook scroll
        setTimeout(() => {
            play(yaySound);
            const msgCard = document.getElementById('message-card');
            msgCard.classList.remove('hidden');
            requestAnimationFrame(() => msgCard.classList.add('show-card'));

            scrollHint.classList.remove('hidden-hint');
            scrollHint.style.opacity = '1';
            document.documentElement.classList.add('scroll-unlocked');
            bonusSection.inert = false;
            bonusSection.classList.add('unlocked');
            chapterNav.classList.remove('hidden');
        }, 3600);
    }, { once: true });

    scrollHint.addEventListener('click', () => {
        document.getElementById('chapter-letter').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    // --- 4. INTERACTIVE STORYBOOK SCROLL EFFECTS (3D REVEAL + PARALLAX + NAV) ---
    const chapterDots = document.querySelectorAll('.chapter-dot');
    const snapSections = document.querySelectorAll('.snap-section');

    chapterDots.forEach(dot => {
        dot.addEventListener('click', () => {
            const target = document.getElementById(dot.dataset.target);
            if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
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
            requestAnimationFrame(() => {
                const y = window.scrollY;
                const vh = window.innerHeight;

                // Subtle depth shift on ambient background orbs
                orb1.style.transform = `translate3d(0, ${y * 0.14}px, 0)`;
                orb2.style.transform = `translate3d(0, ${-y * 0.12}px, 0)`;
                orb3.style.transform = `translate3d(${-y * 0.06}px, ${y * 0.08}px, 0)`;

                // Gentle lift & fade on the hero stage as Chapter I rises into view
                if (y < vh * 1.2) {
                    const progress = Math.min(y / vh, 1);
                    heroParallax.style.transform = `translate3d(0, ${y * 0.28}px, 0) scale(${1 - progress * 0.06})`;
                    heroParallax.style.opacity = `${1 - progress * 0.85}`;
                }

                ticking = false;
            });
            ticking = true;
        }
    }, { passive: true });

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
    });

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

            setTimeout(() => {
                clickedCard.classList.remove('animate-back');
            }, 500);

            updateStack();
            if (wasFocused) cardDeck.firstElementChild.focus({ preventScroll: true });
            const count = cardDeck.children.length;
            currentCardNumber = (currentCardNumber % count) + 1;
            deckCounter.textContent = `${currentCardNumber} / ${count}`;
            isCardAnimating = false;
        }, { once: true });
    });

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
}

document.addEventListener('DOMContentLoaded', () => {
    initializeGift(GIFT_DATA);
});
