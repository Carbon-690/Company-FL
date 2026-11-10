import { adaptValentineGift } from './config.js';
import { loadRecipientGift } from './gift-loader.js';

function initializeGift(CONFIG) {
    const content = document.getElementById('gift-content');
    const original = content.innerHTML;
    const listeners = new AbortController();
    const timers = new Set();
    const intervals = new Set();
    const observers = new Set();
    const on = (target, name, callback, options = {}) => target.addEventListener(name, callback, { ...(typeof options === 'boolean' ? { capture: options } : options), signal: listeners.signal });
    const node = (tag, className = '', text) => {
        const element = document.createElement(tag); element.className = className;
        if (text !== undefined) element.textContent = text; return element;
    };
    const setTimeout = (callback, delay) => {
        const id = window.setTimeout(() => { timers.delete(id); if (!listeners.signal.aborted) callback(); }, delay);
        timers.add(id); return id;
    };
    const setInterval = (callback, delay) => {
        const id = window.setInterval(() => { if (!listeners.signal.aborted) callback(); }, delay);
        intervals.add(id); return id;
    };
    const createObserver = (...args) => { const observer = new IntersectionObserver(...args); observers.add(observer); return observer; };
    document.title = `Our love story · ${CONFIG.recipient}`;
    content.querySelectorAll('[data-template-src]').forEach(audio => { audio.src = audio.dataset.templateSrc; });
    document.getElementById('bg-music').src = 'asset/music.mp3';
// Haptic Engine (Fires native device vibrations)
const triggerHaptic = (type = 'light') => {
    if (!navigator.vibrate) return;
    if (type === 'light') navigator.vibrate(10);
    if (type === 'medium') navigator.vibrate(30);
    if (type === 'heavy') navigator.vibrate([30, 50, 30]); // Heartbeat pattern
};

// Global Scroll Engine (Handles Progress Bar & Parallax)
on(window, 'scroll', () => {
    const scrollTop = document.documentElement.scrollTop || document.body.scrollTop;
    const scrollHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
    
    // 1. Update Progress Bar
    const scrollPercent = (scrollTop / scrollHeight) * 100;
    document.getElementById('scroll-progress').style.width = scrollPercent + '%';

    
}, { passive: true });

// 2. SCROLL REVEAL OBSERVER (Aesthetic Magic)
function initScrollReveal() {
    const reveals = document.querySelectorAll('.reveal');
    const observer = createObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('active');
            }
        });
    }, { threshold: 0.1, rootMargin: "0px 0px -50px 0px" });

    reveals.forEach(reveal => observer.observe(reveal));
}

// 3. TIMER
function startTimer() {
    const update = () => {
        const diff = Math.max(0, Date.now() - CONFIG.startTime);
        document.getElementById("days").innerText = Math.floor(diff / (1000 * 60 * 60 * 24));
        document.getElementById("hours").innerText = Math.floor((diff / (1000 * 60 * 60)) % 24);
        document.getElementById("minutes").innerText = Math.floor((diff / 1000 / 60) % 60);
        document.getElementById("seconds").innerText = Math.floor((diff / 1000) % 60);
    };
    update();
    setInterval(update, 1000);
}

/* =========================================
   PHASE 3: TIMELINE SCROLL LOGIC
   ========================================= */
function initTimelineObserver() {
    const timelineContainer = document.getElementById('timeline-container');
    const cards = document.querySelectorAll('.timeline-card');
    
    // This observer triggers exactly when a card crosses the center of the viewport
    const pingObserver = createObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                // 1. Fire the visual ping
                entry.target.classList.add('ping-active');
                
                // 2. Fire the physical tap
                triggerHaptic('light'); 
                
                // 3. Calculate how far down to draw the line
                const cardArray = Array.from(cards);
                const activeIndex = cardArray.indexOf(entry.target);
                
                // Calculate percentage based on which card we just hit
                let progress = ((activeIndex + 1) / cards.length) * 100;
                
                // If it's the last card, let the line shoot past the dot for visual flair
                if (activeIndex === cards.length - 1) progress = 110; 
                
                timelineContainer.style.setProperty('--line-progress', `${progress}%`);
            }
        });
    }, {
        // The magic rootMargin that creates a 1-pixel tripwire in the middle of the screen
        rootMargin: "-50% 0px -50% 0px" 
    });

    cards.forEach(card => pingObserver.observe(card));
}

