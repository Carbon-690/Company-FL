import { useEffect, type RefObject } from 'react';
import { desktopMotionQuery } from './desktop-motion';

const clamp = (value: number) => Math.max(0, Math.min(1, value));

/** Presentation only: the numbered thread reflects reading position, never order status. */
export function useCustomStudioMotion(root: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const page = root.current;
    if (!page) return;
    const desktopMotion = window.matchMedia(desktopMotionQuery);
    let dispose = () => {};

    function setup() {
      const cleanup = dispose;
      dispose = () => {};
      cleanup();
      if (!page) return;
      if (!desktopMotion.matches) {
        page.dataset.studioMotion = 'static';
        return;
      }

      const reveals = [...page.querySelectorAll<HTMLElement>('[data-studio-reveal]')];
      const steps = [...page.querySelectorAll<HTMLElement>('[data-studio-step]')];
      const hero = page.querySelector<HTMLElement>('[data-studio-hero]')!;
      const questions = [...page.querySelectorAll<HTMLDetailsElement>('details')];
      const animations = new Map<HTMLDetailsElement, Animation>();
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.revealed = 'true';
          observer.unobserve(entry.target);
        }
      }, { threshold: 0.08, rootMargin: '0px 0px -20px 0px' });
      page.dataset.studioMotion = 'ready';
      reveals.forEach(element => observer.observe(element));

      let frame = 0;
      const update = () => {
        frame = 0;
        if (document.hidden) return;
        const viewport = window.innerHeight;
        const heroBounds = hero.getBoundingClientRect();
        const pageBounds = page.getBoundingClientRect();
        const readingLine = viewport * 0.58;
        // Read geometry before writing styles; scroll never sets React state.
        const bounds = steps.map(step => step.getBoundingClientRect());
        const pageProgress = clamp(-pageBounds.top / Math.max(1, pageBounds.height - viewport));
        const heroProgress = clamp(-heroBounds.top / Math.max(1, heroBounds.height));
        page.style.setProperty('--studio-light-x', `${pageProgress * 52}px`);
        page.style.setProperty('--studio-light-y', `${pageProgress * -65}px`);
        page.style.setProperty('--studio-art-y', `${heroProgress * -18}px`);
        let active = -1;
        bounds.forEach((box, index) => {
          if (box.top + 14.5 <= readingLine) active = index;
        });
        steps.forEach((step, index) => {
          const start = bounds[index].top + 29;
          const end = bounds[index + 1]?.top ?? start;
          step.style.setProperty('--studio-step-fill', `${clamp((readingLine - start) / Math.max(1, end - start)) * 100}%`);
          step.dataset.read = String(index <= active);
          step.dataset.active = String(index === active);
        });
      };
      const schedule = () => {
        if (!frame && !document.hidden) frame = requestAnimationFrame(update);
      };

      function expand(question: HTMLDetailsElement, open: boolean) {
        const start = question.getBoundingClientRect().height;
        animations.get(question)?.cancel();
        question.dataset.expanded = String(open);
        question.querySelector('summary')!.setAttribute('aria-expanded', String(open));
        question.open = true;
        const end = open ? question.offsetHeight : question.querySelector('summary')!.offsetHeight + 1;
        question.style.overflow = 'hidden';
        const animation = question.animate({ height: [`${start}px`, `${end}px`] }, {
          duration: 260, easing: 'cubic-bezier(.22, 1, .36, 1)',
        });
        animations.set(question, animation);
        animation.onfinish = () => {
          question.open = open;
          question.style.removeProperty('overflow');
          animations.delete(question);
        };
      }

      function onQuestionClick(event: MouseEvent) {
        const summary = (event.target as Element).closest('summary');
        if (!summary) return;
        const question = summary.parentElement as HTMLDetailsElement;
        if (!questions.includes(question)) return;
        event.preventDefault();
        const opening = question.dataset.expanded !== 'true';
        if (opening) questions.forEach(other => {
          if (other !== question && other.dataset.expanded === 'true') expand(other, false);
        });
        expand(question, opening);
      }

      questions.forEach(question => {
        // JS coordinates both closing and opening; native grouping remains the no-JS fallback.
        question.removeAttribute('name');
        question.dataset.expanded = String(question.open);
      });
      page.addEventListener('click', onQuestionClick);
      window.addEventListener('scroll', schedule, { passive: true });
      window.addEventListener('resize', schedule);
      document.addEventListener('visibilitychange', schedule);
      update();

      dispose = () => {
        observer.disconnect();
        cancelAnimationFrame(frame);
        page.removeEventListener('click', onQuestionClick);
        window.removeEventListener('scroll', schedule);
        window.removeEventListener('resize', schedule);
        document.removeEventListener('visibilitychange', schedule);
        questions.forEach(question => {
          animations.get(question)?.cancel();
          question.open = question.dataset.expanded === 'true';
          question.style.removeProperty('overflow');
          question.querySelector('summary')!.removeAttribute('aria-expanded');
          question.setAttribute('name', 'custom-faq');
          delete question.dataset.expanded;
        });
        steps.forEach(step => {
          delete step.dataset.read;
          delete step.dataset.active;
          step.style.removeProperty('--studio-step-fill');
        });
        page.style.removeProperty('--studio-art-y');
        page.style.removeProperty('--studio-light-x');
        page.style.removeProperty('--studio-light-y');
        delete page.dataset.studioMotion;
      };
    }

    setup();
    desktopMotion.addEventListener('change', setup);
    return () => { dispose(); desktopMotion.removeEventListener('change', setup); };
  }, [root]);
}
