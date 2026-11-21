export function createKeepsakesScene({ onComplete, lifecycle }) {
    const { setTimeout, clearTimeout } = lifecycle;
    const S2_DATA = [
        { symbol: '🦋', title: 'Butterfly', text: 'Your Beauty', icon: '🧿' },
        { symbol: '💎', title: 'Diamond', text: 'Your Purity', icon: '👑' },
        { symbol: '🌸', title: 'Flowers', text: 'Your Nature', icon: '💗' },
        { symbol: '🌙', title: 'Moon', text: 'Your Charm', icon: '✨' },
        { symbol: '🌋', title: 'Volcano', text: 'Your Anger', icon: '😶‍🌫️' },
        { symbol: '🌊', title: 'Sea', text: 'Your Love', icon: '🫠' }
    ];
    let s2ActiveIndex = 0;
    let s2Elements = [];
    let s2AutoFocusTimer = null;

    function init() {
        const stage = document.getElementById('stage-s2');
        if (!stage) return;

        stage.innerHTML = '';
        s2Elements = []; s2ActiveIndex = 0;

        S2_DATA.forEach((data, index) => {
            const card = document.createElement('div');
            card.className = 'card-container-s2 is-stacked';
            card.setAttribute('tabindex', '0');
            card.inert = true;
            card.setAttribute('role', 'button');
            card.setAttribute('aria-label', `${data.title}: ${data.text}`);
            card.innerHTML = `
                <div class="card-inner-s2">
                    <div class="card-face-s2 card-front-s2">
                        <div class="content-front-s2">
                            <div class="symbol-art-s2">${data.symbol}</div>
                            <div class="symbol-label-s2">${data.title}</div>
                            <div class="card-hint-s2">Tap to focus</div>
                        </div>
                    </div>
                    <div class="card-face-s2 card-back-s2">
                        <div class="content-back-s2">
                            <div class="emotion-text-s2">"${data.text}"</div>
                            <div class="emotion-icon-s2">${data.icon}</div>
                            <div class="card-hint-s2">Tap to keep</div>
                        </div>
                    </div>
                </div>
            `;
            
            card.addEventListener('click', () => handleS2CardTap(card, index));
            card.addEventListener('keydown', (e) => {
                if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    handleS2CardTap(card, index);
                }
            });
            stage.appendChild(card);
            s2Elements.push(card);
        });

        updateS2StackPositions();
    }

    let isEndingS2 = false;

    function start() {
        isEndingS2 = false;
        const sky = document.getElementById('sky-bg');
        sky.classList.add('sky-heartbeat');

        setTimeout(() => {
            sky.classList.remove('sky-heartbeat');
            sky.classList.add('blurred-reading'); 
            
            const panel = document.getElementById('content-scene-s2');
            panel.classList.add('active');
            panel.inert = false;
            
            s2AutoFocusTimer = setTimeout(() => { handleS2CardTap(s2Elements[0], 0); }, 800);
            
        }, 1200);
    }

    function handleS2CardTap(card, index) {
        if (index !== s2ActiveIndex) return; 
        if (s2AutoFocusTimer) {
            clearTimeout(s2AutoFocusTimer);
            s2AutoFocusTimer = null;
        }

        if (card.classList.contains('is-stacked')) {
            card.classList.remove('is-stacked');
            card.classList.add('is-focused');
            card.inert = false;
            card.focus({ preventScroll: true });
            card.querySelector('.card-front-s2 .card-hint-s2').textContent = 'Tap to reveal';
            updateS2StackPositions();
        } 
        else if (card.classList.contains('is-focused')) {
            card.classList.remove('is-focused');
            card.classList.add('is-flipped');
        } 
        else if (card.classList.contains('is-flipped')) {
            card.classList.remove('is-flipped');
            card.classList.add('is-dismissed');
            card.inert = true;
            
            s2ActiveIndex++;
            
            if (s2ActiveIndex < S2_DATA.length) {
                updateS2StackPositions();
                s2AutoFocusTimer = setTimeout(() => {
                    const nextCard = s2Elements[s2ActiveIndex];
                    if (nextCard && nextCard.classList.contains('is-stacked')) {
                        handleS2CardTap(nextCard, s2ActiveIndex);
                    }
                }, 400);
            } else {
                endStar2Keepsakes();
            }
        }
    }

    function updateS2StackPositions() {
        s2Elements.forEach((card, i) => {
            if (card.classList.contains('is-stacked')) {
                const offset = i - s2ActiveIndex;
                if (offset >= 0) {
                    const ty = offset * 12;
                    const tz = offset * -40;
                    const scale = 1 - (offset * 0.04);
                    card.style.transform = `translateY(${ty}px) translateZ(${tz}px) scale(${scale})`;
                    card.style.zIndex = 40 - offset;
                }
            } else if (card.classList.contains('is-focused') || card.classList.contains('is-flipped')) {
                card.style.transform = ''; 
                card.style.zIndex = 50;
            }
        });
    }

    function endStar2Keepsakes() {
        if (isEndingS2) return;
        isEndingS2 = true;
        if (s2AutoFocusTimer) {
            clearTimeout(s2AutoFocusTimer);
            s2AutoFocusTimer = null;
        }

        const panel = document.getElementById('content-scene-s2');
        panel.inert = true;
        panel.classList.remove('active');
        document.getElementById('sky-bg').classList.remove('blurred-reading');
        onComplete(1000);
    }

    return { init, start };
}