// 4. INITIALIZE CONTENT
function initContent() {
    document.querySelectorAll('[data-couple-names]').forEach(element => { element.textContent = CONFIG.coupleNames; });
    document.getElementById('final-msg').innerText = CONFIG.finalMsg;

    // Timeline
const tContainer = document.getElementById('timeline-container');
    tContainer.innerHTML = ''; 
    CONFIG.timeline.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = `timeline-card ${index % 2 === 0 ? 'left' : 'right'} reveal`;
        const inner = node('div', 'content');
        inner.append(node('span', 'date-badge', item.date), node('h3', '', item.title), node('p', '', item.desc));
        div.append(inner);
        tContainer.appendChild(div);
    });

    // PHASE 3: Initialize the scroll-linked timeline observer after the cards exist
    initTimelineObserver();
    // Flip Gallery
    const gContainer = document.getElementById('gallery-container');
    gContainer.innerHTML = ''; 
    CONFIG.gallery.forEach(imgSrc => {
        const card = document.createElement('div');
        card.className = 'gallery-card';
        const back = node('div', 'gallery-back');
        const photo = node('img'); photo.src = imgSrc; photo.alt = 'Memory'; photo.loading = 'lazy'; photo.referrerPolicy = 'no-referrer';
        back.append(photo); card.append(node('div', 'gallery-front'), back);
        
        on(card, 'click', () => {
            card.classList.toggle('flipped');
            playSound('sfx-flip'); 
        });
        gContainer.appendChild(card);
    });

    // Bucket List
    const bList = document.getElementById('bucket-list');
    bList.innerHTML = ''; 
    CONFIG.bucketList.forEach(item => {
        const div = document.createElement('div');
        div.className = `bucket-item ${item.done ? 'done' : ''}`;
        div.append(node('div', 'checkbox'), node('span', '', item.text));
        
        on(div, 'click', () => {
            div.classList.toggle('done');
            playSound('sfx-pop');
        });
        bList.appendChild(div);
    });

    setTimeout(() => setupScratchCard(CONFIG.coupon.title, CONFIG.coupon.text), 0);
    setupCards();
}

/* =========================================
   PHASE 4: GYROSCOPE GALLERY TILT
   ========================================= */
function initGyroscopeGallery() {
    if (window.DeviceOrientationEvent) {
        on(window, 'deviceorientation', (event) => {
            const cards = document.querySelectorAll('.gallery-card');
            if(!cards.length) return;

            // Clamp the tilt values so the cards don't flip completely inside out
            // Beta is front-to-back, Gamma is left-to-right
            const beta = Math.min(Math.max(event.beta || 0, -15), 15);
            const gamma = Math.min(Math.max(event.gamma || 0, -15), 15);

            cards.forEach(card => {
                const isFlipped = card.classList.contains('flipped');
                const baseRotate = isFlipped ? 180 : 0;
                
                // Apply the physical tilt over the base rotation
                card.style.transform = `rotateY(${baseRotate + (gamma * 0.5)}deg) rotateX(${beta * -0.5}deg)`;
            });
        }, true);
    }
}


// 5. SCRATCH CARD (Fixed Touch Sync)
/* =========================================
   PHASE 4: SMART SCRATCH REVEAL
   ========================================= */
