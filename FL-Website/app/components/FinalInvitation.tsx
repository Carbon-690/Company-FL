import { useRef, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Sketch } from './CustomSketchbook';
import { InkArrow } from './StorefrontArtwork';
import { useDesktopMotion } from './desktop-motion';
import { useInvitationReveal } from './useInvitationReveal';
import { useInvitationStack } from './useInvitationStack';
import styles from './FinalInvitation.module.css';

function ButtonWash() {
  return <svg className={styles.wash} aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 200 60">
    <path fill="#e9a88f" d="m6 7 192-3 1 52q-92 3-192 3Z" />
    <path stroke="#77203f" strokeWidth="1.5" strokeLinejoin="round" d="M3 3q109-2 193 0l-1 52q-83-2-194 1Z" />
    <path fill="none" stroke="#a74964" strokeWidth="1.5" d="M6 3l38-2m149 27v26" />
  </svg>;
}

export function FinalInvitation({ children }: { children?: ReactNode }) {
  const boundaryRef = useRef<HTMLDivElement>(null);
  const desktopMotion = useDesktopMotion();
  useInvitationStack(boundaryRef, desktopMotion);
  useInvitationReveal(boundaryRef, desktopMotion);

  return <div ref={boundaryRef} className={styles.boundary} data-invitation-boundary data-paper-page>
    <div className={styles.fold}>
      <div className={styles.track}>
        <div className={styles.stack} data-invitation-stack>
          <section id="final-invitation" className={styles.intro} aria-labelledby="invitation-heading" data-invitation-intro data-aura-section="invitation">
            <div className={styles.message}>
              <p className={styles.eyebrow} data-invitation-reveal>A lovely invitation</p>
              <h2 id="invitation-heading" className={styles.heading}>
                <span data-invitation-reveal><span>Someone is</span>{' '}<span>on your mind.</span></span>{' '}
                <em data-invitation-reveal>Tell them.
                  <svg viewBox="0 0 270 24" aria-hidden="true">
                    <path fill="#d88999" d="M2 17Q97 1 194 7l-9 1q52 0 83 6Q137 7 12 21l75-10Z" />
                    <path fill="none" stroke="#bf636e" strokeWidth="1.5" d="M35 22Q133 5 258 16M13 16l38-5" />
                  </svg>
                </em>
              </h2>
              <p className={styles.description} data-invitation-reveal>A little thought can become a moment they’ll remember.</p>
              <Link className={styles.button} to="/gifts" data-invitation-action data-invitation-reveal><ButtonWash />Explore Gifts <InkArrow /></Link>
            </div>
          </section>
          <section id="custom-invitation" className={styles.customArea} aria-labelledby="custom-invitation-heading" data-custom-invitation data-aura-section="custom-invitation">
            <div className={styles.customInvitation}>
              <Sketch art="stationery" className={styles.tools} lazy />
              <div data-custom-copy>
                <h3 id="custom-invitation-heading">Can’t find <em>your story</em> here?</h3>
                <p>Some gifts deserve to be made from the very beginning.</p>
              </div>
              <Link className={styles.button} to="/custom"><ButtonWash />Explore Custom Gifts <InkArrow /></Link>
            </div>
          </section>
        </div>
      </div>
    </div>
    {children}
  </div>;
}
