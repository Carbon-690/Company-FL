import { useRef } from 'react';
import { Link } from 'react-router';
import { breadcrumbs, seoMeta } from '../lib/seo';
import { useDesktopMotion } from '../components/desktop-motion';
import { ArrowIcon } from '../components/icons';
import { Storefront } from '../components/Storefront';
import { useInvitationReveal } from '../components/useInvitationReveal';
import styles from './gifts.module.css';

export const meta = () => seoMeta({
  title: 'Personalized Digital Gift Store | Forever Link',
  description: 'Find a digital gift that feels like them. Explore personal, interactive gifts made from your words, memories and favourite songs.',
  path: '/gifts',
  structuredData: [breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Digital Gifts', path: '/gifts' }])],
});
export default function Gifts() {
  const invitationRef = useRef<HTMLElement>(null);
  const desktopMotion = useDesktopMotion();
  useInvitationReveal(invitationRef, desktopMotion);

  return <>
    <Storefront entrance />
    <section ref={invitationRef} className={styles.customOrder} aria-labelledby="store-custom-order-heading">
      <h2 id="store-custom-order-heading" data-invitation-reveal>Reached the end but <em>still searching?</em></h2>
      <p data-invitation-reveal>Let our studio build exactly what you’re imagining. <strong>Starting at ₹199.</strong></p>
      <Link className={styles.customOrderLink} to="/custom" data-invitation-reveal>Request custom order <ArrowIcon /></Link>
    </section>
  </>;
}