function setupScratchCard(title, text) {
    document.getElementById('coupon-title').innerText = title;
    document.getElementById('coupon-text').innerText = text;
    const canvas = document.getElementById('scratch-canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const container = document.querySelector('.scratch-card');
    
    canvas.width = container.offsetWidth; 
    canvas.height = container.offsetHeight;
    
    ctx.fillStyle = '#e0e0e0'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#888'; ctx.font = '600 18px Quicksand'; ctx.textAlign = "center";
    ctx.fillText("Scratch Here ✨", canvas.width/2, canvas.height/2 + 6);

    let isDrawing = false;
    let soundPlayed = false; 
    let isRevealed = false; // Prevents the logic from firing twice

    // The Magic Reveal Logic
    const checkReveal = () => {
        if (isRevealed) return;
        
        // Scan the canvas pixels
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const pixels = imageData.data;
        let transparentPixels = 0;

        // Loop through the alpha channel of every pixel
        for (let i = 3; i < pixels.length; i += 4) {
            if (pixels[i] === 0) transparentPixels++;
        }

        const clearPercentage = (transparentPixels / (canvas.width * canvas.height)) * 100;
        
        // If 60% is cleared, reveal the prize
        if (clearPercentage > 60) {
            isRevealed = true;
            triggerHaptic('heavy');
            
            // Optional: You can play the cheer early here instead of waiting for the end
            // playSound('sfx-cheer'); 
            
            canvas.style.transition = 'opacity 0.6s ease-out';
            canvas.style.opacity = '0';
            setTimeout(() => canvas.remove(), 600); // Remove from DOM fully
        }
    };

    const scratch = (x, y) => {
        if(isRevealed) return;
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath(); ctx.arc(x, y, 25, 0, Math.PI * 2); ctx.fill();
        
        if (!soundPlayed) {
            playSound('sfx-scratch');
            soundPlayed = true;
            setTimeout(() => soundPlayed = false, 150);
        }
    };

    const getCoords = (e) => {
        const rect = canvas.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        return { x: clientX - rect.left, y: clientY - rect.top };
    };

    on(canvas, 'mousedown', (e) => { isDrawing = true; const coords = getCoords(e); scratch(coords.x, coords.y); });
    on(canvas, 'mousemove', (e) => { if (isDrawing) { const coords = getCoords(e); scratch(coords.x, coords.y); }});
    on(canvas, 'mouseup', () => { isDrawing = false; checkReveal(); });
    
    on(canvas, 'touchstart', (e) => { isDrawing = true; e.preventDefault(); const coords = getCoords(e); scratch(coords.x, coords.y); });
    on(canvas, 'touchmove', (e) => { if (isDrawing) { e.preventDefault(); const coords = getCoords(e); scratch(coords.x, coords.y); }});
    on(canvas, 'touchend', () => { isDrawing = false; checkReveal(); });
}
// 6. ENVELOPE & MODAL READING
const envelopeWrapper = document.getElementById("envelope-wrapper");
const cardStack = document.getElementById("card-stack");
let isEnvelopeOpen = false;

on(envelopeWrapper, "click", () => {
    if (isEnvelopeOpen) return;
    isEnvelopeOpen = true;
    playSound('sfx-open');
    
    envelopeWrapper.classList.add("open");
    document.querySelectorAll(".letter-card").forEach((c, i) => {
        setTimeout(() => { 
            c.classList.add('card-peek');
        }, i * 150);
    });
});

// 6. ENVELOPE & SMART DECK CYCLING
let currentZIndex = 100; // Starting point for layering the cards

function setupCards() {
    cardStack.innerHTML = "";
    
    CONFIG.messages.slice().reverse().forEach((msg, i) => {
        const card = document.createElement("div");
        card.className = "letter-card";
        
        // Inject the text and the new scroll indicator
        card.append(node('p', '', msg), node('i', 'fas fa-chevron-down scroll-indicator'));

        const rot = (Math.random() * 8 - 4);
        card.style.setProperty('--rot', `${rot}deg`);
        card.style.zIndex = currentZIndex - i; 
        card.style.pointerEvents = "none";
        
        // --- SCROLL INDICATOR LOGIC ---
        // Hide indicator immediately if the text is short enough to fit
        setTimeout(() => {
            if (card.scrollHeight <= card.clientHeight + 5) {
                card.querySelector('.scroll-indicator').style.display = 'none';
            }
        }, 100);

        // Fade out indicator when the user actually starts scrolling
        on(card, 'scroll', () => {
            const indicator = card.querySelector('.scroll-indicator');
            if (indicator && card.scrollTop > 5) indicator.style.opacity = '0';
        }, {passive: true});

        // --- UNIVERSAL DRAG DETECTION (Mouse & Touch) ---
        let startY = 0;
        let isDragging = false;

        on(card, "pointerdown", (e) => {
            startY = e.clientY;
            isDragging = false;
        });

        on(card, "pointermove", (e) => {
            // Check if primary mouse button is held OR if it's a touch screen
            if (e.buttons > 0 || e.pointerType === 'touch') {
                if (Math.abs(e.clientY - startY) > 10) isDragging = true; 
            }
        });

        // --- THE TAP/CLICK LOGIC ---
        on(card, "click", (ev) => {
            ev.stopPropagation();
            
            // If they were dragging/scrolling, do NOT cycle the card
            if (isDragging) return; 

            playSound('sfx-flip'); 
            
            // 1. Slide the card away smoothly
            card.classList.add('card-slide-away');

            // 2. Wait for the slide animation to finish (500ms)
            setTimeout(() => {
                // THE FIX: Temporarily disable transitions so it doesn't flash
                card.style.transition = 'none';
                
                // Drop its layer priority below the rest of the deck
                currentZIndex--;
                card.style.zIndex = currentZIndex - CONFIG.messages.length;
                
                // Snap it to the back instantly
                card.classList.remove('card-slide-away');
                
                // Force the browser to register the instant snap
                void card.offsetWidth;
                
                // Turn transitions back on for the next time it gets clicked
                card.style.transition = '';
                
                // Reset scroll position and the indicator for its next appearance
                card.scrollTop = 0;
                const indicator = card.querySelector('.scroll-indicator');
                if (indicator && indicator.style.display !== 'none') {
                    indicator.style.opacity = '0.6';
                }
            }, 500); 
        });
        
        cardStack.appendChild(card);
    });
}
function celebrate() {
    const overlay = document.getElementById("celebration-overlay");
    const container = document.querySelector(".container");
    
    // 1. Lower background music so the cheer can be heard
    const bgMusic = document.getElementById('bg-music');
    if (bgMusic) bgMusic.volume = 0.1; 
    
    // 2. Add the physical heavy haptic tap
    if (typeof triggerHaptic === 'function') triggerHaptic('heavy');
    
    // 3. Play the cheer
    playSound('sfx-cheer');
    
    document.getElementById("celebration-text").innerText = CONFIG.celebrationMsg;
    overlay.classList.add("visible");
    // ... rest of the confetti logic ...
    container.classList.add("blur-out");

    var duration = 4000;
    var animationEnd = Date.now() + duration;
    var defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 10000 };

    function random(min, max) { return Math.random() * (max - min) + min; }

    var interval = setInterval(function() {
        var timeLeft = animationEnd - Date.now();
        if (timeLeft <= 0) { return clearInterval(interval); }
        var particleCount = 50 * (timeLeft / duration);
        window.confetti?.(Object.assign({}, defaults, { particleCount, origin: { x: random(0.1, 0.3), y: Math.random() - 0.2 } }));
        window.confetti?.(Object.assign({}, defaults, { particleCount, origin: { x: random(0.7, 0.9), y: Math.random() - 0.2 } }));
    }, 250);
}
/* =========================================
   PHASE 5: LIQUID GLASS PHYSICS
   ========================================= */
