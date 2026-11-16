// Extracted from the original homepage's first-visit logo sequence.
const loader = document.getElementById('loading-screen');
const preloaderLogo = document.getElementById('logo-stage');
const logoPlaceholder = document.getElementById('logo-placeholder');
const horizonLine = document.getElementById('horizon-line');

// Wait for the bundled font so the measured destination matches the rendered logo.
document.fonts.ready.then(() => {
  setTimeout(() => {
    const targetRect = logoPlaceholder.getBoundingClientRect();
    const startRect = preloaderLogo.getBoundingClientRect();
    const deltaX = targetRect.left - startRect.left;
    const deltaY = targetRect.top - startRect.top;
    const scale = targetRect.width / startRect.width;

    preloaderLogo.style.transformOrigin = 'top left';
    preloaderLogo.style.transition = 'transform 1.2s cubic-bezier(0.77, 0, 0.175, 1)';
    preloaderLogo.style.transform = `translate(${deltaX}px, ${deltaY}px) scale(${scale})`;
    loader.classList.add('bg-fade');
    loader.style.pointerEvents = 'none';

    setTimeout(() => {
      preloaderLogo.classList.remove('anim-1');
      logoPlaceholder.parentNode.replaceChild(preloaderLogo, logoPlaceholder);
      preloaderLogo.style.transform = '';
      preloaderLogo.style.transition = '';
      preloaderLogo.style.transformOrigin = '';
      preloaderLogo.classList.add('header-mode');
      loader.remove();
      horizonLine.classList.add('draw');
    }, 1200);
  }, 1600);
});

document.getElementById('replay').addEventListener('click', () => location.reload());
