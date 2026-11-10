import { adaptHoldGift } from './editMe.js';
import { loadRecipientGift } from './gift-loader.js';

function initializeGift(CONFIG) {
    const listeners = new AbortController();
    const timers = new Set();
    const later = (callback, delay) => {
        const timer = setTimeout(() => { timers.delete(timer); if (!listeners.signal.aborted) callback(); }, delay);
        timers.add(timer);
    };
    const play = audio => { const result = audio.play(); if (result) result.catch(() => {}); };
    document.getElementById('start-btn').disabled = false;
    
    // --- 1. CONFIG & SETUP ---
    const dynamicText = `${CONFIG.senderName} is waiting for your Hug, ${CONFIG.receiverName}...`;
    document.getElementById('waiting-text').textContent = dynamicText;
    document.getElementById('start-btn').textContent = CONFIG.buttonText;
    document.getElementById('final-message').textContent = CONFIG.message;
    document.getElementById('sender-name').textContent = CONFIG.senderName;
    document.title = `A Hug for ${CONFIG.receiverName}`;

    document.getElementById('letter-title').textContent = CONFIG.letter.title;
    document.getElementById('letter-body').textContent = CONFIG.letter.body;

    setupCard('card1', CONFIG.cards[0]);
    setupCard('card2', CONFIG.cards[1]);
    setupCard('card3', CONFIG.cards[2]);

    function setupCard(id, data) {
        const image = document.createElement('img');
        image.src = data.img;
        image.alt = data.alt;
        image.referrerPolicy = 'no-referrer';
        const caption = document.createElement('p');
        caption.textContent = data.text;
        document.getElementById(id).replaceChildren(image, caption);
    }

    document.getElementById('waiting-img').src = CONFIG.images.waiting;
    document.getElementById('char-left').src = CONFIG.images.leftChar;
    document.getElementById('char-right').src = CONFIG.images.rightChar;
    document.getElementById('hug-gif').src = CONFIG.images.hugging;

    // --- 2. AUDIO ---
    const bgMusic = document.getElementById('bg-music');
    if (CONFIG.music) bgMusic.src = CONFIG.music;
    const clickSound = document.getElementById('click-sound'); 
    const runSound = document.getElementById('run-sound');
    const yaySound = document.getElementById('yay-sound');
    const paperSound = document.getElementById('paper-sound');
    const swipeSound = document.getElementById('swipe-sound');

    // --- 3. MAIN HUG SEQUENCE ---
    const startBtn = document.getElementById('start-btn');
    const waitingScreen = document.getElementById('waiting-screen');
    const celebrationScreen = document.getElementById('celebration-screen');

    startBtn.addEventListener('click', () => {
        play(clickSound);
        bgMusic.volume = 0.2; 
        if (CONFIG.music) play(bgMusic);

        waitingScreen.classList.add('hidden');
        celebrationScreen.classList.remove('hidden');

        // Run
        later(() => {
            play(runSound); 
            document.getElementById('char-left').classList.add('rush-in-left');
            document.getElementById('char-right').classList.add('rush-in-right');
        }, 100);

        // Impact
        later(() => {
            runSound.pause();
            runSound.currentTime = 0;
            document.getElementById('dust-cloud').classList.add('dust-active');
            document.getElementById('char-left').style.display = 'none';
            document.getElementById('char-right').style.display = 'none';
            document.getElementById('hug-gif').classList.remove('hidden');
            startConfetti(); 
        }, 3000); 

        // Reveal Bonus
        later(() => {
            play(yaySound);
            document.getElementById('message-card').classList.remove('hidden');
            document.getElementById('message-card').classList.add('show-card');
            
            document.getElementById('scroll-hint').style.opacity = '1';
            document.body.style.overflowY = 'scroll'; 
            document.getElementById('bonus-section').style.opacity = '1';
            
            // Auto Scroll to Envelope
            later(() => {
                document.getElementById('bonus-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 2000); 
            
        }, 3500); 
    }, { once: true, signal: listeners.signal });

    // --- 4. ENVELOPE LOGIC (CLICK ANYWHERE TO SCROLL) ---
    const envelope = document.querySelector('.envelope');
    let isEnvelopeOpen = false;

    envelope.addEventListener('click', (e) => {
        e.stopPropagation(); // Don't trigger global scroll
        
        if (!isEnvelopeOpen) {
            play(paperSound);
            envelope.classList.add('open');
            isEnvelopeOpen = true;

            // Enable "Click Anywhere to Scroll" after a short delay
            later(() => {
                document.addEventListener('click', function scrollDown() {
                    document.querySelector('.card-deck').scrollIntoView({ behavior: 'smooth', block: 'center' });
                }, { once: true, signal: listeners.signal });
            }, 500);
        }
    }, { signal: listeners.signal });

    // --- 5. INFINITE CARD DECK (GLITCH FREE) ---
    const cardDeck = document.querySelector('.card-deck');
    
    // Helper to restack cards visually
    function updateZIndexes() {
        const cards = document.querySelectorAll('.glass-card');
        cards.forEach((card, index) => {
            // Last card in DOM gets highest Z-Index (Top)
            // But we want the FIRST one in DOM to be visually top? 
            // Actually, usually absolute positioning stacks bottom-up.
            // Let's force Z-Index: 
            // Top card = 3, Middle = 2, Bottom = 1
            card.style.zIndex = cards.length - index;
        });
    }
    
    updateZIndexes(); // Initial stack

    // Add listeners to all cards
    // We use "Event Delegation" because DOM order changes
    cardDeck.addEventListener('click', (e) => {
        // Find the clicked card
        const clickedCard = e.target.closest('.glass-card');
        if (!clickedCard) return;

        // Only allow clicking the TOP card (highest z-index)
        const allCards = Array.from(document.querySelectorAll('.glass-card'));
        if (clickedCard !== allCards[0]) return; // If it's not the top card, ignore
        
        e.stopPropagation(); // Don't trigger other clicks
        swipeSound.currentTime = 0;
        play(swipeSound);

        // 1. Pick a direction
        const direction = Math.random() > 0.5 ? 'animate-right' : 'animate-left';
        
        // 2. Animate OUT
        clickedCard.classList.add(direction);

        // 3. When animation ends...
        clickedCard.addEventListener('animationend', () => {
            // A. Move it to the bottom of the pile (DOM)
            cardDeck.appendChild(clickedCard);
            
            // B. Reset classes
            clickedCard.classList.remove(direction);
            
            // C. Add "Fade In" animation so it appears softly at the back
            clickedCard.classList.add('animate-back');
            
            // D. Remove "Fade In" class after it's done
            later(() => {
                clickedCard.classList.remove('animate-back');
            }, 600);

            // E. Update Z-Indexes so the new top card is clickable
            updateZIndexes();

        }, { once: true, signal: listeners.signal });
    }, { signal: listeners.signal });

    // Confetti
    function startConfetti() {
        const colors = ['#ff4d6d', '#ffdde1', '#ffffff'];
        const container = document.getElementById('confetti-container');
        for (let i = 0; i < 50; i++) {
            const confetti = document.createElement('div');
            confetti.style.position = 'absolute';
            confetti.style.width = '10px';
            confetti.style.height = '10px';
            confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
            confetti.style.left = Math.random() * 100 + 'vw';
            confetti.style.top = '-10px';
            confetti.style.animation = `fall ${Math.random() * 3 + 2}s linear infinite`;
            container.appendChild(confetti);
        }
    }
    return () => {
        listeners.abort();
        timers.forEach(clearTimeout);
        document.querySelectorAll('audio').forEach(audio => {
            audio.pause();
            audio.currentTime = 0;
        });
        bgMusic.removeAttribute('src');
        bgMusic.load();
        ['waiting-text', 'final-message', 'sender-name', 'letter-title', 'letter-body'].forEach(id => {
            document.getElementById(id).textContent = '';
        });
        ['waiting-img', 'char-left', 'char-right', 'hug-gif'].forEach(id => {
            document.getElementById(id).removeAttribute('src');
        });
        document.querySelectorAll('.glass-card').forEach(card => {
            card.replaceChildren();
            card.className = 'glass-card';
        });
        ['card1', 'card2', 'card3'].forEach(id => cardDeck.appendChild(document.getElementById(id)));
        document.getElementById('confetti-container').replaceChildren();
        document.getElementById('start-btn').disabled = true;
        waitingScreen.className = 'screen active';
        celebrationScreen.className = 'screen hidden';
        document.getElementById('message-card').className = 'card hidden';
        document.getElementById('dust-cloud').className = 'dust-effect';
        ['char-left', 'char-right'].forEach(id => {
            document.getElementById(id).className = 'character';
            document.getElementById(id).style.display = '';
        });
        document.getElementById('hug-gif').className = 'hidden';
        document.getElementById('scroll-hint').style.opacity = '';
        document.getElementById('bonus-section').style.opacity = '';
        envelope.classList.remove('open');
        document.body.style.overflowY = '';
        window.scrollTo(0, 0);
    };
}

loadRecipientGift({
    templateKey: 'hold-me-close', templateVersion: 2,
    hydrate: (payload, mediaUrl) => initializeGift(adaptHoldGift(payload, mediaUrl)),
});