function initLiquidGlass() {
    const card = document.getElementById('question-card');
    const bubbles = document.querySelectorAll('.bubble');
    
    if (!card || !bubbles.length) return;

    // Push bubbles away from the touch/mouse point
    const handleMove = (e) => {
        const rect = card.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        
        // Calculate position relative to the center of the card
        const x = clientX - rect.left - (rect.width / 2);
        const y = clientY - rect.top - (rect.height / 2);

        bubbles.forEach((bubble, index) => {
            // Reverse the direction and multiply by index so they move at different speeds
            const moveX = (x * -0.15) * (index + 1); 
            const moveY = (y * -0.15) * (index + 1);
            bubble.style.transform = `translate(${moveX}px, ${moveY}px)`;
        });
    };

    // Snap bubbles back to the center when interaction stops
    const resetBubbles = () => {
        bubbles.forEach(bubble => {
            bubble.style.transform = `translate(0px, 0px)`;
        });
    };

    on(card, 'mousemove', handleMove);
    on(card, 'touchmove', handleMove, {passive: true});
    on(card, 'mouseleave', resetBubbles);
    on(card, 'touchend', resetBubbles);
}

// Constrained Runaway Button with Phase 5 Ghost Trail
const noBtn = document.getElementById("no-btn");
const moveBtn = () => {
    const btnGroup = document.querySelector('.btn-group');
    const containerRect = btnGroup.getBoundingClientRect();
    
    // --- Create the Ghost Trail ---
    const ghost = noBtn.cloneNode(true);
    ghost.removeAttribute('id'); // Remove ID so we don't cause DOM conflicts
    ghost.className = 'no-btn ghost-trail';
    
    // Lock the ghost to the exact current position of the button before it jumps
    ghost.style.transform = noBtn.style.transform || 'translate(0px, 0px)';
    btnGroup.appendChild(ghost);
    
    // Force the browser to render the ghost, then trigger the fade/shrink animation
    void ghost.offsetWidth;
    ghost.classList.add('ghost-fade');
    setTimeout(() => ghost.remove(), 400); // Clean up the DOM after animation finishes

    // --- Original Teleport Logic ---
    const maxX = window.innerWidth - noBtn.offsetWidth - 20;
    const maxY = window.innerHeight - noBtn.offsetHeight - 20;
    
    const randomX = Math.random() * (maxX - 20) + 10;
    const randomY = Math.random() * (maxY - 20) + 10;
    
    const transX = randomX - containerRect.left - (noBtn.offsetWidth/2);
    const transY = randomY - containerRect.top - (noBtn.offsetHeight/2);

    noBtn.style.transform = `translate(${transX}px, ${transY}px)`;
    
    // Trigger audio and a tiny physical bump
    playSound('sfx-boing');
    if (typeof triggerHaptic === 'function') triggerHaptic('light');
};

