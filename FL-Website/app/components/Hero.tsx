import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { ArrowIcon, DownIcon, GiftIcon, HeartIcon, PencilIcon, PhotoIcon, PlayIcon } from './icons';
import styles from './Hero.module.css';

const features = [
  { icon: PencilIcon, heading: 'YOUR WORDS.', detail: 'Write what matters.' },
  { icon: PhotoIcon, heading: 'YOUR MEMORIES.', detail: 'Add photos and moments.' },
  { icon: GiftIcon, heading: 'MADE TO SHARE.', detail: 'A gift as unique as them.' },
  { icon: HeartIcon, heading: 'A LITTLE CLOSER.', detail: 'From anywhere.' },
];

export function Hero({ cinematic = false }: { cinematic?: boolean }) {
  const featuresRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const list = featuresRef.current;
    if (!list || !('IntersectionObserver' in window)) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (preference.matches) return;
    const animations: Animation[] = [];
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        const index = Array.from(list.children).indexOf(entry.target);
        animations.push(entry.target.animate(
          [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'translateY(0)' }],
          { duration: 450, delay: index * 70, easing: 'ease-out', fill: 'backwards' },
        ));
      }
    }, { threshold: 0.1 });
    const stopMotion = () => {
      if (!preference.matches) return;
      observer.disconnect();
      animations.forEach(animation => animation.cancel());
    };
    preference.addEventListener('change', stopMotion);
    Array.from(list.children).forEach(item => observer.observe(item));
    return () => {
      observer.disconnect();
      preference.removeEventListener('change', stopMotion);
      animations.forEach(animation => animation.cancel());
    };
  }, []);

  return <section className={`${styles.hero} ${cinematic ? styles.cinematic : ''}`} aria-labelledby="hero-title" data-aura-section="hero">
    <div className={styles.artWrap} data-hero-art aria-hidden="true">
      <picture>
        <source media="(max-width: 600px)" srcSet="/images/hero-mobile-reference-v3-768.webp 768w, /images/hero-mobile-reference-v3.webp 941w" sizes="100vw" width="941" height="1672" />
        <source media="(max-width: 900px)" srcSet="/images/hero-tablet-v1.webp" width="1122" height="1402" />
        <img className={styles.art} src="/images/hero-atmosphere-v2.webp" width="1689" height="931" alt="" fetchPriority="high" />
      </picture>
    </div>
    <div className={styles.content} data-hero-copy>
      <h1 className={styles.title} id="hero-title"><span>Make a</span>{' '}<span>moment last</span>{' '}<em>forever.</em></h1>
      <p className={styles.description}>Turn your words, memories and moments into{' '}<span className={styles.descriptionTail}>a personalized digital gift they’ll always cherish.</span></p>
      <div className={styles.buttons}>
        <Link className={styles.primary} to="/gifts">CREATE A GIFT <ArrowIcon /></Link>
        <Link className={styles.secondary} to="/how-it-works"><span className={styles.playCircle}><PlayIcon /></span><span className={styles.secondaryLabel}>SEE HOW IT WORKS</span></Link>
      </div>
    </div>
    <ul ref={featuresRef} className={styles.features} data-hero-features aria-label="The Forever Link experience">
      {features.map(({ icon: Icon, heading, detail }) => <li className={styles.feature} key={heading}><span className={styles.featureIcon} aria-hidden="true"><Icon /></span><div><strong>{heading}</strong><span className={styles.featureDetail}>{detail}</span></div></li>)}
    </ul>
    <a className={styles.scroll} href="#discover" aria-label="Scroll to discover Forever Link"><span className={styles.scrollLabel}>Scroll to discover</span><DownIcon className={styles.wideScrollIcon} /><DownIcon className={styles.mobileScrollIcon} compact /></a>
  </section>;
}
