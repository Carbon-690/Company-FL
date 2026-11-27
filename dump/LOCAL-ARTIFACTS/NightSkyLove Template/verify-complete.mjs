// verify-complete.mjs
// Automated End-to-End Headless Browser Verification Suite for Night Sky Love Template
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { localGift, localPin } from './local-gift-data.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const server = http.createServer((req, res) => {
    const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
    const filePath = path.resolve(__dirname, pathname === '/' ? 'index.html' : `.${pathname}`);
    if (!filePath.startsWith(`${__dirname}${path.sep}`) || !fs.statSync(filePath, { throwIfNoEntry: false })?.isFile()) {
        res.writeHead(404);
        res.end('Not found: ' + req.url);
        return;
    }
    const ext = path.extname(filePath);
    const contentTypes = {
        '.html': 'text/html',
        '.js': 'text/javascript',
        '.mjs': 'text/javascript',
        '.css': 'text/css',
        '.mp3': 'audio/mpeg',
        '.jpg': 'image/jpeg',
        '.svg': 'image/svg+xml'
    };
    res.writeHead(200, { 'Content-Type': contentTypes[ext] || 'text/plain' });
    res.end(fs.readFileSync(filePath));
});

async function findBrowserTab(chrome, profile) {
    const portFile = path.join(profile, 'DevToolsActivePort');
    const deadline = Date.now() + 10000;
    while (Date.now() < deadline) {
        if (chrome.exitCode !== null || chrome.signalCode !== null) break;
        if (fs.existsSync(portFile)) {
            const port = fs.readFileSync(portFile, 'utf8').split('\n')[0];
            if (port) {
                const response = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(1000) }).catch(() => null);
                if (response?.ok) {
                    const tabs = await response.json();
                    const tab = tabs.find(target => target.type === 'page');
                    if (tab) return tab;
                }
            }
        }
        await delay(100);
    }
    throw new Error('Chromium did not open a DevTools tab.');
}

