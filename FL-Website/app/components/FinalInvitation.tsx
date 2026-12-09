import { useRef, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowIcon } from './icons';
import { useInvitationReveal } from './useInvitationReveal';
import { useDesktopMotion } from './desktop-motion';
import styles from './FinalInvitation.module.css';

export function FinalInvitation({ children }: { children?: ReactNode }) {
  const boundaryRef = useRef<HTMLDivElement>(null);
  const invitationRef = useRef<HTMLDivElement>(null);
  const desktopMotion = useDesktopMotion();
  useInvitationReveal(invitationRef, desktopMotion);

  return <div ref={boundaryRef} className={styles.boundary} data-invitation-boundary>
    <section id="final-invitation" className={styles.section} aria-labelledby="invitation-heading">
    <div className={styles.intro} data-invitation-intro data-aura-section="invitation"><div ref={invitationRef} className={styles.inner}>
      <p className={styles.eyebrow} data-invitation-reveal>A lovely invitation</p>
      <h2 id="invitation-heading" className={styles.heading}>
        <span className={styles.headingLine} data-invitation-reveal>Someone is on your mind.</span>{' '}
        <em className={styles.headingLine} data-invitation-reveal>Tell them.</em>
      </h2>
      <p className={styles.description} data-invitation-reveal>A little thought can become a moment<br className={styles.desktopBreak} /> they’ll remember.</p>
      <Link className={styles.button} to="/gifts" data-invitation-action data-invitation-reveal>Explore Gifts <ArrowIcon /></Link>
    </div></div>
    </section>
    <section id="custom-invitation" className={styles.customArea} aria-labelledby="custom-invitation-heading" data-custom-invitation data-aura-section="custom-invitation">
      <div className={styles.customInvitation}>
        <div className={styles.customCopy}>
          <p className={styles.customEyebrow}>The custom studio</p>
          <h3 id="custom-invitation-heading">Can’t find your story here?</h3>
          <p className={styles.customLead}>Some gifts deserve to be made from the very beginning. Tell us the feeling, and we’ll shape a gift only they could receive.</p>
          <ul className={styles.customPoints}>
            <li><strong>Your idea, our touch.</strong><span>You bring the thought. We help shape it into something meaningful.</span></li>
            <li><strong>Made together on WhatsApp.</strong><span>A real conversation, from the first idea to the final little detail.</span></li>
            <li><strong>Starting at just ₹199.</strong><span>We agree the full price before you pay.</span></li>
          </ul>
          <Link className={styles.customAction} to="/custom">Explore Custom Gifts <ArrowIcon /></Link>
        </div>
        <figure className={styles.customArt}>
          <img src="/assets/custom/digital-story-960.webp" srcSet="/assets/custom/digital-story-960.webp 960w, /assets/custom/digital-story.webp 1448w" sizes="(max-width: 900px) calc(100vw - 48px), 46vw" width="1448" height="1086" loading="lazy" decoding="async" alt="A personal digital story on a laptop, surrounded by memories, a love note and a red thread." />
        </figure>
      </div>
    </section>
    {children}
  </div>;
}
