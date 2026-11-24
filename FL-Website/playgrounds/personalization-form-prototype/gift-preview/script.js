import { adaptValentineGift } from './config.js';

function initializeGift(CONFIG) {
    const content = document.getElementById('gift-content');
    const scenes = document.getElementById('gift-scenes');
    content.replaceChildren(scenes.content.cloneNode(true));
    const listeners = new AbortController();
    const timeouts = new Set();
    const intervals = new Set();
    const observers = [];
    const confetti = window.confetti?.create(null, { resize: true, useWorker: false });
    let scrollFrame;

    const scheduleTimeout = (callback, delay) => {
        const id = window.setTimeout(() => {
            timeouts.delete(id);
            callback();
        }, delay);
        timeouts.add(id);
    };
    const scheduleInterval = (callback, delay) => {
        const id = window.setInterval(callback, delay);
        intervals.add(id);
        return id;
    };
    const stopInterval = (id) => {
        window.clearInterval(id);
        intervals.delete(id);
    };
    const observeIntersections = (callback, options) => {
        const observer = new IntersectionObserver(callback, options);
        observers.push(observer);
        return observer;
    };

    const on = (target, name, callback, options = {}) =>
        target.addEventListener(
            name,
            callback,
            { ...(typeof options === 'boolean' ? { capture: options } : options), signal: listeners.signal }
        );

    const node = (tag, className = '', text) => {
        const element = document.createElement(tag);
        element.className = className;
        if (text !== undefined) element.textContent = text;
        return element;
    };

    const makeInteractive = (element, handler) => {
        element.setAttribute('role', 'button');
        element.setAttribute('tabindex', '0');
        on(element, 'click', handler);
        on(element, 'keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handler(e);
            }
        });
    };

    document.title = `Our love story ❤️ ${CONFIG.recipient}`;
    content.querySelectorAll('[data-template-src]').forEach(audio => {
        audio.src = audio.dataset.templateSrc;
    });

    const bgMusicEl = document.getElementById('bg-music');
    const musicToggleBtn = document.getElementById('music-toggle');
    if (CONFIG.music) {
        bgMusicEl.src = CONFIG.music;
    } else if (musicToggleBtn) {
        musicToggleBtn.style.display = 'none';
    }

    // Haptic Engine
    const triggerHaptic = (type = 'light') => {
        if (!navigator.vibrate) return;
        if (type === 'light') navigator.vibrate(10);
        if (type === 'medium') navigator.vibrate(30);
        if (type === 'heavy') navigator.vibrate([30, 50, 30]);
    };

    // =========================================
    // 1. STORYBOOK CHAPTER OBSERVER & PARALLAX
    // =========================================
    const CHAPTER_THEMES = {
        blush: ['#fff5f7', '#fce4ec'],
        rose: ['#fff0f4', '#f8bbd0'],
        champagne: ['#fff8f2', '#ffe0e6'],
        peach: ['#fff5ef', '#ffd6e0'],
        gold: ['#fff9eb', '#ffe3ec'],
        velvet: ['#fce8ee', '#f3c6d3'],
        twilight: ['#f8dce5', '#eab8c8'],
    };

    function initStorybookScroll() {
        const chapters = Array.from(document.querySelectorAll('.story-chapter'));

        const startBtn = document.getElementById('start-journey-btn');
        if (startBtn) {
            on(startBtn, 'click', () => {
                document.getElementById('chapter-timeline')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        }

        // Activate chapters & shift ambient palette as recipient scrolls
        const chapterObserver = observeIntersections((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const chapter = entry.target;
                    chapter.classList.add('active');

                    // Release deal stagger after gallery finishes dealing so flips stay snappy
                    if (chapter.id === 'chapter-gallery' && !chapter.classList.contains('dealt')) {
                        scheduleTimeout(() => chapter.classList.add('dealt'), 950);
                    }

                    // Morph ambient gradient palette per chapter
                    const theme = CHAPTER_THEMES[chapter.dataset.theme];
                    if (theme) {
                        document.documentElement.style.setProperty('--bg-start', theme[0]);
                        document.documentElement.style.setProperty('--bg-end', theme[1]);
                    }

                    // Deepen spotlight vignette for the final proposal
                    document.body.classList.toggle('finale-atmosphere', chapter.id === 'chapter-finale');
                }
            });
        }, { threshold: 0.35 });

        chapters.forEach(ch => chapterObserver.observe(ch));

        // Scroll Progress Ribbon + Parallax Bokeh Depth
        const orb1 = document.getElementById('orb-1');
        const orb2 = document.getElementById('orb-2');
        const orb3 = document.getElementById('orb-3');
        let ticking = false;

        on(window, 'scroll', () => {
            if (!ticking) {
                scrollFrame = window.requestAnimationFrame(() => {
                    const scrollTop = document.documentElement.scrollTop || document.body.scrollTop;
                    const scrollHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
                    const scrollPercent = scrollHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / scrollHeight) * 100)) : 0;
                    document.getElementById('scroll-progress').style.width = `${scrollPercent}%`;

                    if (orb1) orb1.style.transform = `translate3d(${Math.sin(scrollTop * 0.002) * 24}px, ${scrollTop * 0.12}px, 0)`;
                    if (orb2) orb2.style.transform = `translate3d(${Math.cos(scrollTop * 0.002) * -28}px, ${-scrollTop * 0.1}px, 0)`;
                    if (orb3) orb3.style.transform = `translate3d(0, ${scrollTop * 0.06}px, 0)`;

                    ticking = false;
                });
                ticking = true;
            }
        }, { passive: true });
    }

    // =========================================
    // 2. LIVE LOVE TIMER & 3D CARD TILT
    // =========================================
    function startTimer() {
        const update = () => {
            const diff = Math.max(0, Date.now() - CONFIG.startTime);
            document.getElementById('days').innerText = Math.floor(diff / (1000 * 60 * 60 * 24));
            document.getElementById('hours').innerText = Math.floor((diff / (1000 * 60 * 60)) % 24);
            document.getElementById('minutes').innerText = Math.floor((diff / 1000 / 60) % 60);
            document.getElementById('seconds').innerText = Math.floor((diff / 1000) % 60);
        };
        update();
        scheduleInterval(update, 1000);

        const timerGrid = document.getElementById('love-timer');
        const boxes = document.querySelectorAll('.time-box');
        if (timerGrid && boxes.length) {
            on(timerGrid, 'mousemove', (e) => {
                const rect = timerGrid.getBoundingClientRect();
                const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
                const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
                boxes.forEach(box => {
                    box.style.transform = `rotateY(${nx * 8}deg) rotateX(${-ny * 8}deg)`;
                });
            });
            on(timerGrid, 'mouseleave', () => {
                boxes.forEach(box => {
                    box.style.transform = '';
                });
            });
        }
    }

    // =========================================
    // 3. TIMELINE SCROLL PING & SPINE DRAW
    // =========================================
    function initTimelineObserver() {
        const timelineContainer = document.getElementById('timeline-container');
        const cards = Array.from(document.querySelectorAll('.timeline-card'));
        let maxReachedIndex = -1;

        const pingObserver = observeIntersections((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('in-view', 'ping-active');
                    triggerHaptic('light');

                    const activeIndex = cards.indexOf(entry.target);
                    if (activeIndex > maxReachedIndex) {
                        maxReachedIndex = activeIndex;
                        const progress = ((maxReachedIndex + 1) / cards.length) * 100;
                        timelineContainer.style.setProperty('--line-progress', `${Math.min(100, progress)}%`);
                    }
                }
            });
        }, {
            threshold: 0.25,
            rootMargin: '0px 0px -15% 0px'
        });

        cards.forEach(card => pingObserver.observe(card));
    }

    // =========================================
    // 4. HYDRATE DYNAMIC CONTENT
    // =========================================
    function spawnHeartSparks(originEl) {
        const rect = originEl.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const symbols = ['💖', '✨', '💕'];

        for (let i = 0; i < 5; i++) {
            const spark = document.createElement('span');
            spark.className = 'mini-heart-spark';
            spark.textContent = symbols[i % symbols.length];
            spark.style.left = `${cx}px`;
            spark.style.top = `${cy}px`;
            spark.style.setProperty('--dx', `${(Math.random() - 0.5) * 70}px`);
            content.appendChild(spark);
            scheduleTimeout(() => spark.remove(), 850);
        }
    }

    function initContent() {
        document.querySelectorAll('[data-couple-names]').forEach(element => {
            element.textContent = CONFIG.coupleNames;
        });
        document.getElementById('final-msg').innerText = CONFIG.finalMsg;
        document.getElementById('celebration-title').textContent = CONFIG.celebrationTitle;

        // Timeline
        const tContainer = document.getElementById('timeline-container');
        tContainer.innerHTML = '';
        CONFIG.timeline.forEach((item, index) => {
            const div = document.createElement('div');
            div.className = `timeline-card ${index % 2 === 0 ? 'left' : 'right'}`;
            const inner = node('div', 'content');
            inner.append(
                node('span', 'date-badge', item.date),
                node('h3', '', item.title),
                node('p', '', item.desc)
            );
            div.append(inner);
            tContainer.appendChild(div);
        });

        initTimelineObserver();

        // Fanned Polaroid Gallery
        const gContainer = document.getElementById('gallery-container');
        gContainer.innerHTML = '';
        CONFIG.gallery.forEach((imgSrc, idx) => {
            const card = document.createElement('div');
            card.className = 'gallery-card';
            card.style.setProperty('--card-idx', idx);
            card.style.setProperty('--deal-rot', `${idx % 2 === 0 ? -7 : 7}deg`);
            card.setAttribute('aria-label', `Memory photo ${idx + 1}`);

            const back = node('div', 'gallery-back');
            const photo = node('img');
            photo.src = imgSrc;
            photo.alt = `Captured memory ${idx + 1}`;
            photo.loading = 'lazy';
            back.append(photo);
            card.append(node('div', 'gallery-front'), back);

            makeInteractive(card, () => {
                card.classList.toggle('flipped');
                playSound('sfx-flip');
                triggerHaptic('light');
            });
            gContainer.appendChild(card);
        });

        // Bucket List with Mini Heart Sparks
        const bList = document.getElementById('bucket-list');
        bList.innerHTML = '';
        CONFIG.bucketList.forEach((item, idx) => {
            const div = document.createElement('div');
            div.className = `bucket-item ${item.done ? 'done' : ''}`;
            div.style.setProperty('--item-idx', idx);
            div.style.setProperty('--slide-from', idx % 2 === 0 ? '-36px' : '36px');

            const box = node('div', 'checkbox');
            div.append(box, node('span', '', item.text));

            makeInteractive(div, () => {
                const becameDone = div.classList.toggle('done');
                playSound('sfx-pop');
                triggerHaptic('light');
                if (becameDone) spawnHeartSparks(box);
            });
            bList.appendChild(div);
        });

        scheduleTimeout(() => setupScratchCard(CONFIG.coupon.title, CONFIG.coupon.text), 0);
        setupCards();
    }

    // =========================================
    // 5. SCRATCH CARD (RESIZE-SAFE + CONFETTI)
    // =========================================
    function setupScratchCard(title, text) {
        document.getElementById('coupon-title').innerText = title;
        document.getElementById('coupon-text').innerText = text;
        const canvas = document.getElementById('scratch-canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const container = document.querySelector('.scratch-card');
        const instruction = document.getElementById('scratch-instruction');

        let isDrawing = false;
        let soundPlayed = false;
        let isRevealed = false;
        let hasStartedScratching = false;

        const paintFoil = () => {
            if (isRevealed || hasStartedScratching) return;
            canvas.width = container.offsetWidth || 340;
            canvas.height = container.offsetHeight || 180;

            ctx.globalCompositeOperation = 'source-over';
            ctx.fillStyle = '#e4dce0';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#7a626b';
            ctx.font = '700 18px Quicksand';
            ctx.textAlign = 'center';
            ctx.fillText('Scratch Here ✨', canvas.width / 2, canvas.height / 2 + 6);
        };

        paintFoil();
        on(window, 'resize', paintFoil);

        const checkReveal = () => {
            if (isRevealed) return;
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const pixels = imageData.data;
            let transparentPixels = 0;

            for (let i = 3; i < pixels.length; i += 4) {
                if (pixels[i] === 0) transparentPixels++;
            }

            const clearPercentage = (transparentPixels / (canvas.width * canvas.height)) * 100;
            if (clearPercentage > 55) {
                isRevealed = true;
                triggerHaptic('heavy');
                playSound('sfx-pop');
                if (instruction) instruction.textContent = 'Surprise unlocked! 🎉';

                const rect = container.getBoundingClientRect();
                confetti?.({
                    particleCount: 45,
                    spread: 70,
                    origin: {
                        x: (rect.left + rect.width / 2) / window.innerWidth,
                        y: (rect.top + rect.height / 2) / window.innerHeight
                    }
                });

                canvas.style.transition = 'opacity 0.6s ease-out';
                canvas.style.opacity = '0';
                scheduleTimeout(() => canvas.remove(), 600);
            }
        };

        const scratch = (x, y) => {
            if (isRevealed) return;
            if (!hasStartedScratching) {
                hasStartedScratching = true;
                container.classList.add('scratched');
            }
            ctx.globalCompositeOperation = 'destination-out';
            ctx.beginPath();
            ctx.arc(x, y, 26, 0, Math.PI * 2);
            ctx.fill();

            if (!soundPlayed) {
                playSound('sfx-scratch');
                soundPlayed = true;
                scheduleTimeout(() => { soundPlayed = false; }, 150);
            }
        };

        const getCoords = (e) => {
            const rect = canvas.getBoundingClientRect();
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;
            const scaleX = canvas.width / rect.width;
            const scaleY = canvas.height / rect.height;
            return {
                x: (clientX - rect.left) * scaleX,
                y: (clientY - rect.top) * scaleY
            };
        };

        on(canvas, 'mousedown', (e) => { isDrawing = true; const c = getCoords(e); scratch(c.x, c.y); });
        on(canvas, 'mousemove', (e) => { if (isDrawing) { const c = getCoords(e); scratch(c.x, c.y); } });
        on(canvas, 'mouseup', () => { if (isDrawing) { isDrawing = false; checkReveal(); } });
        on(canvas, 'mouseleave', () => { if (isDrawing) { isDrawing = false; checkReveal(); } });

        on(canvas, 'touchstart', (e) => { isDrawing = true; e.preventDefault(); const c = getCoords(e); scratch(c.x, c.y); }, { passive: false });
        on(canvas, 'touchmove', (e) => { if (isDrawing) { e.preventDefault(); const c = getCoords(e); scratch(c.x, c.y); } }, { passive: false });
        on(canvas, 'touchend', () => { if (isDrawing) { isDrawing = false; checkReveal(); } });
    }

    // =========================================
    // 6. ENVELOPE & LETTER CARD DECK
    // =========================================
    const envelopeWrapper = document.getElementById('envelope-wrapper');
    const cardStack = document.getElementById('card-stack');
    const envelopeInstruction = document.getElementById('envelope-instruction');
    let isEnvelopeOpen = false;

    const openEnvelope = () => {
        if (isEnvelopeOpen) return;
        isEnvelopeOpen = true;
        playSound('sfx-open');
        triggerHaptic('medium');

        envelopeWrapper.classList.add('open');
        envelopeWrapper.removeAttribute('role');
        envelopeWrapper.removeAttribute('tabindex');

        if (envelopeInstruction) {
            envelopeInstruction.textContent = CONFIG.messages.length > 1
                ? 'Tap a card to read the next note • Scroll inside if long'
                : 'Scroll inside the letter to read every word ❤️';
        }

        document.querySelectorAll('.letter-card').forEach((c, i) => {
            scheduleTimeout(() => {
                c.classList.add('card-peek');
            }, i * 150);
        });
    };

    makeInteractive(envelopeWrapper, openEnvelope);

    let currentZIndex = 100;
    function setupCards() {
        cardStack.innerHTML = '';
        const total = CONFIG.messages.length;

        CONFIG.messages.slice().reverse().forEach((msg, i) => {
            const cardNumber = total - i;
            const card = document.createElement('div');
            card.className = 'letter-card';

            card.append(
                node('p', '', msg),
                node('i', 'fas fa-chevron-down scroll-indicator')
            );

            if (total > 1) {
                card.append(node('span', 'card-count-badge', `${cardNumber} / ${total}`));
            }

            const rot = total > 1 ? (Math.random() * 6 - 3) : 0;
            card.style.setProperty('--rot', `${rot}deg`);
            card.style.zIndex = currentZIndex - i;
            card.style.pointerEvents = 'none';

            scheduleTimeout(() => {
                const indicator = card.querySelector('.scroll-indicator');
                if (indicator && card.scrollHeight <= card.clientHeight + 5) {
                    indicator.style.display = 'none';
                }
            }, 120);

            on(card, 'scroll', () => {
                const indicator = card.querySelector('.scroll-indicator');
                if (indicator && card.scrollTop > 5) indicator.style.opacity = '0';
            }, { passive: true });

            let startY = 0;
            let isDragging = false;

            on(card, 'pointerdown', (e) => {
                startY = e.clientY;
                isDragging = false;
            });

            on(card, 'pointermove', (e) => {
                if (e.buttons > 0 || e.pointerType === 'touch') {
                    if (Math.abs(e.clientY - startY) > 10) isDragging = true;
                }
            });

            on(card, 'click', (ev) => {
                ev.stopPropagation();
                if (isDragging || total <= 1) return;

                playSound('sfx-flip');
                card.classList.add('card-slide-away');

                scheduleTimeout(() => {
                    card.style.transition = 'none';
                    currentZIndex--;
                    card.style.zIndex = currentZIndex - total;
                    card.classList.remove('card-slide-away');
                    void card.offsetWidth;
                    card.style.transition = '';
                    card.scrollTop = 0;

                    const indicator = card.querySelector('.scroll-indicator');
                    if (indicator && indicator.style.display !== 'none') {
                        indicator.style.opacity = '0.65';
                    }
                }, 500);
            });

            cardStack.appendChild(card);
        });
    }

    // =========================================
    // 7. CELEBRATION MODAL & FINALE INTERACTIONS
    // =========================================
    const overlay = document.getElementById('celebration-overlay');
    const container = document.querySelector('.container');
    let confettiInterval = null;

    function closeCelebration() {
        overlay.classList.remove('visible');
        container.classList.remove('blur-out');
        if (confettiInterval) {
            stopInterval(confettiInterval);
            confettiInterval = null;
        }
        const bgMusic = document.getElementById('bg-music');
        if (bgMusic && !bgMusic.paused) {
            bgMusic.volume = 0.4;
        }
    }

    function celebrate() {
        const bgMusic = document.getElementById('bg-music');
        if (bgMusic && !bgMusic.paused) {
            bgMusic.volume = 0.12;
            scheduleTimeout(() => {
                if (!bgMusic.paused) bgMusic.volume = 0.4;
            }, 4000);
        }

        triggerHaptic('heavy');
        playSound('sfx-cheer');

        document.getElementById('celebration-text').innerText = CONFIG.celebrationMsg;
        overlay.classList.add('visible');
        container.classList.add('blur-out');

        const duration = 4000;
        const animationEnd = Date.now() + duration;
        const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 10001 };
        const random = (min, max) => Math.random() * (max - min) + min;

        if (confettiInterval) stopInterval(confettiInterval);
        confettiInterval = scheduleInterval(() => {
            const timeLeft = animationEnd - Date.now();
            if (timeLeft <= 0) {
                stopInterval(confettiInterval);
                confettiInterval = null;
                return;
            }
            const particleCount = 50 * (timeLeft / duration);
            confetti?.(Object.assign({}, defaults, {
                particleCount,
                origin: { x: random(0.1, 0.3), y: Math.random() - 0.2 }
            }));
            confetti?.(Object.assign({}, defaults, {
                particleCount,
                origin: { x: random(0.7, 0.9), y: Math.random() - 0.2 }
            }));
        }, 250);
    }

    on(document.getElementById('close-celebration'), 'click', closeCelebration);
    on(overlay, 'click', (e) => {
        if (e.target === overlay) closeCelebration();
    });
    on(document, 'keydown', (e) => {
        if (e.key === 'Escape' && overlay.classList.contains('visible')) {
            closeCelebration();
        }
    });

    // Liquid Glass Bubble Physics
    function initLiquidGlass() {
        const card = document.getElementById('question-card');
        const bubbles = document.querySelectorAll('.bubble');
        if (!card || !bubbles.length) return;

        const handleMove = (e) => {
            const rect = card.getBoundingClientRect();
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;

            const x = clientX - rect.left - (rect.width / 2);
            const y = clientY - rect.top - (rect.height / 2);

            bubbles.forEach((bubble, index) => {
                const moveX = (x * -0.15) * (index + 1);
                const moveY = (y * -0.15) * (index + 1);
                bubble.style.transform = `translate(${moveX}px, ${moveY}px)`;
            });
        };

        const resetBubbles = () => {
            bubbles.forEach(bubble => {
                bubble.style.transform = 'translate(0px, 0px)';
            });
        };

        on(card, 'mousemove', handleMove);
        on(card, 'touchmove', handleMove, { passive: true });
        on(card, 'mouseleave', resetBubbles);
        on(card, 'touchend', resetBubbles);
    }

    // Viewport-Clamped Runaway "No" Button + Growing "Yes!" Button
    const yesBtn = document.getElementById('yes-btn');
    const noBtn = document.getElementById('no-btn');
    const noPleas = ['No 🙈', 'Are you sure? 🥺', 'Think again! 💕', 'Nice try 😉', 'Pretty please? 🌸', 'Still no?! 😭'];
    let dodgeCount = 0;
    let currentTx = 0;
    let currentTy = 0;

    const moveBtn = () => {
        const btnGroup = document.querySelector('.btn-group');
        const rect = noBtn.getBoundingClientRect();

        const baseLeft = rect.left - currentTx;
        const baseTop = rect.top - currentTy;

        const ghost = noBtn.cloneNode(true);
        ghost.removeAttribute('id');
        ghost.className = 'no-btn ghost-trail';
        ghost.style.left = `${noBtn.offsetLeft}px`;
        ghost.style.top = `${noBtn.offsetTop}px`;
        ghost.style.transform = `translate(${currentTx}px, ${currentTy}px)`;
        btnGroup.appendChild(ghost);

        void ghost.offsetWidth;
        ghost.classList.add('ghost-fade');
        scheduleTimeout(() => ghost.remove(), 400);

        dodgeCount++;
        noBtn.textContent = noPleas[dodgeCount % noPleas.length];

        // Make "Yes!" gently grow more inviting with each dodge (capped at 1.32x)
        const nextYesScale = Math.min(1.32, 1 + dodgeCount * 0.05);
        yesBtn.style.setProperty('--yes-scale', nextYesScale.toFixed(2));

        const margin = 20;
        const minAllowedX = Math.max(margin, baseLeft - 140);
        const maxAllowedX = Math.min(window.innerWidth - rect.width - margin, baseLeft + 140);
        const minAllowedY = Math.max(margin, baseTop - 150);
        const maxAllowedY = Math.min(window.innerHeight - rect.height - margin, baseTop + 110);

        const targetX = minAllowedX + Math.random() * Math.max(0, maxAllowedX - minAllowedX);
        const targetY = minAllowedY + Math.random() * Math.max(0, maxAllowedY - minAllowedY);

        currentTx = targetX - baseLeft;
        currentTy = targetY - baseTop;
        noBtn.style.transform = `translate(${currentTx}px, ${currentTy}px)`;

        playSound('sfx-boing');
        triggerHaptic('light');
    };

    on(noBtn, 'mouseover', moveBtn);
    on(noBtn, 'touchstart', (e) => { e.preventDefault(); moveBtn(); }, { passive: false });
    on(noBtn, 'click', (e) => { e.preventDefault(); moveBtn(); });

    // =========================================
    // 8. AUDIO & FLOATING HEARTS
    // =========================================
    function syncMusicUI(isPlaying) {
        const btn = document.getElementById('music-toggle');
        const icon = document.getElementById('music-icon');
        icon.className = isPlaying ? 'fas fa-pause' : 'fas fa-music';
        btn.classList.toggle('playing', isPlaying);
    }

    function toggleMusic() {
        const audio = document.getElementById('bg-music');
        if (!CONFIG.music) return;

        if (audio.paused) {
            audio.volume = 0.4;
            audio.play().then(() => syncMusicUI(true)).catch(() => syncMusicUI(false));
        } else {
            audio.pause();
            syncMusicUI(false);
        }
    }

    function playMusic() {
        const audio = document.getElementById('bg-music');
        if (!CONFIG.music || !audio.paused) return;

        audio.volume = 0.4;
        audio.play().then(() => syncMusicUI(true)).catch(() => syncMusicUI(false));
    }

    function playSound(id) {
        const audio = document.getElementById(id);
        if (audio) {
            if (audio.readyState > 0) audio.currentTime = 0;
            audio.volume = 0.6;
            const playPromise = audio.play();
            if (playPromise !== undefined) {
                playPromise.catch(() => {});
            }
        }
    }

    function createFloatingHearts() {
        const container = document.getElementById('floating-hearts');
        scheduleInterval(() => {
            if (document.hidden) return;
            const heart = document.createElement('div');
            heart.className = 'heart-bg';
            heart.textContent = '❤️';
            heart.style.left = `${Math.random() * 100}vw`;
            heart.style.fontSize = `${Math.random() * 18 + 14}px`;
            const duration = Math.random() * 5 + 8;
            heart.style.animationDuration = `${duration}s, ${duration / 2}s`;
            container.appendChild(heart);
            scheduleTimeout(() => heart.remove(), duration * 1000);
        }, 700);
    }

    function dispose() {
        listeners.abort();
        for (const id of timeouts) window.clearTimeout(id);
        for (const id of intervals) window.clearInterval(id);
        for (const observer of observers) observer.disconnect();
        window.cancelAnimationFrame(scrollFrame);
        confetti?.reset();
        for (const audio of content.querySelectorAll('audio')) {
            audio.pause();
            audio.removeAttribute('src');
            audio.load();
        }
        document.documentElement.style.removeProperty('--bg-start');
        document.documentElement.style.removeProperty('--bg-end');
        document.body.classList.remove('finale-atmosphere');
    }

    try {
        initContent();
        startTimer();
        createFloatingHearts();
        initLiquidGlass();
        initStorybookScroll();

        on(document.getElementById('music-toggle'), 'click', toggleMusic);
        on(yesBtn, 'click', celebrate);
        on(content, 'pointerdown', () => playMusic(), { once: true });
    } catch (error) {
        dispose();
        throw error;
    }
    return dispose;
}

// This copy is mounted only by the local form preview.
window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== window.parent ||
        event.data?.type !== 'valentine-form-preview') return;
    try {
        const config = adaptValentineGift(event.data.payload, photo => photo.url);
        const dispose = initializeGift(config);
        window.addEventListener('pagehide', dispose, { once: true });
        document.getElementById('access-screen').hidden = true;
        document.getElementById('gift-content').hidden = false;
        document.getElementById('demo-label').hidden = false;
        document.getElementById('chapter-bucket').scrollIntoView({ behavior: 'instant' });
    } catch {
        document.getElementById('access-message').textContent = 'The gift preview could not open. Return to the form and try again.';
    }
});
