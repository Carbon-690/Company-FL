import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Link } from 'react-router';
import { ArrowIcon, HeartIcon } from './icons';
import { CustomRequestDialog } from './CustomRequestDialog';
import styles from './CustomOrder.module.css';
import { useCustomStudioMotion } from './useCustomStudioMotion';
import { useDeferredArtwork } from './useDeferredArtwork';

const inspiration = [
  { title: 'Your story', detail: 'Turn your journey into a personal digital gift.', artView: '0 0 590 724' },
  { title: 'Your words', detail: 'Share what’s in your heart, in your own words.', artView: '595 0 530 724' },
  { title: 'Your memories', detail: 'Bring your photos, places and moments to life.', artView: '1125 0 540 724' },
  { title: 'Your imagination', detail: 'Something a little different? We’d love to create it with you.', artView: '1665 0 507 724' },
];

const steps = [
  { title: 'Start your request', detail: 'Sign in, read the custom order terms and create your ticket.' },
  { title: 'Tell us your idea', detail: 'Share your thought, references and what you’d like to create on WhatsApp.' },
  { title: 'Agree the details', detail: 'We agree the scope, price, timing and revisions. You pay in full on Forever Link.' },
  { title: 'We bring it to life', detail: 'After payment is verified and we start design, we create your gift. Previews stay on WhatsApp.' },
  { title: 'Make sure it feels right', detail: 'Review, request the agreed changes and approve your final design on WhatsApp.' },
  { title: 'Your gift is ready to share', detail: 'Once we release it, find it in your dashboard. Share its link or QR code when you’re ready.' },
];

const faqs = [
  { question: 'How do I start a custom order?', answer: 'Sign in or create an account, read and accept the custom order terms, then create your ticket. Continue on WhatsApp with that ticket to discuss your idea. You don’t need a finished brief to begin.' },
  { question: 'How much does a custom gift cost?', answer: 'Every idea is quoted individually. We discuss what’s possible and agree the scope, full price and included revisions before you pay. Any extra work is discussed and agreed separately.' },
  { question: 'How long will it take?', answer: 'We discuss the timing with you after understanding your idea. Tell us about your occasion during the conversation so we can check what’s possible before you commit.' },
  { question: 'Can I request changes?', answer: 'Yes, within the revision terms agreed for your order. Previews, feedback and your final approval happen on WhatsApp. Anything outside that agreement is discussed separately before more work begins.' },
  { question: 'When do I pay?', answer: 'After we agree the scope, price and revision terms, you pay the full amount through Forever Link. Design starts only after payment is verified and the designer explicitly starts the work. Starting a conversation doesn’t mean you’ve placed a paid order.' },
  { question: 'Can I cancel my custom order?', answer: 'A valid cancellation requested after payment but before design has started preserves your entitlement to a 100% refund. After design starts, cancellation is considered case by case; after final approval or release, a change of mind is normally non-refundable. Refunds are reviewed and initiated by Forever Link; a request is not a completed refund. We correct our own mistakes at no extra charge. If we cannot provide the agreed work and you don’t accept an alternative, a full refund applies.' },
];

function ConversationIcon() {
  return <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M23 17a10 10 0 1 0-17 6L4 28l6-2a10 10 0 0 0 13-9Z"/><path d="M25 10a9 9 0 0 1 2 15l1 4-5-2a9 9 0 0 1-7-1M9 13h8M9 17h5"/></svg>;
}

function PriceTagIcon() {
  return <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 4h11l14 14-11 11L4 15V4Z"/><circle cx="10" cy="10" r="2"/></svg>;
}

