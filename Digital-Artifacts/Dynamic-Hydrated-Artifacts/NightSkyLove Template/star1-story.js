import { formatStoryParagraphs } from './story-paragraphs.js';

export function createStoryScene({ story, presentation, onComplete, lifecycle }) {
    const { setTimeout, requestAnimationFrame, cancelAnimationFrame } = lifecycle;
    let s1ScrollObserver = null;
    let s1WarpStars = [];
    let s1WarpAnimFrame;
    let s1CtaScrollHandler = null;
    const Physics = { speed: 0.5, targetSpeed: 0.5, trailLength: 1, fov: 250 };
    
    let isEndingS1 = false;
    
    function init() {
        const card = document.getElementById('story-card-s1');
        const actions = card.querySelector('.cta-wrapper-s1');
        if (presentation?.title) card.querySelector('.story-title-s1').textContent = presentation.title;

        for (const paragraph of formatStoryParagraphs(story)) {
            const text = document.createElement('p');
            text.className = 'story-p-s1';
            text.dataset.animate = 'true';
            const tag = presentation?.emphasis.get(paragraph);
            const content = tag ? document.createElement(tag) : text;
            content.textContent = paragraph;
            if (tag) text.appendChild(content);
            card.insertBefore(text, actions);
        }

        card.querySelectorAll('[data-animate="true"]').forEach(el => {
            const content = el.firstElementChild ?? el;
            const rawText = content.textContent.trim();
            const readableText = document.createElement('span');
            readableText.className = 'visually-hidden';
            readableText.textContent = rawText;
            const words = rawText.split(/\s+/);
            content.replaceChildren(readableText);
            words.forEach(word => {
                if(!word) return;
                const span = document.createElement('span');
                span.className = 'ink-word'; 
                span.textContent = word;
                span.setAttribute('aria-hidden', 'true');
                content.append(span, ' ');
            });
        });

        const btn = document.getElementById('btn-continue-s1');
        if(btn) btn.addEventListener('click', endStar1Travel);
    }

    let s1ResizeHandler = null;

    function showStory() {
        const panel = document.getElementById('content-scene-s1');
        panel.classList.add('active');
        panel.inert = false;
        document.getElementById('story-card-s1').focus({ preventScroll: true });
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) initS1Observer();
        initS1CtaRevealOnBottom();
    }

    function start() {
        isEndingS1 = false;
        const star1 = document.getElementById('star-1');
        star1.classList.remove('trigger-star');
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            showStory();
            return;
        }
        star1.classList.add('centering');
        star1.style.left = '50%';
        star1.style.top = '50%';

        setTimeout(() => {
            star1.classList.add('traveling');
            
            const canvas = document.getElementById('warp-canvas');
            const ctx = canvas.getContext('2d');
            if (!ctx) {
                showStory();
                return;
            }
            let width = window.innerWidth, height = window.innerHeight;
            canvas.width = width; canvas.height = height;
            let cx = width/2, cy = height/2;

            s1ResizeHandler = () => {
                width = window.innerWidth;
                height = window.innerHeight;
                canvas.width = width;
                canvas.height = height;
                cx = width / 2;
                cy = height / 2;
            };
            lifecycle.listen(window, 'resize', s1ResizeHandler);
            
            s1WarpStars = [];
            for(let i=0; i<300; i++) s1WarpStars.push({
                x: (Math.random()-0.5)*width*3, y: (Math.random()-0.5)*height*3,
                z: Math.random()*width, pz: 0, size: Math.random()*1.5+0.5
            });

            canvas.classList.add('active');
            Physics.targetSpeed = 100; Physics.trailLength = 0.2;

            function renderWarp() {
                Physics.speed += (Physics.targetSpeed - Physics.speed) * 0.1;
                ctx.fillStyle = `rgba(4, 10, 28, ${Physics.trailLength})`;
                ctx.fillRect(0, 0, width, height);
                
                s1WarpStars.forEach(s => {
                    s.pz = s.z; s.z -= Physics.speed;
                    if(s.z < 1) { s.x = (Math.random()-0.5)*width*3; s.y = (Math.random()-0.5)*height*3; s.z = width; s.pz = width; }
                    let px = (s.x/s.z)*Physics.fov + cx, py = (s.y/s.z)*Physics.fov + cy;
                    let ppx = (s.x/s.pz)*Physics.fov + cx, ppy = (s.y/s.pz)*Physics.fov + cy;
                    if(px < 0 || px > width || py < 0 || py > height) return;
                    let opacity = (1 - (s.z/width)) * 1.5;
                    ctx.strokeStyle = `rgba(255, 255, 255, ${opacity})`;
                    ctx.lineWidth = Math.max(0.1, (1 - s.z/width) * s.size * 2);
                    ctx.beginPath(); ctx.moveTo(ppx, ppy); ctx.lineTo(px, py); ctx.stroke();
                });
                s1WarpAnimFrame = requestAnimationFrame(renderWarp);
            }
            renderWarp();

            setTimeout(() => { document.getElementById('flash-overlay-s1').style.opacity = '0.5'; }, 1000);
            
            setTimeout(() => {
                Physics.targetSpeed = 0.4; 
                Physics.trailLength = 1;
                canvas.classList.add('blurred-reading');
                
                document.getElementById('deep-space-nebula').classList.add('living');
                document.getElementById('flash-overlay-s1').style.opacity = '0';
            }, 1300);
            
            setTimeout(showStory, 1600);
            
        }, 800); 
    }
    
    function initS1Observer() {
        const card = document.getElementById('story-card-s1');
        s1ScrollObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting && !entry.target.classList.contains('revealed')) {
                    entry.target.classList.add('revealed');
                    const isFinal = entry.target.dataset.final === 'true';
                    const baseStagger = isFinal ? 80 : 45;
                    entry.target.querySelectorAll('.ink-word').forEach((word, index) => {
                        setTimeout(() => word.classList.add('reveal'), index * baseStagger);
                    });
                }
            });
        }, { root: card, threshold: 0.1, rootMargin: '0px 0px -15% 0px' });
        lifecycle.signal.addEventListener('abort', () => s1ScrollObserver?.disconnect(), { once: true });
        document.querySelectorAll('#content-scene-s1 [data-animate="true"]').forEach(el => s1ScrollObserver.observe(el));
    }

    function initS1CtaRevealOnBottom() {
        const card = document.getElementById('story-card-s1');
        const btn = document.getElementById('btn-continue-s1');
        if (!card || !btn) return;

        const revealIfAtBottom = () => {
            const atBottom = card.scrollTop + card.clientHeight >= card.scrollHeight - 30;
            if (atBottom) {
                btn.disabled = false;
                btn.classList.add('reveal');
                card.removeEventListener('scroll', revealIfAtBottom);
                window.removeEventListener('resize', revealIfAtBottom);
                s1CtaScrollHandler = null;
            }
        };

        s1CtaScrollHandler = revealIfAtBottom;
        card.addEventListener('scroll', revealIfAtBottom, { passive: true });
        lifecycle.listen(window, 'resize', revealIfAtBottom);
        revealIfAtBottom();
    }
    
    function endStar1Travel() {
        const panel = document.getElementById('content-scene-s1');
        if (isEndingS1 || panel.inert || document.getElementById('btn-continue-s1').disabled) return;
        isEndingS1 = true;

        panel.inert = true;
        panel.classList.remove('active');
        
        const canvas = document.getElementById('warp-canvas');
        canvas.classList.remove('active', 'blurred-reading');
        document.getElementById('deep-space-nebula').classList.remove('living');
        
        if (s1WarpAnimFrame) {
            cancelAnimationFrame(s1WarpAnimFrame);
            s1WarpAnimFrame = null;
        }
        if (s1ResizeHandler) {
            window.removeEventListener('resize', s1ResizeHandler);
            s1ResizeHandler = null;
        }

        const card = document.getElementById('story-card-s1');
        if (card && s1CtaScrollHandler) {
            card.removeEventListener('scroll', s1CtaScrollHandler);
            window.removeEventListener('resize', s1CtaScrollHandler);
            s1CtaScrollHandler = null;
        }
        
        const star1 = document.getElementById('star-1');
        if (star1) {
            star1.style.display = ''; 
            star1.classList.remove('traveling', 'centering'); 
        }

        s1ScrollObserver?.disconnect();
        onComplete(1000);
    }

    return { init, start };
}
