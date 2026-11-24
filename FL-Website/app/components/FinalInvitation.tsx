import { useRef, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowIcon } from './icons';
import { useInvitationReveal } from './useInvitationReveal';
import { useInvitationStack } from './useInvitationStack';
import { useDesktopMotion } from './desktop-motion';
import styles from './FinalInvitation.module.css';

export function FinalInvitation({ children }: { children?: ReactNode }) {
  const boundaryRef = useRef<HTMLDivElement>(null);
  const invitationRef = useRef<HTMLDivElement>(null);
  const desktopMotion = useDesktopMotion();
  useInvitationStack(boundaryRef, desktopMotion);
  useInvitationReveal(invitationRef, desktopMotion);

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
      <Link className={styles.button} to="/gifts" data-invitation-action data-invitation-reveal>Explore Gifts <ArrowIcon /></Link>
    </div></div>
    </section>
    <section id="custom-invitation" className={styles.customArea} aria-labelledby="custom-invitation-heading" data-custom-invitation data-aura-section="custom-invitation"><div className={styles.customInvitation}><div data-custom-copy><h3 id="custom-invitation-heading">Can’t find your story here?</h3><p>Some gifts deserve to be made from the very beginning.</p></div><Link to="/custom">Explore Custom Gifts <ArrowIcon /></Link></div></section>
    </div>
    <div className={styles.pattern} aria-hidden="true" />
    {children}
  </div>;
}
