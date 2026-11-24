import { adaptMelodyGift, melodyDemoPayload } from './config.js?v=public-demo';
import { loadRecipientGift } from './gift-loader.js?v=public-demo';

function initializeGift(CONFIG) {
    const content = document.getElementById('gift-content');
    const initialMarkup = content.innerHTML;
    const controller = new AbortController();
    const audios = new Set();
    const on = (target, event, callback, options) =>
        target.addEventListener(event, callback, { ...options, signal: controller.signal });
    const reportError = error => { if (error.name !== 'AbortError') console.error(error); };

    function wait(register) {
        return new Promise((resolve, reject) => {
            controller.signal.throwIfAborted();
            const abort = () => {
                cleanup?.();
                reject(controller.signal.reason);
            };
            const cleanup = register(() => {
                controller.signal.removeEventListener('abort', abort);
                cleanup?.();
                resolve();
            });
            controller.signal.addEventListener('abort', abort, { once: true });
        });
    }

    const sleep = delay => wait(done => {
        const timer = window.setTimeout(done, delay);
        return () => window.clearTimeout(timer);
    });
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const motionDelay = async delay => {
        controller.signal.throwIfAborted();
        if (!reduceMotion.matches) await sleep(delay);
    };
    const imageUrl = src => src ? `url(${CSS.escape(src)})` : 'none';

    const makeAudio = () => {
        const audio = new Audio();
        audio.preload = 'none';
        audios.add(audio);
        return audio;
    };

    async function run() {
        // 1. Initialize DOM Elements
        const bgLayer = document.getElementById('bg-layer');
        const dimOverlay = document.getElementById('dim-overlay');
        const storyAnnouncement = document.getElementById('story-announcement');
        const announce = text => { storyAnnouncement.textContent = text; };
        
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
        text5.firstElementChild.textContent = CONFIG.sequence.step5;

        const bgVideo1 = document.getElementById('bg-video-1');
        const bgVideo2 = document.getElementById('bg-video-2');
        function loadRevealVideos() {
            if (CONFIG.assets.introVideo && !bgVideo1.hasAttribute('src')) bgVideo1.src = CONFIG.assets.introVideo;
            if (CONFIG.assets.loopVideo && !bgVideo2.hasAttribute('src')) bgVideo2.src = CONFIG.assets.loopVideo;
        }

        // Audio Instances
        const typingAudio = makeAudio();
        typingAudio.loop = true;
        typingAudio.playbackRate = 1.5;
        let isTyping = false;

        // The server has authorized the gift. Wait for a gesture before playing media.
        const startOverlay = document.getElementById('start-overlay');
        await wait(done => {
            on(startOverlay, 'click', () => {
                if (CONFIG.audios.typingSound && !reduceMotion.matches) {
                    typingAudio.src = CONFIG.audios.typingSound;
                    typingAudio.muted = true;
                    typingAudio.play().then(() => {
                        if (!isTyping) {
                            typingAudio.pause();
                            typingAudio.currentTime = 0;
                        }
                    }).catch(() => {}).finally(() => {
                        typingAudio.muted = false;
                    });
                }

                startOverlay.inert = true;
                startOverlay.classList.add('hidden');
                done();
            }, { once: true });
        });

        bgLayer.style.backgroundImage = imageUrl(CONFIG.images.introBackground);
        if (!reduceMotion.matches) loadRevealVideos();

        // 2. Begin Animation Sequence
        await motionDelay(500);
        bgLayer.classList.add('active');
        await motionDelay(200);
        dimOverlay.classList.add('active');
        await motionDelay(800);

        const { transitionGap = 800, readTime = 2500 } = CONFIG.timing;

        // Typewriter Engine
        async function typeWriter(element, text) {
            element.classList.add('show');
            announce(text);
            if (reduceMotion.matches) {
                element.textContent = text;
                return;
            }
            element.classList.add('typing-cursor');
            if (CONFIG.audios.typingSound) {
                isTyping = true;
                typingAudio.play().catch(() => {});
            }

            const characters = typeof Intl.Segmenter === 'function'
                ? Array.from(new Intl.Segmenter().segment(text), item => item.segment)
                : text;
            for (const character of characters) {
                element.textContent += character;
                await sleep(120);
            }

            isTyping = false;
            typingAudio.pause();
            element.classList.remove('typing-cursor');
        }

        // Story Sequences
        await typeWriter(text1, CONFIG.sequence.step1);
        await sleep(1500);
        text1.classList.add('exit');
        await motionDelay(transitionGap);

        await typeWriter(text2, `${CONFIG.recipientName} 💓`);
        await sleep(1500);
        text2.classList.add('exit');
        await motionDelay(transitionGap);

        if (window.matchMedia('(orientation: portrait) and (max-width: 767px)').matches) {
            const landscape = window.matchMedia('(orientation: landscape)');
            tiltScreen.classList.add('show');
            announce(CONFIG.sequence.tiltHint);
            await wait(done => {
                const timer = window.setTimeout(done, 4500);
                on(landscape, 'change', done, { once: true });
                return () => {
                    window.clearTimeout(timer);
                    landscape.removeEventListener('change', done);
                };
            });
            tiltScreen.classList.add('exit');
            await motionDelay(transitionGap);
        }

        text3.classList.add('show');
        announce(CONFIG.sequence.step3);
        await sleep(4000);
        text3.classList.add('exit');
        await motionDelay(transitionGap);

        text4.classList.add('show');
        text5.classList.add('show');
        text4Container.classList.add('active');
        text4Container.inert = false;
        text5.focus({ preventScroll: true });

        // CTA Tap Handler
        await wait(done => {
            on(text4Container, 'click', done, { once: true });
        });

        text4Container.inert = true;
        text4Container.classList.remove('active');
        text4.classList.add('exit');
        text5.classList.add('exit');
        bgLayer.classList.remove('active');

        await motionDelay(1500);
        bgLayer.style.backgroundImage = imageUrl(CONFIG.images.mainMusicBackground);
        bgLayer.classList.add('active', 'music-stage');
        await motionDelay(1000);

        // 3. Music Card & Synced Message Sequence
        const musicCard = document.getElementById('music-card-container');
        musicCard.classList.add('active');
        musicCard.inert = false;

        const canvasSection = document.getElementById('canvas-section');
        musicCard.style.backgroundImage = imageUrl(CONFIG.images.musicCardBackground);

        let currentTrackIndex = 0;
        let isPlaying = false;
        let isConfessionTriggered = false;

        const lyricWrapper = document.getElementById('lyric-wrapper');
        const lyricMask = lyricWrapper.parentElement;
        const maskStyle = getComputedStyle(lyricMask);
        const fadePercent = Number.parseFloat(maskStyle.getPropertyValue('--lyric-fade'));
        const activeScale = Number(maskStyle.getPropertyValue('--lyric-active-scale') || 1);
        const segmenterAvailable = typeof Intl.Segmenter === 'function';
        const graphemeSegmenter = segmenterAvailable ? new Intl.Segmenter() : null;
        const sentenceSegmenter = segmenterAvailable ? new Intl.Segmenter(undefined, { granularity: 'sentence' }) : null;

        function splitLyricBlock(text, fits) {
            const units = graphemeSegmenter
                ? Array.from(graphemeSegmenter.segment(text), ({ segment }) => segment)
                // Keep combining marks and common emoji sequences with their base on older browsers.
                : text.match(/(?:\p{Regional_Indicator}{2}|.)(?:\p{Mark}|\p{Emoji_Modifier}|[\u{E0020}-\u{E007F}]|\u200D.)*/gu);
            const blocks = [];
            let start = 0;
            while (start < units.length) {
                const through = end => units.slice(start, end).join('').trim();
                let end = Math.min(start + 72, units.length);
                if (!fits(through(end))) {
                    let low = start + 1;
                    let high = end - 1;
                    while (low < high) {
                        const middle = Math.ceil((low + high) / 2);
                        if (fits(through(middle))) low = middle;
                        else high = middle - 1;
                    }
                    end = low;
                }
                if (end < units.length) {
                    let boundary = end;
                    while (boundary > start && !/\s/u.test(units[boundary]) &&
                        !/^[\s,;:，；：、]$/u.test(units[boundary - 1])) boundary--;
                    if (boundary > start && boundary < end && fits(through(boundary))) end = boundary;
                }
                const block = through(end);
                if (block) blocks.push(block);
                start = end;
                while (start < units.length && /^\s$/u.test(units[start])) start++;
            }
            return blocks;
        }

        function createLyricLine(text) {
            const line = document.createElement('p');
            line.className = 'lyric-line';
            line.textContent = text;
            return line;
        }

        function lyricHeightLimit() {
            return Math.floor(lyricMask.clientHeight * (100 - 2 * fadePercent) / (100 * activeScale));
        }

        function withLyricMeasurement(heightLimit, format) {
            if (!heightLimit) return format(() => true);
            const probe = createLyricLine('');
            probe.style.visibility = 'hidden';
            lyricWrapper.append(probe);
            try {
                return format(text => {
                    probe.textContent = text;
                    return probe.offsetHeight <= heightLimit;
                });
            } finally {
                probe.remove();
            }
        }

        function scheduleLyricLines(lines, startTime) {
            let nextTime = startTime;
            for (const line of lines) {
                line.dataset.time = nextTime.toFixed(1);
                nextTime += Math.max(Array.from(line.textContent).length * 0.065, 3.5);
            }
            return nextTime + (lines.length ? 1.5 : 0);
        }

        const paragraphs = CONFIG.musicCardText.fakePersonalText.split(/\r\n?|[\n\u2028\u2029]/u)
            .map(paragraph => paragraph.trim().replace(/\s+/gu, ' '))
            .filter(Boolean);
        const sentences = paragraphs.flatMap(paragraph => sentenceSegmenter
            ? Array.from(sentenceSegmenter.segment(paragraph), ({ segment }) => segment.trim())
            : paragraph.match(/.+?(?:[。！？]+|[.!?]+["'”’»)]*(?=\s|$)|$)/gu).map(sentence => sentence.trim()));
        const lyricLines = withLyricMeasurement(lyricHeightLimit(), fits =>
            sentences.flatMap(sentence => splitLyricBlock(sentence, fits)).map(createLyricLine));
        lyricWrapper.append(...lyricLines);
        let confessionTriggerTime = scheduleLyricLines(lyricLines, 1);

        const btnPlayPause = document.getElementById('btn-play-pause');
        const btnNext = document.getElementById('btn-next');
        const btnPrev = document.getElementById('btn-prev');
        const iconPlay = document.getElementById('icon-play');
        const iconPause = document.getElementById('icon-pause');
        const trackNameEl = document.getElementById('track-name');
        const currentTimeEl = document.getElementById('current-time');
        const totalTimeEl = document.getElementById('total-time');
        const progressFill = document.getElementById('progress-fill');
        const playbackStatus = document.getElementById('playback-status');

        const audio = makeAudio();
        audio.preload = 'metadata';
        let currentLyricIndex = -1;
        let previousPlaybackTime = 0;
        let playRequest = 0;
        let audioWaitTimer = null;
        let silentStartedAt = null;
        let silentTimer;
        const { playlist } = CONFIG;
        controller.signal.addEventListener('abort', () => {
            window.clearTimeout(audioWaitTimer);
            window.clearInterval(silentTimer);
        }, { once: true });

        function formatTime(seconds) {
            return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
        }

        function updatePlayer() {
            const { duration, currentTime } = audio;
            const hasDuration = Number.isFinite(duration) && duration > 0;
            totalTimeEl.textContent = hasDuration ? formatTime(duration) : '—';
            currentTimeEl.textContent = formatTime(currentTime);
            progressFill.style.width = hasDuration ? `${(currentTime / duration) * 100}%` : '0%';
        }

        function showPlaybackState(playing) {
            isPlaying = playing;
            iconPlay.style.display = playing ? 'none' : 'block';
            iconPause.style.display = playing ? 'block' : 'none';
            btnPlayPause.setAttribute('aria-label', playing ? 'Pause' : 'Play');
        }

        function silentElapsed() {
            return silentStartedAt === null ? 0 : (performance.now() - silentStartedAt) / 1000;
        }

        function stopSilentPlayback() {
            previousPlaybackTime += silentElapsed();
            silentStartedAt = null;
            window.clearInterval(silentTimer);
        }

        function clearAudioWait() {
            window.clearTimeout(audioWaitTimer);
            audioWaitTimer = null;
        }

        function waitForAudio() {
            if (!isPlaying || isConfessionTriggered || silentStartedAt !== null || audioWaitTimer !== null) return;

            playbackStatus.textContent = 'Loading audio…';
            audioWaitTimer = window.setTimeout(continueWithoutAudio, 10000);
        }

        function continueWithoutAudio() {
            if (controller.signal.aborted || !isPlaying || isConfessionTriggered || silentStartedAt !== null) return;

            clearAudioWait();
            playbackStatus.textContent = 'Audio unavailable. The message will continue silently.';
            silentStartedAt = performance.now();
            silentTimer = window.setInterval(syncLyrics, 150);
            audio.pause();
        }

        function playAudio() {
            const request = ++playRequest;
            showPlaybackState(true);
            if (!playlist[currentTrackIndex]?.file) {
                continueWithoutAudio();
                return;
            }

            if (audio.error) {
                previousPlaybackTime += audio.currentTime;
                audio.load();
            }
            waitForAudio();
            audio.play().catch(() => {
                if (request === playRequest) continueWithoutAudio();
            });
        }

        function pauseAudio() {
            playRequest++;
            showPlaybackState(false);
            clearAudioWait();
            if (silentStartedAt === null) playbackStatus.textContent = '';
            stopSilentPlayback();
            audio.pause();
        }

        function loadTrack(index) {
            playRequest++;
            clearAudioWait();
            stopSilentPlayback();
            previousPlaybackTime += audio.currentTime;
            currentTrackIndex = index;
            const track = playlist[index];
            if (track?.file) audio.src = track.file;
            else if (audio.hasAttribute('src')) {
                audio.removeAttribute('src');
                audio.load();
            }
            trackNameEl.textContent = track?.title || 'Melody Secret';
            playbackStatus.textContent = '';
            updatePlayer();
            if (isPlaying) playAudio();
        }

        on(btnPlayPause, 'click', () => {
            if (isPlaying) pauseAudio();
            else playAudio();
        });

        btnNext.disabled = btnPrev.disabled = playlist.length < 2;
        on(btnNext, 'click', () => {
            loadTrack((currentTrackIndex + 1) % playlist.length);
        });

        on(btnPrev, 'click', () => {
            loadTrack((currentTrackIndex - 1 + playlist.length) % playlist.length);
        });

        // 4. Cinematic Romantic Confession Sequence
        async function triggerConfessionSequence() {
            isConfessionTriggered = true;
            clearAudioWait();
            stopSilentPlayback();
            lyricObserver.disconnect();

            const revealOverlay = document.getElementById('romantic-reveal-overlay');
            revealOverlay.classList.remove('hidden');

            // Start the Velvet Edge-Inward Dissolve on the music card & dim the backdrop
            musicCard.inert = true;
            musicCard.classList.add('dissolve-radial');
            bgLayer.classList.remove('active');

            // Let the card dissolve visibly before fading in the black confession overlay
            await motionDelay(1400);
            revealOverlay.classList.add('active');
            await motionDelay(1400);

            const revealContainer = document.getElementById('reveal-container');
            revealContainer.classList.remove('hidden');

            const revLine1 = document.getElementById('rev-line1');
            const revLine2 = document.getElementById('rev-line2');
            const revLine3 = document.getElementById('rev-line3');

            const [firstLine, secondLine, finalLine] = CONFIG.musicCardText.confessionLines;
            for (const [element, message, hold] of [[revLine1, firstLine, readTime], [revLine2, secondLine, 4200]]) {
                if (!message?.trim()) continue;
                element.textContent = message;
                element.classList.add('appear');
                announce(message);
                await sleep(hold);
                element.classList.remove('appear');
                element.classList.add('dissolve-radial');
                await motionDelay(1900);
            }

            // Crossfade into the loop, even if the intro video cannot play.
            let loopStarted = false;
            async function showLoopVideo() {
                if (controller.signal.aborted || loopStarted || !CONFIG.assets.loopVideo || reduceMotion.matches) return;
                loopStarted = true;
                try {
                    await bgVideo2.play();
                } catch {
                    return;
                }
                controller.signal.throwIfAborted();
                bgVideo2.classList.replace('faded-out', 'show');
                await sleep(500);
                bgVideo1.classList.replace('show', 'faded-out');
            }
            if (!reduceMotion.matches) {
                loadRevealVideos();
                if (CONFIG.assets.introVideo) {
                    const playLoop = () => { showLoopVideo().catch(reportError); };
                    on(bgVideo1, 'ended', playLoop, { once: true });
                    on(bgVideo1, 'error', playLoop, { once: true });
                    bgVideo1.play().then(() => {
                        bgVideo1.classList.replace('faded-out', 'show');
                    }).catch(playLoop);
                } else {
                    showLoopVideo().catch(reportError);
                }
            }

            // Word-by-Word Final Message
            const finalWords = finalLine?.match(/\S+/g) || [];

            finalWords.forEach((word, index) => {
                const span = document.createElement('span');
                span.textContent = word;
                span.classList.add('word-reveal');
                span.style.animationDelay = `${index * 1.2}s`;
                if (index > 0) revLine3.append(' ');
                revLine3.appendChild(span);
            });
            // A cached page may still mark the footer hidden or omit its ID.
            document.getElementById('reveal-footer')?.removeAttribute('hidden');
            revLine3.classList.add('appear');
            if (finalWords.length) announce(finalWords.join(' '));

            const totalWordTimeMs = reduceMotion.matches
                ? Math.max(readTime, finalWords.length * 300)
                : finalWords.length * 1200 + 5500;
            if (finalWords.length) await sleep(totalWordTimeMs);

            const ctaContainer = document.getElementById('cta-container');
            ctaContainer.classList.remove('hidden');
            revealOverlay.classList.add('responses-ready');

            const btnYes = document.getElementById('btn-yes');
            const btnTime = document.getElementById('btn-time');
            const responseMessage = document.getElementById('take-time-msg');
            function showResponse() {
                ctaContainer.classList.add('hidden');
                responseMessage.classList.remove('hidden');
                responseMessage.focus({ preventScroll: true });
                sleep(50).then(() => responseMessage.classList.add('show')).catch(reportError);
            }

            on(btnYes, 'click', () => {
                if (CONFIG.instagramUrl) {
                    try {
                        const replyUrl = new URL(CONFIG.instagramUrl);
                        if (replyUrl.protocol === 'https:' && !replyUrl.username && !replyUrl.password) {
                            window.location.assign(replyUrl.href);
                            return;
                        }
                    } catch {
                        // Use the in-gift message if the reply link is malformed.
                    }
                }
                responseMessage.textContent = 'Let them know how you feel when you’re ready.';
                showResponse();
            });
            on(btnTime, 'click', showResponse);
            btnYes.focus({ preventScroll: true });
        }

        function centerActiveLyric() {
            const activeLine = lyricLines[currentLyricIndex];
            if (!activeLine) return;

            const offset = (canvasSection.clientHeight - activeLine.offsetHeight) / 2 - activeLine.offsetTop;
            lyricWrapper.style.transform = `translateY(${offset}px)`;
        }

        function lyricElapsed() {
            return previousPlaybackTime + audio.currentTime + silentElapsed();
        }

        function fitRemainingLyrics() {
            if (isConfessionTriggered || !lyricWrapper.isConnected) return;
            const heightLimit = lyricHeightLimit();
            if (!heightLimit) return;
            const firstPending = Math.max(0, currentLyricIndex);
            const pending = lyricLines.slice(firstPending);
            const oversized = new Set(pending.filter(line => line.offsetHeight > heightLimit));
            if (oversized.size) {
                let startTime = Number(pending[0].dataset.time);
                const fitted = withLyricMeasurement(heightLimit, fits => pending.flatMap(line => {
                    if (!oversized.has(line)) return [line];
                    const parts = splitLyricBlock(line.textContent, fits).map(createLyricLine);
                    if (parts.length <= 1) return [line];
                    if (line === lyricLines[currentLyricIndex]) {
                        // Give a split active block time to finish without replaying completed text.
                        startTime = lyricElapsed();
                        parts[0].classList.add('active');
                        announce(parts[0].textContent);
                    }
                    line.replaceWith(...parts);
                    return parts;
                }));
                lyricLines.splice(firstPending, pending.length, ...fitted);
                confessionTriggerTime = scheduleLyricLines(fitted, startTime);
            }
            centerActiveLyric();
        }

        function syncLyrics() {
            if (!isPlaying || isConfessionTriggered) return;

            const elapsed = lyricElapsed();
            if (elapsed >= confessionTriggerTime) {
                triggerConfessionSequence().catch(reportError);
                return;
            }

            let activeIndex = currentLyricIndex;
            while (activeIndex + 1 < lyricLines.length && elapsed >= Number(lyricLines[activeIndex + 1].dataset.time)) {
                activeIndex++;
            }
            if (activeIndex === currentLyricIndex) return;

            currentLyricIndex = activeIndex;
            lyricLines.forEach((line, index) => {
                line.classList.toggle('passed', index < activeIndex);
                line.classList.toggle('active', index === activeIndex);
            });
            announce(lyricLines[activeIndex].textContent);
            centerActiveLyric();
        }

        const lyricObserver = new ResizeObserver(fitRemainingLyrics);
        controller.signal.addEventListener('abort', () => lyricObserver.disconnect(), { once: true });
        lyricObserver.observe(canvasSection);
        document.fonts?.ready.then(fitRemainingLyrics);

        on(audio, 'durationchange', updatePlayer);
        on(audio, 'playing', () => {
            if (audio.paused || isConfessionTriggered) return;

            clearAudioWait();
            stopSilentPlayback();
            playbackStatus.textContent = '';
            showPlaybackState(true);
        });
        on(audio, 'waiting', () => {
            if (!audio.paused) waitForAudio();
        });
        on(audio, 'pause', () => {
            if (isPlaying && audio.paused && !audio.ended && !audio.error && silentStartedAt === null) pauseAudio();
        });
        on(audio, 'timeupdate', () => {
            updatePlayer();
            syncLyrics();
        });
        on(audio, 'error', () => {
            if (audio.error) continueWithoutAudio();
        });
        on(audio, 'ended', () => {
            syncLyrics();
            if (!isPlaying) return;

            if (isConfessionTriggered) {
                pauseAudio();
            } else {
                loadTrack((currentTrackIndex + 1) % playlist.length);
            }
        });

        loadTrack(0);
        btnPlayPause.focus({ preventScroll: true });
    }

    document.title = `A message for ${CONFIG.recipientName}`;
    run().catch(reportError);
    return () => {
        controller.abort();
        for (const media of [...audios, ...content.querySelectorAll('video')]) {
            media.pause();
            media.removeAttribute('src');
            media.load();
        }
        content.innerHTML = initialMarkup;
    };
}

loadRecipientGift({
    templateKey: 'melody-secret',
    templateVersion: 2,
    hydrate: (payload, mediaUrl) => initializeGift(adaptMelodyGift(payload, mediaUrl)),
    mountDemo: () => initializeGift(adaptMelodyGift(melodyDemoPayload)),
});
