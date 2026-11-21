export function createFinaleScene({ message, lifecycle }) {
    const { requestAnimationFrame } = lifecycle;
    let canvas, ctx;
    let width, height, centerX, centerY;
    let dpr = window.devicePixelRatio || 1;
    
    // Cinematic States
    const STATES = { IDLE: 'IDLE', SWIRL: 'SWIRL', PULL: 'PULL', HEART: 'HEART' };
    let currentState = STATES.IDLE;
    let time = 0;
    const isReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Arrays
    let particles = [];
    let comets = [];
    let heartTargets = [];
    let heartScale = 1;

    const S6_CONFIG = {
        particleCount: isReducedMotion ? 400 : 1200,
        colors: {
            deepSpace: ['#8ca8ff', '#b5c8ff', '#ffdbe6'], 
            glowPink: 'rgba(255, 180, 200, 0.05)',
            cometHead: '#ffffff',
            cometTail: 'rgba(200, 220, 255, 0)'
        },
        physics: {
            spring: 0.06,
            friction: 0.82,
            wanderRadius: 2.0,
            cometForce: 3500,
            cometInfluence: 130
        },
        timing: {
            swirlDuration: 2800,
            pullDelay: 200,
            pullDuration: 2800,
            cometIntervalMin: 3000,
            cometIntervalMax: 5500,
            textDelayAfterHeart: 3500 
        }
    };

    let sequenceStartTime = null;
    let nextCometTime = 0;
    let textRevealed = false;
    let hasStarted = false;

    function revealPoem() {
        textRevealed = true;
        const textEl = document.getElementById('s6-text');
        textEl.textContent = message;
        textEl.classList.add('visible');
    }

    function setupCanvas() {
        canvas = document.getElementById('s6-canvas');
        if (!canvas) return false;
        ctx = canvas.getContext('2d', { alpha: true });
        if (!ctx) return false;
        lifecycle.listen(window, 'resize', resizeCanvas);
        resizeCanvas();
        return true;
    }

    function resizeCanvas() {
        if (!canvas) return;
        dpr = window.devicePixelRatio || 1;
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        centerX = width / 2;
        centerY = height / 2;
        
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        ctx.scale(dpr, dpr);
        
        heartScale = Math.min(width, height) * 0.015;
        if (width < 768) heartScale *= 0.8;

        if (isReducedMotion) {
            drawStillHeart();
        } else if (currentState === STATES.HEART || currentState === STATES.PULL) {
            generateHeartTargets();
            particles.forEach((p, i) => {
                if (heartTargets[i]) {
                    p.targetX = heartTargets[i].x;
                    p.targetY = heartTargets[i].y;
                }
            });
        }
    }

    function captureDOMOrigins() {
        const origins = [];
        const elements = document.querySelectorAll('.star-node.active, .star-node.completed, #moon-wrapper');
        elements.forEach(el => {
            const rect = el.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
                origins.push({
                    x: rect.left + rect.width / 2,
                    y: rect.top + rect.height / 2,
                    radius: el.id === 'moon-wrapper' ? rect.width / 2 : 15
                });
            }
        });
        return origins;
    }

    function generateParticles() {
        particles = [];
        comets = []; // Reset comets
        generateHeartTargets();
        const domOrigins = captureDOMOrigins();
        
        for (let i = 0; i < S6_CONFIG.particleCount; i++) {
            let startX, startY;
            if (Math.random() < 0.4 && domOrigins.length > 0) {
                const origin = domOrigins[Math.floor(Math.random() * domOrigins.length)];
                const angle = Math.random() * Math.PI * 2;
                const r = Math.sqrt(Math.random()) * origin.radius;
                startX = origin.x + Math.cos(angle) * r;
                startY = origin.y + Math.sin(angle) * r;
            } else {
                startX = Math.random() * width;
                startY = Math.random() * height;
            }

            const target = heartTargets[i] || { x: centerX, y: centerY };
            const z = 0.1 + Math.random() * 0.9;
            const colorTint = S6_CONFIG.colors.deepSpace[Math.floor(Math.random() * S6_CONFIG.colors.deepSpace.length)];

            particles.push({
                x: startX, y: startY,
                targetX: target.x, targetY: target.y,
                vx: 0, vy: 0,
                z: z, 
                size: (Math.random() * 1.5 + 0.5) * z,
                baseAlpha: (Math.random() * 0.5 + 0.3) * z,
                wanderPhase: Math.random() * Math.PI * 2,
                wanderSpeed: Math.random() * 0.02 + 0.01,
                colorType: Math.random() > 0.7 ? 'pink' : 'white',
                tint: colorTint
            });
        }
    }

    function generateHeartTargets() {
        heartTargets = [];
        for (let i = 0; i < S6_CONFIG.particleCount; i++) {
            let t = Math.random() * Math.PI * 2;
            let r = Math.sqrt(Math.random()); 
            let px = 16 * Math.pow(Math.sin(t), 3);
            let py = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
            let finalX = centerX + (px * heartScale * r);
            let finalY = centerY + (py * heartScale * r) - (height * 0.05);
            heartTargets.push({ x: finalX, y: finalY });
        }
    }

    function drawStillHeart() {
        generateHeartTargets();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255, 216, 235, 0.65)';
        for (const target of heartTargets) {
            ctx.beginPath();
            ctx.arc(target.x, target.y, 1, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // --- COMET LOGIC ---
    function spawnComet() {
        const side = Math.floor(Math.random() * 4); 
        let startX, startY, targetX, targetY;
        const buffer = 100;
        
        if (side === 0) {
            startX = Math.random() * width; startY = -buffer;
            targetX = centerX + (Math.random() - 0.5) * width; targetY = height + buffer;
        } else if (side === 1) {
            startX = width + buffer; startY = Math.random() * height;
            targetX = -buffer; targetY = centerY + (Math.random() - 0.5) * height;
        } else if (side === 2) {
            startX = Math.random() * width; startY = height + buffer;
            targetX = centerX + (Math.random() - 0.5) * width; targetY = -buffer;
        } else {
            startX = -buffer; startY = Math.random() * height;
            targetX = width + buffer; targetY = centerY + (Math.random() - 0.5) * height;
        }

        const angle = Math.atan2(targetY - startY, targetX - startX);
        const speed = 15 + Math.random() * 8;
        
        comets.push({
            x: startX, y: startY,
            vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
            size: Math.random() * 1.5 + 1.5,
            history: [], maxHistory: 20, active: true
        });
    }

    function applyCometForces() {
        if (comets.length === 0) return;
        const influenceSq = S6_CONFIG.physics.cometInfluence * S6_CONFIG.physics.cometInfluence;

        for (let c of comets) {
            if (!c.active) continue;
            for (let p of particles) {
                const dx = p.x - c.x; 
                const dy = p.y - c.y;
                const distSq = dx * dx + dy * dy;

                if (distSq < influenceSq && distSq > 1) {
                    const dist = Math.sqrt(distSq);
                    // Distance force MULTIPLIED by depth (p.z). Closer particles get knocked away harder!
                    const force = (S6_CONFIG.physics.cometForce / distSq) * p.z;
                    p.vx += (dx / dist) * force; 
                    p.vy += (dy / dist) * force;
                }
            }
        }
    }

    // --- RENDER LOGIC ---
    function easeExpoInOut(t) {
        if (t === 0) return 0;
        if (t === 1) return 1;
        if ((t /= 0.5) < 1) return 0.5 * Math.pow(2, 10 * (t - 1));
        return 0.5 * (-Math.pow(2, -10 * --t) + 2);
    }

    function updateAndDrawTransition(progress, phase) {
        ctx.globalCompositeOperation = 'lighter';
        
        for (let p of particles) {
            if (phase === 'swirl') {
                if (progress === 0) {
                    const explosionAngle = Math.random() * Math.PI * 2;
                    const force = Math.random() * 8 * p.z;
                    p.vx = Math.cos(explosionAngle) * force; 
                    p.vy = Math.sin(explosionAngle) * force;
                }
                
                let dx = p.x - centerX;
                let dy = p.y - centerY;
                let angle = Math.atan2(dy, dx);
                let swirlAngle = angle + Math.PI / 2; 
                
                let swirlForce = (1 - progress) * 0.4 * p.z;
                p.vx += Math.cos(swirlAngle) * swirlForce;
                p.vy += Math.sin(swirlAngle) * swirlForce;
                p.vx -= (dx * 0.002);
                p.vy -= (dy * 0.002);

                p.x += p.vx; p.y += p.vy;
                p.vx *= 0.96; p.vy *= 0.96;
                
            } else if (phase === 'pull') {
                const cinematicPull = easeExpoInOut(progress);
                const dx = p.targetX - p.x; 
                const dy = p.targetY - p.y;
                
                const pullStrength = 0.05 + (0.05 * p.z) * cinematicPull;
                p.vx += dx * pullStrength;
                p.vy += dy * pullStrength;
                
                p.vx += (Math.random() - 0.5) * 0.2; 
                p.vy += (Math.random() - 0.5) * 0.2;

                p.x += p.vx; p.y += p.vy;
                p.vx *= 0.85; p.vy *= 0.85;
            }

            p.wanderPhase += p.wanderSpeed;
            const alpha = p.baseAlpha + Math.sin(p.wanderPhase) * 0.2;
            
            ctx.fillStyle = (p.z < 0.5) ? p.tint : `rgba(255, 255, 255, ${Math.max(0.1, alpha)})`;
            ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
        }
    }

    function updateAndDrawHeart() {
        ctx.globalCompositeOperation = 'lighter';

        // 1. Manage Comets
        if (time > nextCometTime) {
            spawnComet();
            nextCometTime = time + S6_CONFIG.timing.cometIntervalMin + Math.random() * (S6_CONFIG.timing.cometIntervalMax - S6_CONFIG.timing.cometIntervalMin);
        }

        applyCometForces();

        // 2. Draw Comets
        for (let i = comets.length - 1; i >= 0; i--) {
            let c = comets[i];
            if (!c.active) continue;

            c.x += c.vx; c.y += c.vy;
            c.history.push({ x: c.x, y: c.y });
            if (c.history.length > c.maxHistory) c.history.shift();

            if (c.x < -200 || c.x > width + 200 || c.y < -200 || c.y > height + 200) {
                c.active = false; comets.splice(i, 1); continue;
            }

            // Draw Tail (Hardware optimized)
            if (c.history.length > 1) {
                ctx.beginPath(); 
                ctx.moveTo(c.history[0].x, c.history[0].y);
                for (let j = 1; j < c.history.length; j++) ctx.lineTo(c.history[j].x, c.history[j].y);
                
                const gradient = ctx.createLinearGradient(c.history[0].x, c.history[0].y, c.x, c.y);
                gradient.addColorStop(0, S6_CONFIG.colors.cometTail);
                gradient.addColorStop(1, 'rgba(255, 255, 255, 0.6)');
                
                ctx.strokeStyle = gradient; 
                ctx.lineWidth = c.size * 0.6; 
                ctx.lineCap = 'round'; 
                ctx.stroke();
            }

            // Draw glowing head natively
            ctx.beginPath(); ctx.arc(c.x, c.y, c.size * 2, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.3)'; ctx.fill();
            
            ctx.beginPath(); ctx.arc(c.x, c.y, c.size, 0, Math.PI * 2);
            ctx.fillStyle = S6_CONFIG.colors.cometHead; ctx.fill();
        }

        // 3. Heartbeat Math
        const beatFreq = time * 0.003;
        const pulse1 = Math.max(0, Math.sin(beatFreq)) ** 6;
        const pulse2 = Math.max(0, Math.sin(beatFreq - 0.6)) ** 6;
        const breathScale = 1 + (pulse1 * 0.04) + (pulse2 * 0.02) + Math.sin(time * 0.001) * 0.01;

        // Draw Heart Background Glow
        const glowRadius = Math.max(1, heartScale * 14);
        const radGlow = ctx.createRadialGradient(centerX, centerY - (height * 0.05), 0, centerX, centerY - (height * 0.05), glowRadius);
        radGlow.addColorStop(0, S6_CONFIG.colors.glowPink);
        radGlow.addColorStop(1, 'transparent');
        ctx.fillStyle = radGlow;
        ctx.beginPath(); ctx.arc(centerX, centerY - (height * 0.05), glowRadius, 0, Math.PI * 2); ctx.fill();

        // 4. Update Heart Particles
        for (let p of particles) {
            const dxTarget = p.targetX - centerX; 
            const dyTarget = p.targetY - centerY;
            
            const finalTargetX = centerX + dxTarget * breathScale + Math.cos(p.wanderPhase) * S6_CONFIG.physics.wanderRadius * p.z;
            const finalTargetY = centerY + dyTarget * breathScale + Math.sin(p.wanderPhase * 1.3) * S6_CONFIG.physics.wanderRadius * p.z;

            // Spring pulls them back into place even if a comet knocks them away
            p.vx += (finalTargetX - p.x) * S6_CONFIG.physics.spring * p.z;
            p.vy += (finalTargetY - p.y) * S6_CONFIG.physics.spring * p.z;
            
            p.vx *= S6_CONFIG.physics.friction; 
            p.vy *= S6_CONFIG.physics.friction;
            p.x += p.vx; 
            p.y += p.vy;

            p.wanderPhase += p.wanderSpeed;
            const alpha = p.baseAlpha + Math.sin(p.wanderPhase * 2) * 0.3;
            
            let fillStyle;
            if (p.vx * p.vx + p.vy * p.vy > 5) {
                fillStyle = `rgba(255, 255, 255, 0.9)`;
            } else {
                fillStyle = p.colorType === 'pink' ? `rgba(255, 200, 220, ${Math.max(0.1, alpha * 0.9)})` : `rgba(255, 255, 255, ${Math.max(0.1, alpha)})`;
            }

            ctx.fillStyle = fillStyle;
            ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
        }
    }

    function loop(timestamp) {
        if (sequenceStartTime === null) sequenceStartTime = timestamp;
        time = timestamp;

        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, width, height);

        switch (currentState) {
            case STATES.SWIRL:
                let swirlProgress = Math.min(1, (time - sequenceStartTime) / S6_CONFIG.timing.swirlDuration);
                updateAndDrawTransition(swirlProgress, 'swirl');
                
                if (swirlProgress === 1) {
                    currentState = STATES.PULL;
                    sequenceStartTime = time + S6_CONFIG.timing.pullDelay;
                }
                break;
                
            case STATES.PULL:
                if (time > sequenceStartTime) {
                    let pullProgress = Math.min(1, (time - sequenceStartTime) / S6_CONFIG.timing.pullDuration);
                    updateAndDrawTransition(pullProgress, 'pull');
                    
                    if (pullProgress === 1) {
                        currentState = STATES.HEART;
                        nextCometTime = time + 1000; // Trigger first comet 1 sec after heart forms
                        sequenceStartTime = time; 
                    }
                } else {
                    updateAndDrawTransition(1, 'swirl'); 
                }
                break;
                
            case STATES.HEART:
                updateAndDrawHeart();
                if (!textRevealed && (time - sequenceStartTime > S6_CONFIG.timing.textDelayAfterHeart)) {
                    revealPoem();
                }
                break;
        }

        requestAnimationFrame(loop);
    }

    function start() {
        if (hasStarted) return;
        hasStarted = true;

        const scene = document.getElementById('scene');
        const contentScene = document.getElementById('content-scene-finale');
        scene.classList.add('s6-takeover');
        contentScene.inert = false;
        contentScene.classList.add('active');

        if (!setupCanvas() || isReducedMotion) {
            requestAnimationFrame(revealPoem);
            return;
        }

        generateParticles();
        currentState = STATES.SWIRL;
        requestAnimationFrame(loop);
    }

    return { start };
}