on(noBtn, "mouseover", moveBtn);
on(noBtn, "touchstart", (e) => { e.preventDefault(); moveBtn(); });
// 8. AUDIO & PARTICLES
function toggleMusic() {
    const audio = document.getElementById('bg-music');
    const icon = document.getElementById('music-icon');
    if (audio.paused) {
        audio.play().catch(() => {});
        icon.className = 'fas fa-pause';
    } else {
        audio.pause();
        icon.className = 'fas fa-music';
    }
}

function playMusic() {
    const audio = document.getElementById('bg-music');
    const icon = document.getElementById('music-icon');
    audio.volume = 0.4; 
    audio.play().catch(() => console.log("Audio requires manual start"));
    icon.className = 'fas fa-pause';
}

function playSound(id) {
    const audio = document.getElementById(id);
    if(audio) {
        // 1. Only reset the time if the browser has loaded the audio metadata
        if (audio.readyState > 0) {
            audio.currentTime = 0; 
        }
        
        audio.volume = 0.6;
        
        // 2. Capture the Promise that play() returns
        const playPromise = audio.play();

        // 3. Handle the Promise safely
        if (playPromise !== undefined) {
            playPromise.catch((error) => {
                // FIX: Explicitly call error.name and error.message so it doesn't log as {}
                console.warn(`Audio playback failed for ${id}:`, error.name, error.message);
            });
        }
    }
}
function createFloatingHearts() {
    const container = document.getElementById("floating-hearts");
    setInterval(() => {
        const heart = document.createElement("div");
        heart.className = "heart-bg";
        heart.textContent = '♥';
        heart.style.left = Math.random() * 100 + "vw";
        heart.style.fontSize = Math.random() * 20 + 15 + "px";
        const duration = Math.random() * 5 + 8;
        heart.style.animationDuration = `${duration}s, ${duration/2}s`; // floatUp, sway
        container.appendChild(heart);
        setTimeout(() => heart.remove(), duration * 1000);
    }, 600);
}
    initContent();
    startTimer();
    createFloatingHearts();
    initGyroscopeGallery();
    initLiquidGlass();
    setTimeout(initScrollReveal, 0);
    on(document.getElementById('music-toggle'), 'click', toggleMusic);
    on(document.getElementById('music-toggle'), 'keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggleMusic(); }
    });
    on(document.getElementById('yes-btn'), 'click', celebrate);
    // Background music starts from an explicit gesture, including mobile.
    on(content, 'pointerdown', () => playMusic(), { once: true });
    return () => {
        listeners.abort();
        timers.forEach(window.clearTimeout);
        intervals.forEach(window.clearInterval);
        observers.forEach(observer => observer.disconnect());
        window.confetti?.reset?.();
        content.querySelectorAll('audio').forEach(audio => { audio.pause(); audio.removeAttribute('src'); audio.load(); });
        content.innerHTML = original;
        window.scrollTo(0, 0);
    };
}

loadRecipientGift({
    templateKey: 'valentine-edition', templateVersion: 2,
    hydrate: (payload, mediaUrl) => initializeGift(adaptValentineGift(payload, mediaUrl)),
});
