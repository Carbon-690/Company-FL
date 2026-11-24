export function createKeepsakesScene({ onComplete }) {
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
                            <div class="card-hint-s2">Tap to reveal</div>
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
            
            card.addEventListener('keydown', (e) => {
                if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    handleS2CardTap(card, index);
                }
            });
            stage.appendChild(card);
            s2Elements.push(card);
        });

        // The stage still receives taps while the card is moving or flipping.
        stage.addEventListener('click', () => {
            const card = s2Elements[s2ActiveIndex];
            if (card && !card.inert) handleS2CardTap(card, s2ActiveIndex);
        });

        updateS2StackPositions();
    }

    let isEndingS2 = false;

    function start() {
        isEndingS2 = false;
        document.getElementById('sky-bg').classList.add('blurred-reading');
        const panel = document.getElementById('content-scene-s2');
        panel.classList.add('active');
        panel.inert = false;
        focusCard(s2Elements[0]);
    }

    function focusCard(card) {
        card.classList.replace('is-stacked', 'is-focused');
        card.inert = false;
        updateS2StackPositions();
        card.focus({ preventScroll: true });
    }

    function handleS2CardTap(card, index) {
        if (index !== s2ActiveIndex) return;

        if (card.classList.contains('is-focused')) {
            card.classList.replace('is-focused', 'is-flipped');
        } else if (card.classList.contains('is-flipped')) {
            card.classList.replace('is-flipped', 'is-dismissed');
            card.inert = true;
            s2ActiveIndex++;

            const nextCard = s2Elements[s2ActiveIndex];
            if (nextCard) focusCard(nextCard);
            else endStar2Keepsakes();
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

        const panel = document.getElementById('content-scene-s2');
        panel.inert = true;
        panel.classList.remove('active');
        document.getElementById('sky-bg').classList.remove('blurred-reading');
        onComplete();
    }

    return { init, start };
}