async function run() {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const url = `http://127.0.0.1:${server.address().port}`;
    console.log(`Server running at ${url}`);
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'nightskylove-browser-'));
    const executable = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/usr/bin/chromium';
    const chrome = spawn(executable, [
        '--headless=new',
        '--no-sandbox',
        '--disable-gpu',
        '--disable-dev-shm-usage',
        '--remote-debugging-port=0',
        `--user-data-dir=${profile}`,
        'about:blank'
    ], { stdio: ['ignore', 'ignore', 'pipe'] });
    const browserStopped = new Promise(resolve => chrome.once('close', resolve));
    chrome.stderr.on('data', d => {
        const str = d.toString();
        if (str.includes('ERROR') || str.includes('Fatal')) console.error('CHROME STDERR:', str.trim());
    });
    let ws;

    const testResults = [];
    const assert = (name, cond, details = '') => {
        testResults.push({ name, pass: !!cond, details });
        console.log((cond ? '  [PASS] ' : '  [FAIL] ') + name + (details ? ' (' + details + ')' : ''));
    };

    try {
        const [tab] = await Promise.all([findBrowserTab(chrome, profile), once(chrome, 'spawn')]);
        ws = new WebSocket(tab.webSocketDebuggerUrl);
        await once(ws, 'open', { signal: AbortSignal.timeout(10000) });

        let id = 1;
        const send = (method, params = {}, timeoutMs = 15000) => new Promise((resolve, reject) => {
            const reqId = id++;
            const timer = setTimeout(() => {
                ws.removeEventListener('message', handler);
                reject(new Error(`CDP method ${method} timed out after ${timeoutMs}ms`));
            }, timeoutMs);
            const handler = (event) => {
                const msg = JSON.parse(event.data);
                if (msg.id === reqId) {
                    clearTimeout(timer);
                    ws.removeEventListener('message', handler);
                    if (msg.error) {
                        reject(new Error(`CDP error in ${method}: ${JSON.stringify(msg.error)}`));
                    } else {
                        resolve(msg.result);
                    }
                }
            };
            ws.addEventListener('message', handler);
            ws.send(JSON.stringify({ id: reqId, method, params }));
        });

        const consoleErrors = [];
        const uncaughtExceptions = [];
        const networkFailures = [];

        const waitFor = async (condition, timeout = 8000) => (await send('Runtime.evaluate', {
            expression: `new Promise(resolve => {
                const deadline = performance.now() + ${timeout};
                function poll() {
                    if (${condition}) resolve(true);
                    else if (performance.now() >= deadline) resolve(false);
                    else requestAnimationFrame(poll);
                }
                poll();
            })`,
            awaitPromise: true,
            returnByValue: true
        })).result.value;

        const pressKey = async key => {
            const text = key.key === 'Enter' ? { text: '\r' } : {};
            await send('Input.dispatchKeyEvent', { type: 'keyDown', ...key, ...text });
            await send('Input.dispatchKeyEvent', { type: 'keyUp', ...key });
        };
        const enter = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 };

        ws.addEventListener('message', (event) => {
            const msg = JSON.parse(event.data);
            if (msg.method === 'Runtime.consoleAPICalled' && (msg.params.type === 'error' || msg.params.type === 'assert')) {
                consoleErrors.push(msg.params.args.map(a => a.value || a.description).join(' '));
            }
            if (msg.method === 'Runtime.exceptionThrown') {
                uncaughtExceptions.push(msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || ''));
            }
            if (msg.method === 'Network.responseReceived') {
                if (msg.params.response.status >= 400) {
                    networkFailures.push(msg.params.response.url + ' status: ' + msg.params.response.status);
                }
            }
        });

        async function verifyJourney() {
            await send('Page.enable');
            await send('Runtime.enable');
            await send('Network.enable');
            const pageLoaded = new Promise((resolve, reject) => {
                const timer = setTimeout(() => {
                    ws.removeEventListener('message', onMessage);
                    reject(new Error('The test page did not finish loading.'));
                }, 15000);
                function onMessage(event) {
                    if (JSON.parse(event.data).method !== 'Page.loadEventFired') return;
                    clearTimeout(timer);
                    ws.removeEventListener('message', onMessage);
                    resolve();
                }
                ws.addEventListener('message', onMessage);
            });
            await Promise.all([pageLoaded, send('Page.navigate', { url })]);

            console.log('\n=== COMPLETE E2E VERIFICATION SUITE ===');

            // Open the PIN lock before exercising the gift journey.
            const lockHidden = 'document.getElementById("pin-lock").hidden';
            const giftHidden = 'document.getElementById("scene").hidden';
            if (localPin) {
                await send('Runtime.evaluate', { expression: 'document.getElementById("pin-input").focus()' });
                await send('Input.insertText', { text: localPin === '0000' ? '9999' : '0000' });
                await pressKey(enter);
                assert('The gift stays hidden after an incorrect PIN', await waitFor(`!${lockHidden} && ${giftHidden} && document.getElementById("pin-input").getAttribute("aria-invalid") === "true"`));
                await send('Input.insertText', { text: localPin });
                await pressKey(enter);
                const opened = await waitFor(`${lockHidden} && !${giftHidden} && document.activeElement.id === "circle-container"`);
                assert('A valid PIN opens the gift and focuses the Hold control', opened);
                if (!opened) throw new Error(['The PIN handoff did not complete.', ...uncaughtExceptions, ...networkFailures].join(' '));
            } else {
                assert('The gift opens when no local PIN is configured', await waitFor(`${lockHidden} && !${giftHidden}`));
            }

            // 1. Accessibility Attributes
            console.log('\n--- 1. Initial State & Accessibility ---');
            const initialDOM = (await send('Runtime.evaluate', {
                expression: `(() => {
                    const circle = document.getElementById("circle-container");
                    const env = document.getElementById("envelope-wrapper");
                    const seal = document.getElementById("wax-seal");
                    const stars = Array.from(document.querySelectorAll(".star-node")).map(s => ({
                        id: s.id,
                        role: s.getAttribute("role"),
                        tabindex: s.getAttribute("tabindex"),
                        label: s.getAttribute("aria-label")
                    }));
                    return {
                        circleRole: circle.getAttribute("role"),
                        circleTab: circle.getAttribute("tabindex"),
                        envRole: env.getAttribute("role"),
                        envTab: env.getAttribute("tabindex"),
                        sealRole: seal.getAttribute("role"),
                        sealTab: seal.getAttribute("tabindex"),
                        stars
                    };
                })()`,
                returnByValue: true
            })).result.value;

            assert('Singularity container has role=button and tabindex=0', initialDOM.circleRole === 'button' && initialDOM.circleTab === '0');
            assert('Envelope wrapper has role=region and tabindex=0', initialDOM.envRole === 'region' && initialDOM.envTab === '0');
            assert('Wax seal has role=button and tabindex=0', initialDOM.sealRole === 'button' && initialDOM.sealTab === '0');
            assert('All 5 stars have role=button, tabindex=0, and aria-labels', initialDOM.stars.length === 5 && initialDOM.stars.every(s => s.role === 'button' && s.tabindex === '0' && !!s.label));

            // Premature click rejection
            const prematureClick = (await send('Runtime.evaluate', {
                expression: `(() => {
                    const s5 = document.getElementById("star-5");
                    s5.click();
                    return {
                        finaleActive: document.getElementById("content-scene-finale").classList.contains("active"),
                        s5Active: s5.classList.contains("active")
                    };
                })()`,
                returnByValue: true
            })).result.value;
            assert('Locked Star 5 rejects premature clicks', !prematureClick.finaleActive && !prematureClick.s5Active);

            // 2. Spatial Integrity Across Breakpoints
            console.log('\n--- 2. Spatial Integrity Across Breakpoints ---');
            const checkSpatial = async (bpName, width, height) => {
                await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: width < 768 });
                await delay(300);

                const result = (await send('Runtime.evaluate', {
                    expression: `Array.from(document.querySelectorAll(".star-node")).every(star => {
                        const bounds = star.getBoundingClientRect();
                        const x = bounds.left + bounds.width / 2;
                        const y = bounds.top + bounds.height / 2;
                        return bounds.width > 0 && x >= 0 && y >= 0 && x <= innerWidth && y <= innerHeight;
                    })`,
                    returnByValue: true
                })).result.value;

                assert(`All 5 stars inside visible viewport on ${bpName} (${width}x${height})`, result);
            };

            await checkSpatial('Desktop Standard', 1280, 800);
            await checkSpatial('Small Laptop', 1024, 600);
            await checkSpatial('Tablet Portrait', 768, 1024);
            await checkSpatial('Mobile Portrait', 375, 667);
            await checkSpatial('Mobile Landscape', 667, 375);

            // Reset back to Desktop
            await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

            const gestureIs = mode => `!document.getElementById("gesture-hint").hidden &&
                document.getElementById("gesture-hint").dataset.gesture === "${mode}"`;
            const gestureHidden = 'document.getElementById("gesture-hint").hidden';

            // 3. Singularity charging & unlock
            console.log('\n--- 3. Cosmic Unlock & Singularity ---');
            assert('The cosmic hand demonstrates Hold after inactivity', await waitFor(gestureIs('hold')));
            assert('The gesture guide leaves the opening locked', await waitFor('!document.getElementById("interactive-layer").inert'));
            const space = { key: ' ', code: 'Space', windowsVirtualKeyCode: 32 };
            await send('Runtime.evaluate', { expression: `document.getElementById("circle-container").focus();` });
            await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...space });
            const unlockedState = await waitFor('document.getElementById("interactive-layer").inert');
            await send('Input.dispatchKeyEvent', { type: 'keyUp', ...space });
            assert('Singularity charging completed and unlocked state set', unlockedState === true);
            assert('The envelope receives focus when it settles', await waitFor('document.activeElement.id === "envelope-wrapper"'));

            // 4. Wax Seal Interaction with Real Pointer Events
            console.log('\n--- 4. Wax Seal & Envelope Interaction ---');
            const sealPos = (await send('Runtime.evaluate', {
                expression: `(() => {
                    const r = document.getElementById("wax-seal").getBoundingClientRect();
                    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
                })()`,
                returnByValue: true
            })).result.value;

            assert('The envelope shows the left-swipe cue after inactivity', await waitFor(gestureIs('swipe-left')));

            // Click seal before flip
            await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: sealPos.x, y: sealPos.y, button: 'left', clickCount: 1 });
            await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: sealPos.x, y: sealPos.y, button: 'left', clickCount: 1 });

            const preFlipSeal = (await send('Runtime.evaluate', {
                expression: `({
                    opened: document.getElementById("envelope-card").classList.contains("opened"),
                    hint: !document.getElementById("gesture-hint").hidden
                        && document.getElementById("gesture-hint").dataset.gesture === "swipe-left"
                })`,
                returnByValue: true
            })).result.value;
            assert('Clicking seal before flip triggers swipe hint and stays closed', !preFlipSeal.opened && preFlipSeal.hint);

            // Keyboard envelope flip
            await pressKey({ key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 });
            await delay(650);
            await pressKey({ key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
            await delay(650);

            // Real mouse click on wax seal after viewing back
            await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: sealPos.x, y: sealPos.y, button: 'left', clickCount: 1 });
            await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: sealPos.x, y: sealPos.y, button: 'left', clickCount: 1 });
            assert('Real mouse click on wax seal successfully opens envelope', await waitFor('document.getElementById("envelope-card").classList.contains("opened")'));

            // Note emergence
            await waitFor('document.querySelector(".love-note")?.classList.contains("revealed")');
            const noteData = (await send('Runtime.evaluate', {
                expression: `(() => {
                    const note = document.querySelector(".love-note");
                    const cta = document.querySelector(".night-sky-cta");
                    return {
                        greeting: note?.querySelector(".note-greeting")?.textContent,
                        message: note?.querySelector(".note-body")?.textContent,
                        ctaText: cta?.textContent
                    };
                })()`,
                returnByValue: true
            })).result.value;
            assert('The saved greeting and message appear on the letter', noteData.greeting === localGift.letter.greeting && noteData.message === localGift.letter.message);
            assert('Love letter emerged with Open Night Sky CTA', noteData.ctaText === localGift.letter.cta);

            // Open sky CTA click
            await send('Runtime.evaluate', { expression: `document.querySelector(".night-sky-cta").click();` });
            const storyStarUnlocked = await waitFor('document.activeElement.id === "star-1"', 10000);

            // 5. Star 1 Journey
            console.log('\n--- 5. Star 1: Our Story ---');
            assert('Star 1 unlocks and receives focus after the letter', storyStarUnlocked);
            assert('The active star receives a tap cue after inactivity', await waitFor(gestureIs('tap'), 10000));

            await pressKey(enter);
            assert('Star 1 story reading scene active', await waitFor('document.activeElement.id === "story-card-s1"'));
            assert('Activating the star dismisses the tap cue', await waitFor(gestureHidden));

            // Star 1 text accessible attributes
            const s1A11y = (await send('Runtime.evaluate', {
                expression: `(() => {
                    const p = document.querySelector(".story-p-s1");
                    const span = p?.querySelector(".ink-word");
                    return { text: p?.querySelector(".visually-hidden")?.textContent, isHidden: span?.getAttribute("aria-hidden") === "true" };
                })()`,
                returnByValue: true
            })).result.value;
            const firstParagraph = localGift.story.trim().split(/\r?\n\s*\r?\n/)[0].trim();
            assert('Star 1 provides the saved story outside the decorative animated spans', s1A11y.text === firstParagraph && s1A11y.isHidden);

            // Continue to Star 2
            await send('Runtime.evaluate', {
                expression: `(() => {
                    const card = document.getElementById("story-card-s1");
                    card.scrollTo({ top: card.scrollHeight, behavior: "instant" });
                })()`
            });
            assert('Scrolling the story to the end enables Continue', await waitFor('!document.getElementById("btn-continue-s1").disabled'));
            await send('Runtime.evaluate', { expression: `document.getElementById("btn-continue-s1").click();` });
            // 6. Star 2 Keepsakes
            console.log('\n--- 6. Star 2: Keepsakes ---');
            assert('Star 2 unlocked and focused', await waitFor('document.activeElement.id === "star-2"'));
            await pressKey(enter);

            // Progress through all 6 cards
            for (let c = 0; c < 6; c++) {
                const cardIsFocused = await waitFor(`document.activeElement === document.querySelectorAll(".card-container-s2")[${c}]`);
                if (!cardIsFocused) throw new Error(`Keepsake ${c + 1} did not receive focus.`);
                await pressKey(enter);
                await pressKey(enter);
            }

            assert('Star 2 completed and Star 3 unlocked and focused', await waitFor('document.activeElement.id === "star-3"'));

            // 7. Star 3 Memory Orbit
            console.log('\n--- 7. Star 3: Memory Orbit ---');
            await pressKey(enter);
            assert('Memory Orbit focuses its reveal button', await waitFor('document.activeElement.id === "btnRevealS3"'));

            const dynamicQ = (await send('Runtime.evaluate', { expression: `document.getElementById("c-s3-q-dynamic").textContent`, returnByValue: true })).result.value;
            assert('Star 3 shows the saved memory prompt', dynamicQ === localGift.memoryPrompt);

            await pressKey(enter);
            assert('The orbit focuses the first memory card', await waitFor('document.activeElement.matches(".s3-memory-card")'));
            const firstPhotoSlotsMatch = (await send('Runtime.evaluate', {
                expression: `(() => {
                    const photos = ${JSON.stringify(localGift.photos)};
                    const cards = document.querySelectorAll(".s3-photo-art");
                    return photos.every((photo, index) => cards[index]?.style.backgroundImage.includes(photo));
                })()`,
                returnByValue: true
            })).result.value;
            assert('Memory Orbit displays the configured photos in order', firstPhotoSlotsMatch);

            await waitFor(`(() => {
                const card = document.activeElement;
                const bounds = card.getBoundingClientRect();
                return card.contains(document.elementFromPoint(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2));
            })()`);
            const activeCardPos = (await send('Runtime.evaluate', {
                expression: `(() => {
                    const r = document.activeElement.getBoundingClientRect();
                    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
                })()`,
                returnByValue: true
            })).result.value;

            // Real mouse click on active memory card
            await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: activeCardPos.x, y: activeCardPos.y, button: 'left', clickCount: 1 });
            await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: activeCardPos.x, y: activeCardPos.y, button: 'left', clickCount: 1 });
            assert('Real mouse click on memory card opens lightbox', await waitFor('document.getElementById("lightboxS3").classList.contains("active")'));
            const tabKey = { key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 };
            await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...tabKey });
            await send('Input.dispatchKeyEvent', { type: 'keyUp', ...tabKey });
            assert('The expanded memory keeps keyboard focus inside', (await send('Runtime.evaluate', {
                expression: `document.activeElement.id === "lightboxCloseS3"`,
                returnByValue: true
            })).result.value);

            // Escape closes lightbox
            await pressKey({ key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
            assert('Escape key closes lightbox', await waitFor('!document.getElementById("lightboxS3").classList.contains("active")'));

            // Continue to Star 4
            assert('Memory Orbit makes Continue available', await waitFor('document.getElementById("btnContinueS3").getClientRects().length > 0'));
            await send('Runtime.evaluate', { expression: 'document.getElementById("btnContinueS3").click()' });

            // 8. Star 4 Special Dates
            console.log('\n--- 8. Star 4: Special Dates ---');
            assert('Star 4 unlocked and focused', await waitFor('document.activeElement.id === "star-4"'));
            await pressKey(enter);
            assert('Star 4 cinematic title overlay rendered', await waitFor('document.querySelector(".s4-cinematic-title")?.classList.contains("visible")'));

            console.log('Waiting for Star 4 date reveals and Star 5 unlock...');
            assert('Star 5 receives focus after the date reveal', await waitFor('document.activeElement.id === "star-5"', 12000));
            const revealedDates = (await send('Runtime.evaluate', {
                expression: 'Array.from(document.querySelectorAll(".date-star-wrapper.revealing .date-label"), label => label.textContent)',
                returnByValue: true
            })).result.value;
            assert('Special Dates reveals the configured dates in order', JSON.stringify(revealedDates) === JSON.stringify(localGift.dates));

            // 9. Star 5 Finale
            console.log('\n--- 9. Star 5: Resilient Heart Finale ---');
            const s5Info = (await send('Runtime.evaluate', {
                expression: `(() => {
                    const s5 = document.getElementById("star-5");
                    return {
                        active: s5?.classList.contains("active"),
                        hasHalo: !!s5?.querySelector(".s6-halo"),
                        hasHint: !!s5?.querySelector(".s6-hint"),
                        hintText: s5?.querySelector(".s6-hint")?.textContent
                    };
                })()`,
                returnByValue: true
            })).result.value;
            assert('Star 5 unlocked with spinning halo and Final Star hint', s5Info.active && s5Info.hasHalo && s5Info.hasHint && s5Info.hintText === 'Final Star');

            await pressKey(enter);
            assert('Star 5 finale canvas scene active', await waitFor('document.getElementById("content-scene-finale").classList.contains("active")'));

            console.log('Waiting for heart formation and poetic reveal...');
            assert('Finale reveals the same message as the opening letter', await waitFor(`document.getElementById("s6-text").classList.contains("visible") && document.getElementById("s6-text").textContent === ${JSON.stringify(localGift.letter.message)}`, 12000));

            // 10. System Health
            console.log('\n--- 10. System Health & Diagnostics ---');
            assert('Zero Console Errors', consoleErrors.length === 0, consoleErrors.join(', '));
            assert('Zero Uncaught Exceptions', uncaughtExceptions.length === 0, uncaughtExceptions.join(', '));
            assert('Zero Network 404 Failures', networkFailures.length === 0, networkFailures.join(', '));

            const total = testResults.length;
            const passed = testResults.filter(t => t.pass).length;
            const failed = testResults.filter(t => !t.pass).length;

            console.log('\n' + '='.repeat(50));
            console.log(`TOTAL TESTS: ${total} | PASSED: ${passed} | FAILED: ${failed}`);
            console.log('='.repeat(50));

            process.exitCode = failed > 0 ? 1 : 0;
        }
        await verifyJourney();
    } finally {
        ws?.close();
        chrome.kill();
        server.close();
        await browserStopped;
        fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
    }
}

try {
    await run();
} catch (error) {
    console.error('Fatal test error:', error);
    process.exitCode = 1;
}
