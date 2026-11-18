import { GIFT_DATA } from './config.js';

function initializeGift(CONFIG) {
    const sleep = delay => new Promise(resolve => window.setTimeout(resolve, delay));

    const makeAudio = src => {
        const audio = src ? new Audio(src) : new Audio();
        audio.preload = 'none';
        return audio;
    };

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

        // Preload videos into memory immediately
        const bgVideo1 = document.getElementById('bg-video-1');
        const bgVideo2 = document.getElementById('bg-video-2');
        bgVideo1.src = CONFIG.assets.introVideo;
        bgVideo2.src = CONFIG.assets.loopVideo;
        bgVideo1.load();
        bgVideo2.load();

        // Audio Instances
        const typingAudio = makeAudio(CONFIG.audios.typingSound);
        typingAudio.loop = true;
        typingAudio.playbackRate = 1.5;

        // Mobile & Desktop Start Handler
        const startOverlay = document.getElementById('start-overlay');
        await new Promise(resolve => {
            let fired = false;
            const onStart = e => {
                if (fired) return;
                fired = true;
                if (e.cancelable) e.preventDefault();

                // Prime audio playback on initial user gesture
                typingAudio.muted = true;
                typingAudio.play().then(() => {
                    typingAudio.pause();
                    typingAudio.currentTime = 0;
                    typingAudio.muted = false;
                }).catch(() => {
                    typingAudio.muted = false;
                });

                startOverlay.classList.add('hidden');
                resolve();
            };
            startOverlay.addEventListener('touchstart', onStart, { passive: false, once: true });
            startOverlay.addEventListener('click', onStart, { once: true });
        });

        // 2. Begin Animation Sequence
        await sleep(500);
        bgLayer.classList.add('active');
        await sleep(200);
        dimOverlay.classList.add('active');
        await sleep(800);

        const { transitionGap } = CONFIG.timing;

        // Typewriter Engine
        async function typeWriter(element, text, speed = 120, playSound = true) {
            element.innerText = '';
            element.classList.add('show', 'typing-cursor');

            if (playSound) {
                const playPromise = typingAudio.play();
                if (playPromise !== undefined) {
                    playPromise.catch(() => {});
                }
            }

            for (let i = 0; i < text.length; i++) {
                element.textContent += text.charAt(i);
                await sleep(speed);
            }

            if (playSound) typingAudio.pause();
            element.classList.remove('typing-cursor');
        }

        // Story Sequences
        await typeWriter(text1, CONFIG.sequence.step1);
        await sleep(1500);
        text1.classList.add('exit');
        await sleep(transitionGap);

        await typeWriter(text2, CONFIG.sequence.step2);
        await sleep(1500);
        text2.classList.add('exit');
        await sleep(transitionGap);

        // Only show the "Please rotate your phone" prompt on narrow mobile screens
        if (window.innerWidth < 768) {
            tiltScreen.classList.add('show');
            await sleep(4500);
            tiltScreen.classList.add('exit');
            await sleep(transitionGap);
        }

        text3.classList.add('show');
        await sleep(4000);
        text3.classList.add('exit');
        await sleep(transitionGap);

        text4.classList.add('show');
        text5.classList.add('show');
        text4Container.classList.add('active');

        // CTA Tap Handler
        await new Promise(resolve => {
            let fired = false;
            const onInteract = e => {
                if (fired) return;
                fired = true;
                if (e.cancelable) e.preventDefault();
                resolve();
            };
            text4Container.addEventListener('touchstart', onInteract, { passive: false, once: true });
            text4Container.addEventListener('click', onInteract, { once: true });
        });

        text4Container.classList.remove('active');
        text4.classList.add('exit');
        text5.classList.add('exit');
        bgLayer.classList.remove('active');

        await sleep(1500);
        bgLayer.style.backgroundImage = `url('${CONFIG.images.mainMusicBackground}')`;
        bgLayer.classList.add('active');
        await sleep(1000);

        // 3. Music Card & Synced Message Sequence
        const musicCard = document.getElementById('music-card-container');
        musicCard.classList.add('active');

        const canvasSection = document.getElementById('canvas-section');
        canvasSection.style.backgroundImage = `linear-gradient(to bottom, rgba(0,0,0,0.4), rgba(0,0,0,0.8)), url('${CONFIG.images.musicCardBackground}')`;

        let currentTrackIndex = 0;
        let isPlaying = false;
        let isConfessionTriggered = false;
        let confessionTriggerTime = 0;

        const lyricWrapper = document.getElementById('lyric-wrapper');
        lyricWrapper.innerHTML = '';

        let currentTimeInSeconds = 1.0;
        const msPerChar = 65;

        function processAndInjectText(paragraph) {
            const sentences = paragraph.split(/(?<=[.,])\s+/).filter(s => s.trim().length > 0);

            sentences.forEach((sentence, index) => {
                const p = document.createElement('p');
                p.className = 'lyric-line';
                p.dataset.time = currentTimeInSeconds.toFixed(1);
                p.innerText = sentence.trim();
                lyricWrapper.appendChild(p);

                const charCount = sentence.length;
                const durationSeconds = Math.max((charCount * msPerChar) / 1000, 3.5);

                if (index === sentences.length - 1) {
                    currentTimeInSeconds += durationSeconds + 1.5;
                } else {
                    currentTimeInSeconds += durationSeconds;
                }
            });

            confessionTriggerTime = currentTimeInSeconds;
        }

        processAndInjectText(CONFIG.musicCardText.fakePersonalText);
        const lyricLines = document.querySelectorAll('.lyric-line');

        const btnPlayPause = document.getElementById('btn-play-pause');
        const iconPlay = document.getElementById('icon-play');
        const iconPause = document.getElementById('icon-pause');
        const trackNameEl = document.getElementById('track-name');
        const currentTimeEl = document.getElementById('current-time');
        const totalTimeEl = document.getElementById('total-time');
        const progressFill = document.getElementById('progress-fill');

        const audio = makeAudio();
        let currentLyricIndex = -1;
        let globalLyricTime = 0;
        let lastFrameTime = 0;

        function loadTrack(index) {
            audio.src = CONFIG.playlist[index].file;
            trackNameEl.innerText = CONFIG.playlist[index].title;
            progressFill.style.width = '0%';
            currentTimeEl.innerText = '0:00';
            if (isPlaying) playAudio();
        }

        function playAudio() {
            isPlaying = true;
            iconPlay.style.display = 'none';
            iconPause.style.display = 'block';

            const playPromise = audio.play();
            if (playPromise !== undefined) {
                playPromise.catch(() => {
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

        btnPlayPause.addEventListener('click', () => {
            if (isPlaying) pauseAudio();
            else playAudio();
        });

        document.getElementById('btn-next').addEventListener('click', () => {
            currentTrackIndex = (currentTrackIndex + 1) % CONFIG.playlist.length;
            loadTrack(currentTrackIndex);
        });

        document.getElementById('btn-prev').addEventListener('click', () => {
            currentTrackIndex = (currentTrackIndex - 1 + CONFIG.playlist.length) % CONFIG.playlist.length;
            loadTrack(currentTrackIndex);
        });

        // 4. Cinematic Romantic Confession Sequence
        async function triggerConfessionSequence() {
            isConfessionTriggered = true;

            const revealOverlay = document.getElementById('romantic-reveal-overlay');
            revealOverlay.classList.remove('hidden');

            // Start the Velvet Edge-Inward Dissolve on the music card & dim the backdrop
            musicCard.classList.add('dissolve-radial');
            bgLayer.classList.remove('active');

            // Let the card dissolve visibly before fading in the black confession overlay
            await sleep(1400);
            revealOverlay.classList.add('active');
            await sleep(1400);

            const revealContainer = document.getElementById('reveal-container');
            revealContainer.classList.remove('hidden');

            const revLine1 = document.getElementById('rev-line1');
            const revLine2 = document.getElementById('rev-line2');
            const revLine3 = document.getElementById('rev-line3');

           // Line 1 ("So...")
            revLine1.innerText = CONFIG.musicCardText.confessionLines[0];
            revLine1.classList.add('appear');
            await sleep(2500);
            revLine1.classList.remove('appear');
            revLine1.classList.add('dissolve-radial');
            await sleep(1900);

            // Line 2 ("What I'm really trying to say is...")
            revLine2.innerText = CONFIG.musicCardText.confessionLines[1];
            revLine2.classList.add('appear');
            await sleep(4200);
            revLine2.classList.remove('appear');
            revLine2.classList.add('dissolve-radial');
            await sleep(1900);

            // Climax Video Crossfade
            bgVideo1.classList.remove('faded-out');
            bgVideo1.classList.add('show');
            bgVideo1.play().catch(() => {});

            bgVideo1.addEventListener('ended', () => {
                bgVideo2.classList.remove('faded-out');
                bgVideo2.classList.add('show');
                bgVideo2.play().catch(() => {});

                window.setTimeout(() => {
                    bgVideo1.classList.remove('show');
                    bgVideo1.classList.add('faded-out');
                }, 500);
            }, { once: true });

            // Word-by-Word Final Message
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

            const totalWordTimeMs = (finalWords.length * 1200) + 3500;
            await sleep(totalWordTimeMs);

            // Shift up & reveal CTA buttons
            await sleep(500);
            revealContainer.classList.add('shift-up');
            await sleep(1500);

            const ctaContainer = document.getElementById('cta-container');
            ctaContainer.classList.remove('hidden');
            ctaContainer.classList.add('anim-fade-in');

            const btnYes = document.getElementById('btn-yes');
            const btnTime = document.getElementById('btn-time');
            const timeMsg = document.getElementById('take-time-msg');
            btnYes.hidden = !CONFIG.instagramUrl;

            btnYes.addEventListener('click', () => {
                if (CONFIG.instagramUrl) window.location.assign(CONFIG.instagramUrl);
            });

            btnTime.addEventListener('click', () => {
                ctaContainer.style.display = 'none';
                timeMsg.classList.remove('hidden');
                window.setTimeout(() => timeMsg.classList.add('show'), 50);
            });
        
        musicCard.classList.add('dissolve-radial');  
        }

        function syncLyrics(timestamp) {
            if (!isPlaying) return;

            const delta = (timestamp - lastFrameTime) / 1000;
            lastFrameTime = timestamp;
            globalLyricTime += delta;

            if (!isConfessionTriggered && globalLyricTime >= confessionTriggerTime) {
                triggerConfessionSequence();
                return;
            }

            if (!isConfessionTriggered) {
                let activeIndex = -1;
                for (let i = 0; i < lyricLines.length; i++) {
                    if (globalLyricTime >= parseFloat(lyricLines[i].dataset.time)) {
                        activeIndex = i;
                    } else {
                        break;
                    }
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

        audio.addEventListener('loadedmetadata', () => {
            if (Number.isFinite(audio.duration)) {
                const mins = Math.floor(audio.duration / 60);
                const secs = Math.floor(audio.duration % 60);
                totalTimeEl.innerText = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
            }
        });

        audio.addEventListener('timeupdate', () => {
            if (audio.duration) {
                const progressPercent = (audio.currentTime / audio.duration) * 100;
                progressFill.style.width = `${progressPercent}%`;
                const currentMins = Math.floor(audio.currentTime / 60);
                const currentSecs = Math.floor(audio.currentTime % 60);
                currentTimeEl.innerText = `${currentMins}:${currentSecs < 10 ? '0' : ''}${currentSecs}`;
            }
        });

        let simInterval;
        let simTime = 0;
        function simulatePlayback() {
            clearInterval(simInterval);
            simInterval = window.setInterval(() => {
                if (!isPlaying) {
                    clearInterval(simInterval);
                    return;
                }
                simTime += 0.25;
                const dummyDuration = 135;
                const progressPercent = (simTime / dummyDuration) * 100;
                progressFill.style.width = `${progressPercent}%`;

                const currentMins = Math.floor(simTime / 60);
                const currentSecs = Math.floor(simTime % 60);
                currentTimeEl.innerText = `${currentMins}:${currentSecs < 10 ? '0' : ''}${currentSecs}`;
                if (simTime >= dummyDuration) {
                    simTime = 0;
                    pauseAudio();
                }
            }, 250);
        }

        loadTrack(0);
    }

    run();
}

document.addEventListener('DOMContentLoaded', () => {
    initializeGift(GIFT_DATA);
});