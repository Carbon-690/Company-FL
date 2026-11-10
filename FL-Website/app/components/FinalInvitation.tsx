import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowIcon } from './icons';
import { useInvitationStack } from './useInvitationStack';
import styles from './FinalInvitation.module.css';

export function FinalInvitation({ children }: { children?: ReactNode }) {
  const boundaryRef = useRef<HTMLDivElement>(null);
  const invitationRef = useRef<HTMLDivElement>(null);
  useInvitationStack(boundaryRef);

  useEffect(() => {
    const invitation = invitationRef.current;
    if (!invitation || !('IntersectionObserver' in window)) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (preference.matches) return;

    const reveals = Array.from(invitation.querySelectorAll<HTMLElement>('[data-invitation-reveal]'));
    // Prepare every line before it enters view, then play the sequence from
    // one stable container instead of triggering each moving line separately.
    const animations = reveals.map((target, index) => {
      const isAction = target instanceof HTMLAnchorElement;
      const animation = target.animate(
        [
          { opacity: 0, filter: `blur(${isAction ? 2 : 6}px)`, transform: `translateY(${isAction ? 4 : 8}px)` },
          { opacity: 1, filter: 'blur(0)', transform: 'translateY(0)' },
        ],
        { duration: index === 2 ? 2000 : 1600, delay: index * 180, easing: 'cubic-bezier(.25, .6, .3, 1)', fill: 'backwards' },
      );
      animation.pause();
      return animation;
    });
    let started = false;
    const observer = new IntersectionObserver(entries => {
      if (started || !entries.some(entry => entry.isIntersecting)) return;
      started = true;
      observer.disconnect();
      animations.forEach(animation => animation.play());
    }, { rootMargin: '0px 0px -24px 0px' });

    const stopMotion = () => {
      if (!preference.matches) return;
      started = true;
      observer.disconnect();
      animations.forEach(animation => animation.cancel());
    };
    const revealFocused = () => {
      started = true;
      observer.disconnect();
      animations.forEach(animation => animation.cancel());
    };
    preference.addEventListener('change', stopMotion);
    invitation.addEventListener('focusin', revealFocused);
    observer.observe(invitation);
    return () => {
      observer.disconnect();
      preference.removeEventListener('change', stopMotion);
      invitation.removeEventListener('focusin', revealFocused);
      animations.forEach(animation => animation.cancel());
    };
  }, []);

  return <div ref={boundaryRef} className={styles.boundary} data-invitation-boundary>
    <div className={styles.stack} data-invitation-stack>
    <section id="final-invitation" className={styles.section} aria-labelledby="invitation-heading">
    <div className={styles.intro} data-invitation-intro data-aura-section="invitation"><div ref={invitationRef} className={styles.inner}>
      <p className={styles.eyebrow} data-invitation-reveal>/ A LOVELY INVITATION</p>
      <h2 id="invitation-heading" className={styles.heading}>
        <span className={styles.headingLine} data-invitation-reveal>Someone is on your mind.</span>{' '}
        <em className={styles.headingLine} data-invitation-reveal>Tell them.</em>
      </h2>
      <p className={styles.description} data-invitation-reveal>A little thought can become a moment<br className={styles.desktopBreak} /> they’ll remember.</p>
      <Link className={styles.button} to="/#store" data-invitation-action data-invitation-reveal>Explore Gifts <ArrowIcon /></Link>
    </div></div>
    </section>
    <section id="custom-invitation" className={styles.customArea} aria-labelledby="custom-invitation-heading" data-custom-invitation data-aura-section="custom-invitation"><div className={styles.customInvitation}><div data-custom-copy><h3 id="custom-invitation-heading">Can’t find your story here?</h3><p>Some gifts deserve to be made from the very beginning.</p></div><Link to="/custom">Explore Custom Gifts <ArrowIcon /></Link></div></section>
    </div>
    <div className={styles.pattern} aria-hidden="true" />
    {children}
  </div>;
}