export function CustomOrder() {
  const page = useRef<HTMLDivElement>(null);
  useCustomStudioMotion(page);
  useDeferredArtwork(page, '[data-studio-hero] img');
  const [request, setRequest] = useState<{ trigger: HTMLButtonElement | null } | null>(null);
  const [interactive, setInteractive] = useState(false);
  useEffect(() => {
    setInteractive(true);
    const restoreRequest = () => { if (window.location.hash === '#request') setRequest(current => current ?? { trigger: null }); };
    restoreRequest();
    window.addEventListener('hashchange', restoreRequest);
    return () => window.removeEventListener('hashchange', restoreRequest);
  }, []);
  function openRequest(event: MouseEvent<HTMLButtonElement>) {
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}#request`);
    setRequest({ trigger: event.currentTarget });
  }
  function closeRequest() {
    if (window.location.hash === '#request') window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`);
    setRequest(null);
  }

  return <div ref={page} className={styles.page} data-custom-studio>
    <div className={styles.atmosphere} aria-hidden="true"><span /><span /></div>
    <section className={styles.hero} data-studio-hero aria-labelledby="custom-title" data-aura-section="hero">
      <div className={styles.heroInner}>
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow} data-studio-reveal="eyebrow"><span aria-hidden="true" />The custom studio</p>
          <h1 id="custom-title"><span className={styles.headlineLine} data-studio-reveal="title">Some feelings deserve</span><em className={styles.headlineLine} data-studio-reveal="subtitle">their own little world.</em></h1>
          <p className={styles.heroDescription} data-studio-reveal="description">A digital gift imagined by you, made with Forever Link.<br className={styles.desktopBreak} /> Tell us your idea. We’ll help turn it into something only they could receive.</p>
          <div className={styles.actions} data-studio-reveal="actions">
            <button className={styles.primary} onClick={openRequest} type="button" aria-haspopup="dialog" disabled={!interactive}>Start a custom order <ArrowIcon /></button>
            <a className={styles.textLink} href="#custom-process">See how it works</a>
          </div>
        </div>
        <div className={styles.heroArt}>
          <div data-studio-reveal="art"><img src="/assets/custom/digital-story.webp" srcSet="/assets/custom/digital-story-960.webp 960w, /assets/custom/digital-story.webp 1448w" sizes="(max-width: 900px) min(calc(100vw - 4px), 610px), min(59vw, 850px)" width="1448" height="1086" fetchPriority="high" alt="A personal digital story on a laptop, surrounded by memories, a love note and a red thread." /></div>
        </div>
      </div>
    </section>

    <div className={styles.principles}>
      <div data-studio-reveal="principle"><ConversationIcon /><p><strong>Your idea,<br />our personal touch.</strong><span>You bring the thought. We help shape it into something meaningful.</span></p></div>
      <div data-studio-reveal="principle"><HeartIcon /><p><strong>Create together<br />on WhatsApp.</strong><span>A real conversation, from the first idea to the final little detail.</span></p></div>
      <div data-studio-reveal="principle"><PriceTagIcon /><p><strong>Starting at<br />just ₹199</strong><span>Share your idea. We agree the full price before you pay.</span></p></div>
    </div>

    <section className={styles.inspiration} aria-labelledby="inspiration-title" data-aura-section="discovery">
      <h2 id="inspiration-title" data-studio-reveal>A little inspiration.<br /><em>A lot of you.</em></h2>
      <div className={styles.ideas}>
        {inspiration.map(idea => <figure key={idea.title} data-studio-reveal="idea">
          <div className={styles.ideaArt} aria-hidden="true">
            <svg viewBox={idea.artView} preserveAspectRatio="xMidYMid slice" focusable="false"><image data-artwork-src="/assets/custom/inspiration.webp" width="2172" height="724" /></svg>
            <noscript><svg viewBox={idea.artView} preserveAspectRatio="xMidYMid slice" focusable="false"><image href="/assets/custom/inspiration.webp" width="2172" height="724" /></svg></noscript>
          </div>
          <figcaption><h3>{idea.title}</h3><p>{idea.detail}</p></figcaption>
        </figure>)}
      </div>
    </section>

    <section className={styles.process} id="custom-process" aria-labelledby="process-title" data-aura-section="personalization">
      <div className={styles.processInner}>
        <div className={styles.processIntro} data-studio-reveal="process-intro">
          <h2 id="process-title">From a little idea<br /><em>to their favourite feeling.</em></h2>
          <svg className={styles.threadHeart} viewBox="0 0 180 100" fill="none" aria-hidden="true"><path pathLength="1" d="M-10 76c42-42 79 42 118-2 29-32 21-63 4-56-15 6-14 27-14 27S86 21 72 30c-23 17 12 47 36 44 21-3 32-14 81-8" stroke="currentColor" strokeWidth="1.2" /></svg>
          <p>A simple, personal process.<br /> Your thought. Our care. Something only theirs.</p>
        </div>
        <ol className={styles.steps}>
          {steps.map((step, index) => <li key={step.title} data-studio-step><span className={styles.stepNumber} aria-hidden="true">0{index + 1}</span><div data-studio-reveal="step"><h3>{step.title}</h3><p>{step.detail}</p></div></li>)}
        </ol>
      </div>
    </section>

    <section className={styles.faq} aria-labelledby="custom-faq-title" data-aura-section="faq">
      <div className={styles.faqIntro} data-studio-reveal><h2 id="custom-faq-title">A few things<br /><em>you might be wondering.</em></h2><p>A little clarity before<br />we create something together.</p></div>
      <div className={styles.questions} data-studio-reveal>
        {faqs.map(faq => <details key={faq.question} name="custom-faq"><summary>{faq.question}<span className={styles.plus} aria-hidden="true" /></summary><p>{faq.answer}</p></details>)}
      </div>
    </section>

    <section className={styles.invitation} data-studio-reveal="invitation" aria-labelledby="custom-invitation-title" data-aura-section="custom-invitation">
      <svg className={styles.invitationThread} viewBox="0 0 1440 190" preserveAspectRatio="none" fill="none" aria-hidden="true"><path pathLength="1" d="M-10 80c100-85 155 130 270 35S405 50 485 99m470-3c75 61 119-89 142-64 20 22-16 65-16 65s-28-48-46-35c-30 26 53 88 104 60s117-72 179-46 90 14 132-14" stroke="currentColor" strokeWidth="1.2" /></svg>
      <div><h2 id="custom-invitation-title">Have a feeling in mind?<br /><em>Let’s make something of it.</em></h2><div className={styles.actions} data-studio-reveal="actions"><button type="button" className={styles.primary} onClick={openRequest} aria-haspopup="dialog" disabled={!interactive}>Start a custom order <ArrowIcon /></button><Link to="/gifts" className={styles.textLink}>Browse our storefront</Link></div></div>
    </section>
    {request ? <CustomRequestDialog trigger={request.trigger} onClose={closeRequest} /> : null}
  </div>;
}
