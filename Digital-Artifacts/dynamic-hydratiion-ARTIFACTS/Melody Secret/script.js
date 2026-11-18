import { adaptMelodyGift } from './config.js';
import { loadRecipientGift } from './gift-loader.js';

function initializeGift(CONFIG) {
    const content = document.getElementById('gift-content');
    const original = content.innerHTML;
    const listeners = new AbortController();
    const timers = new Set();
    const intervals = new Set();
    const frames = new Set();
    const audios = new Set();
    const aborted = () => new DOMException('Viewing session ended', 'AbortError');
    const reportError = error => { if (error.name !== 'AbortError') console.error(error); };
    const on = (target, name, callback, options = {}) => target.addEventListener(name, callback, { ...options, signal: listeners.signal });
    const setTimeout = (callback, delay) => {
        const id = window.setTimeout(() => { timers.delete(id); if (!listeners.signal.aborted) callback(); }, delay);
        timers.add(id); return id;
    };
    const setInterval = (callback, delay) => {
        if (listeners.signal.aborted) return 0;
        const id = window.setInterval(() => { if (!listeners.signal.aborted) callback(); }, delay);
        intervals.add(id); return id;
    };
    const requestAnimationFrame = callback => {
        if (listeners.signal.aborted) return 0;
        const id = window.requestAnimationFrame(time => { frames.delete(id); if (!listeners.signal.aborted) callback(time); });
        frames.add(id); return id;
    };
    const sleep = delay => new Promise((resolve, reject) => {
        if (listeners.signal.aborted) return reject(aborted());
        const cancel = () => reject(aborted());
        listeners.signal.addEventListener('abort', cancel, { once: true });
        setTimeout(() => { listeners.signal.removeEventListener('abort', cancel); resolve(); }, delay);
    });
    const makeAudio = src => { const audio = src ? new Audio(src) : new Audio(); audio.preload = 'none'; audios.add(audio); return audio; };
    document.title = `A message for ${CONFIG.recipientName}`;
    async function run() {
    // 1. Initialize DOM Elements
    const bgLayer = document.getElementById('bg-layer');
    const dimOverlay = document.getElementById('dim-overlay');
    
    const text1 = document.getElementById('text-1');
    const text2 = document.getElementById('text-2');
    const tiltScreen = document.getElementById('tilt-screen');
    const tiltText = document.getElementById('tilt-text');
    const text3 = document.getElementById('text-3');
    
    const text4Container = document.getElementById('text-4-container');
    const text4 = document.getElementById('text-4');
    const text5 = document.getElementById('text-5');

    tiltText.innerText = CONFIG.sequence.tiltHint;
    text3.innerText = CONFIG.sequence.step3;
    text4.innerText = CONFIG.sequence.step4;
    text5.innerText = CONFIG.sequence.step5;

    bgLayer.style.backgroundImage = `url('${CONFIG.images.introBackground}')`;

    // --- BUG FIX 2: PRELOAD VIDEOS IMMEDIATELY ---
    // Load videos into memory the moment the page opens to eliminate the network race condition
    const bgVideo1 = document.getElementById('bg-video-1');
    const bgVideo2 = document.getElementById('bg-video-2');
    bgVideo1.src = CONFIG.assets.introVideo;
    bgVideo2.src = CONFIG.assets.loopVideo;
    bgVideo1.load();
    bgVideo2.load();
    // ----------------------------------------------

    // Audio Instances
    const typingAudio = makeAudio(CONFIG.audios.typingSound);
    typingAudio.loop = true;
    typingAudio.playbackRate = 1.5; 
    
    // --- BULLETPROOF MOBILE START HANDLER ---
    const startOverlay = document.getElementById('start-overlay');
    await new Promise((resolve, reject) => {
        listeners.signal.addEventListener('abort', () => reject(aborted()), { once: true });
        let fired = false;
        const onStart = (e) => {
            if (fired) return; 
            fired = true;
            if (e.cancelable) e.preventDefault(); 
            
            // The initial gesture primes the typing track on mobile browsers.
            typingAudio.muted = true;
            typingAudio.play().then(() => {
                typingAudio.pause(); typingAudio.currentTime = 0; typingAudio.muted = false;
            }).catch(() => { typingAudio.muted = false; });
            startOverlay.classList.add('hidden');
            resolve();
        };
        on(startOverlay, 'touchstart', onStart, { passive: false });
        on(startOverlay, 'click', onStart);
    });
    
    

    // 2. Begin Animation Sequence
    await sleep(500); 
    bgLayer.classList.add('active');
    await sleep(200);
    dimOverlay.classList.add('active');
    await sleep(800);
    
    const { readTime, transitionGap } = CONFIG.timing;

// --- UPGRADED TYPEWRITER ENGINE (With Mute Toggle) ---
    async function typeWriter(element, text, speed = 120, playSound = true) {
        element.innerText = ''; 
        element.classList.add('show', 'typing-cursor'); 
        
        // Only play the ticking sound if playSound is true
        if (playSound) {
            let playPromise = typingAudio.play();
            if (playPromise !== undefined) {
                playPromise.catch(() => { console.log("Browser blocked autoplay sound."); });
            }
        }

        for (let i = 0; i < text.length; i++) {
            element.textContent += text.charAt(i);
            await sleep(speed);
        }

        if (playSound) typingAudio.pause(); 
        element.classList.remove('typing-cursor'); 
    }

    

    // Sequences
    await typeWriter(text1, CONFIG.sequence.step1);
    await sleep(1500); 
    text1.classList.add('exit'); 
    await sleep(transitionGap);

    await typeWriter(text2, CONFIG.sequence.step2);
    await sleep(1500); 
    text2.classList.add('exit'); 
    await sleep(transitionGap);

    tiltScreen.classList.add('show');
    await sleep(4500); 
    tiltScreen.classList.add('exit'); await sleep(transitionGap);

    text3.classList.add('show');
    await sleep(4000); 
    text3.classList.add('exit'); await sleep(transitionGap);

    text4.classList.add('show');
    text5.classList.add('show'); 
    text4Container.classList.add('active'); 

    // --- CTA HANDLER ---
    const waitForTap = (element) => new Promise((resolve, reject) => {
        listeners.signal.addEventListener('abort', () => reject(aborted()), { once: true });
        let fired = false;
        const onInteract = (e) => {
            if (fired) return;
            fired = true;
            if (e.cancelable) e.preventDefault(); 
            
            element.removeEventListener('touchstart', onInteract);
            element.removeEventListener('click', onInteract);
            resolve();
        };
        on(element, 'touchstart', onInteract, { passive: false });
        on(element, 'click', onInteract);
    });

    await waitForTap(text4Container); 

    text4Container.classList.remove('active');
    text4.classList.add('exit');
    text5.classList.add('exit');
    bgLayer.classList.remove('active'); 
    
    await sleep(1500); 
    bgLayer.style.backgroundImage = `url('${CONFIG.images.mainMusicBackground}')`;
    bgLayer.classList.add('active');
    await sleep(1000); 

    const musicCard = document.getElementById('music-card-container');
    musicCard.classList.add('active');
    
    const canvasSection = document.getElementById('canvas-section');
    canvasSection.style.backgroundImage = `linear-gradient(to bottom, rgba(0,0,0,0.4), rgba(0,0,0,0.8)), url('${CONFIG.images.musicCardBackground}')`;
    
    let currentTrackIndex = 0;
    let isPlaying = false;
    let isSimulating = false;
    let isPrankTriggered = false; // NEW STATE
    let prankTriggerTime = 0; // NEW TIMING LOCK
    
    const lyricWrapper = document.getElementById('lyric-wrapper');
    lyricWrapper.innerHTML = ''; 
    
    let currentTimeInSeconds = 1.0; 
    const msPerChar = 65; 

    // Process only the fake text now
    function processAndInjectFakeText(paragraph) {
        const sentences = paragraph.split(/(?<=[.,])\s+/).filter(s => s.trim().length > 0);
        
        sentences.forEach((sentence, index) => {
            const p = document.createElement('p');
            p.className = 'lyric-line';
            p.dataset.time = currentTimeInSeconds.toFixed(1);
            p.innerText = sentence.trim();
            lyricWrapper.appendChild(p);

            const charCount = sentence.length;
            let durationSeconds = (charCount * msPerChar) / 1000;
            durationSeconds = Math.max(durationSeconds, 3.5); 

            if (index === sentences.length - 1) {
                // Add the dramatic cliffhanger pause
                currentTimeInSeconds += durationSeconds + 1.5;
            } else {
                currentTimeInSeconds += durationSeconds;
            }
        });
        
        // Lock in the exact moment the prank should trigger
        prankTriggerTime = currentTimeInSeconds; 
    }

    processAndInjectFakeText(CONFIG.musicCardText.fakePersonalText);
    const lyricLines = document.querySelectorAll('.lyric-line');
    
    const btnPlayPause = document.getElementById('btn-play-pause');
    const iconPlay = document.getElementById('icon-play');
    const iconPause = document.getElementById('icon-pause');
    const trackNameEl = document.getElementById('track-name');
    const currentTimeEl = document.getElementById('current-time');
    const progressFill = document.getElementById('progress-fill');

    let audio = makeAudio();
    let currentLyricIndex = -1;

    function loadTrack(index) {
        audio.src = CONFIG.playlist[index].file;
        trackNameEl.innerText = CONFIG.playlist[index].title;
        progressFill.style.width = '0%';
        currentTimeEl.innerText = '0:00';
        if (isPlaying) playAudio();
    }

    let globalLyricTime = 0;
    let lastFrameTime = 0;

    function playAudio() {
        isPlaying = true;
        iconPlay.style.display = 'none';
        iconPause.style.display = 'block';
        
        let playPromise = audio.play();
        if (playPromise !== undefined) {
            playPromise.catch(() => {
                isSimulating = true;
                simulatePlayback();
            });
        }
        
        lastFrameTime = performance.now(); 
        requestAnimationFrame(syncLyrics);
    }

    function pauseAudio() {
        isPlaying = false;
        iconPause.style.display = 'none';
        iconPlay.style.display = 'block';
        audio.pause();
    }

    on(btnPlayPause, 'click', () => { if (isPlaying) pauseAudio(); else playAudio(); });

    on(document.getElementById('btn-next'), 'click', () => {
        currentTrackIndex = (currentTrackIndex + 1) % CONFIG.playlist.length;
        loadTrack(currentTrackIndex);
    });
    on(document.getElementById('btn-prev'), 'click', () => {
        currentTrackIndex = (currentTrackIndex - 1 + CONFIG.playlist.length) % CONFIG.playlist.length;
        loadTrack(currentTrackIndex);
    });

// --- NEW CINEMATIC ROMANTIC CONFESSION SEQUENCE LOGIC ---
    async function triggerConfessionSequence() {
        isPrankTriggered = true; // Flag same as prank (to stop lyrics sync logic)
        
        // 1. Gently transition Music Card & Background (Z-depth visual)
        const musicCard = document.getElementById('music-card-container');
        const revealOverlay = document.getElementById('romantic-reveal-overlay');
        revealOverlay.classList.remove('hidden');
        const bgVideo = document.getElementById('bg-video');

        // Apply depth visual to Music Card
        musicCard.classList.add('confession-active');
        // Fade in the black background/overlay
        revealOverlay.classList.add('active'); 

        // Important: Stop lyric sync checking *within syncLyrics* when prankTriggered is true

        // 2. We let the music KEEP PLAYING for dramatic effect!
        await sleep(1500); // Wait smooth transition of music card and background fade

        // 3. Reveal the text lines sequentially with cinematic focus and depth visuals
        const revealContainer = document.getElementById('reveal-container');
        revealContainer.classList.remove('hidden');

        // References to each text element (matching index.html ids)
        const revLine1 = document.getElementById('rev-line1');
        const revLine2 = document.getElementById('rev-line2');
        const revLine3 = document.getElementById('rev-line3'); // The Big Message

// --- Sequence Each Line ---

// --- Sequence Each Line ---

        // Line 1: Appear ("So...")
        revLine1.innerText = CONFIG.musicCardText.confessionLines[0];
        revLine1.classList.add('appear'); 
        await sleep(2500); // Decreased: Less time reading "So..."

        // Line 1: Go Behind
        revLine1.classList.remove('appear');
        revLine1.classList.add('go-behind'); 
        
        // ✨ The Rotation & Drift Buffer ✨
        // Decreased from 2.5s to 1.5s for a snappier transition before the next line
        await sleep(100); 

        // Line 2: Appear ("What I'm really trying to say is...")
        revLine2.innerText = CONFIG.musicCardText.confessionLines[1];
        revLine2.classList.add('appear'); 
        await sleep(4500); // Slightly decreased to match the new pacing

        // Line 2: Go Behind
        revLine2.classList.remove('appear');
        revLine2.classList.add('go-behind'); 
        
        // Wait for line 2 to drift beautifully into the background before popping the Climax.
        await sleep(100);
        
        // --- Climax: Final Line & Dual Video Sync ---

// --- Climax: Final Line & Dual Video Sync ---

        // A. Video Background Crossfade Setup
        const bgVideo1 = document.getElementById('bg-video-1');
        const bgVideo2 = document.getElementById('bg-video-2');

        // BUG FIX 3: Videos were already preloaded at the top of the script.
        // We just need to make them visible and trigger playback safely.
        bgVideo1.classList.remove('faded-out');
        bgVideo1.classList.add('show'); 

        // Safely play Video 1
        let playPromise1 = bgVideo1.play();
        if (playPromise1 !== undefined) {
            playPromise1.catch(e => console.warn("Video 1 autoplay warning:", e));
        }

        // When Video 1 ends, smoothly crossfade to Video 2 (The Loop)
        on(bgVideo1, 'ended', () => {
            bgVideo2.classList.remove('faded-out');
            bgVideo2.classList.add('show'); 
            
            // Safely play Video 2
            let playPromise2 = bgVideo2.play();
            if (playPromise2 !== undefined) {
                playPromise2.catch(e => console.warn("Video 2 autoplay warning:", e));
            }
            
            // Wait 500ms for a smooth crossfade, then hide video 1
            setTimeout(() => {
                bgVideo1.classList.remove('show');
                bgVideo1.classList.add('faded-out');
            }, 500);
        }, { once: true }); // Ensure this listener only fires once
        
        // B. Final Message Appear (✨ Magical Word-by-Word Reveal ✨)
        revLine3.innerHTML = ''; 
        const finalWords = CONFIG.musicCardText.confessionLines[2].split(' ');
        
        finalWords.forEach((word, index) => {
            const span = document.createElement('span');
            span.innerText = word + (index < finalWords.length - 1 ? '\u00A0' : ''); 
            span.classList.add('word-reveal');
            span.style.animationDelay = `${index * 1.2}s`; 
            revLine3.appendChild(span);
        });

        revLine3.classList.add('appear'); 
        
        // Wait for all words to appear + 3.5 seconds of cinematic pause
        const totalWordTimeMs = (finalWords.length * 1200) + 3500;
        await sleep(totalWordTimeMs); 

        // 4. Shift text container up to make room for buttons
        await sleep(500);
        revealContainer.classList.add('shift-up');
        await sleep(1500); 
        

        // 5. Reveal the Interactive Buttons
        const ctaContainer = document.getElementById('cta-container');
        ctaContainer.classList.remove('hidden');
        ctaContainer.classList.add('anim-fade-in');
        
        // 6. Button Logic
        const btnYes = document.getElementById('btn-yes');
        const btnTime = document.getElementById('btn-time');
        const timeMsg = document.getElementById('take-time-msg');

        btnYes.hidden = !CONFIG.instagramUrl;

        // Primary Action (Updated for Instagram DM)
        on(btnYes, 'click', () => {

            // Routes directly to the user's DM thread. (Note: Pre-filled text is blocked by IG)
            if (CONFIG.instagramUrl) window.location.assign(CONFIG.instagramUrl);
        });

        // Secondary Action (Untouched)
        on(btnTime, 'click', () => {
            ctaContainer.style.display = 'none'; 
            timeMsg.classList.remove('hidden');
            setTimeout(() => timeMsg.classList.add('show'), 50); 
        });
    }    
    // --> DON'T FORGET TO UPDATE THE SYNC FUNCTION BELOW THIS <--
    function syncLyrics(timestamp) {
        if (!isPlaying) return; 
        
        const delta = (timestamp - lastFrameTime) / 1000;
        lastFrameTime = timestamp;
        globalLyricTime += delta;

        // CHECK CONFESSION INTERCEPT
        if (!isPrankTriggered && globalLyricTime >= prankTriggerTime) {
            triggerConfessionSequence().catch(reportError);
            return; 
        }
        
        if (!isPrankTriggered) {
            let activeIndex = -1;
            for (let i = 0; i < lyricLines.length; i++) {
                if (globalLyricTime >= parseFloat(lyricLines[i].dataset.time)) {
                    activeIndex = i;
                } else { break; }
            }

            if (activeIndex !== -1 && activeIndex !== currentLyricIndex) {
                currentLyricIndex = activeIndex;
                lyricLines.forEach((line, index) => {
                    if (index < activeIndex) line.className = 'lyric-line passed';
                    else if (index === activeIndex) line.className = 'lyric-line active';
                    else line.className = 'lyric-line'; 
                });

                const activeLine = lyricLines[activeIndex];
                const offset = activeLine.offsetTop - (canvasSection.clientHeight / 2) + (activeLine.clientHeight / 2);
                lyricWrapper.style.transform = `translateY(-${offset}px)`;
            }
        }
        requestAnimationFrame(syncLyrics);
    }

    on(audio, 'timeupdate', () => {
        if (audio.duration) {
            const progressPercent = (audio.currentTime / audio.duration) * 100;
            progressFill.style.width = `${progressPercent}%`;
            let currentMins = Math.floor(audio.currentTime / 60);
            let currentSecs = Math.floor(audio.currentTime % 60);
            if (currentSecs < 10) currentSecs = `0${currentSecs}`;
            currentTimeEl.innerText = `${currentMins}:${currentSecs}`;
        }
    });

    let simInterval;
    let simTime = 0;
    function simulatePlayback() {
        if (listeners.signal.aborted) return;
        clearInterval(simInterval);
        simInterval = setInterval(() => {
            if(!isPlaying) { clearInterval(simInterval); return; }
            simTime += 0.25; 
            const dummyDuration = 135; 
            const progressPercent = (simTime / dummyDuration) * 100;
            progressFill.style.width = `${progressPercent}%`;
            
            let currentMins = Math.floor(simTime / 60);
            let currentSecs = Math.floor(simTime % 60);
            if (currentSecs < 10) currentSecs = `0${currentSecs}`;
            currentTimeEl.innerText = `${currentMins}:${currentSecs}`;

            if(simTime >= dummyDuration) { simTime = 0; pauseAudio(); }
        }, 250);
    }

    loadTrack(0);

    }
    run().catch(reportError);
    return () => {
        listeners.abort();
        timers.forEach(window.clearTimeout);
        intervals.forEach(window.clearInterval);
        frames.forEach(window.cancelAnimationFrame);
        [...audios, ...content.querySelectorAll('audio, video')].forEach(media => {
            media.pause(); media.removeAttribute('src'); media.load();
        });
        content.innerHTML = original;
        window.scrollTo(0, 0);
    };
}

loadRecipientGift({
    templateKey: 'melody-secret', templateVersion: 2,
    hydrate: (payload, mediaUrl) => initializeGift(adaptMelodyGift(payload, mediaUrl)),
});
