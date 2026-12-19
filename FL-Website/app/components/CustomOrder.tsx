import { useEffect, useState, type MouseEvent } from 'react';
import { Link } from 'react-router';
import { CustomRequestDialog } from './CustomRequestDialog';
import { Sketch } from './CustomSketchbook';
import { CustomChat } from './custom-chat/CustomChat';
import { InkArrow } from './StorefrontArtwork';
import styles from './CustomOrder.module.css';

const steps = [
  { title: 'Tell us about them', detail: 'Sign in and accept the terms to get a free request ticket. Send it on WhatsApp with a memory, a photo or just a few words about them.' },
  { title: 'Agree the details', detail: 'Your designer confirms the scope, price, timing and revisions with you. You pay in full on Forever Link. Design starts after we verify payment.' },
  { title: 'Review and share your gift', detail: 'See your gift on WhatsApp, request any agreed changes and give your approval. After release, share the link or QR code from your dashboard.' },
];

const faqs = [
  { question: 'How do I start a custom order?', answer: 'Sign in or create an account, read and accept the custom order terms, then create your ticket. Continue on WhatsApp with that ticket to discuss your idea. You don’t need a finished brief to begin.' },
  { question: 'How much does a custom gift cost?', answer: 'Every idea is quoted individually. Gifts start at ₹199. Your designer will tell you the full price and how many revisions it includes before you pay. We’ll agree on the price of any extra work with you first.' },
  { question: 'How long will it take?', answer: 'Tell your designer when you need your gift. They’ll check whether your idea is possible in that time and agree a date with you before you pay.' },
  { question: 'Can I request changes?', answer: 'Yes, within the revision terms agreed for your order. Previews, feedback and your final approval happen on WhatsApp. Anything outside that agreement is discussed separately before more work begins.' },
  { question: 'When do I pay?', answer: 'The first conversation is free. Once we agree on the design, price and revisions, you pay in full through Forever Link. We verify payment before the designer starts work.' },
  { question: 'Can I cancel my custom order?', answer: 'If you submit a valid cancellation request after payment and before design starts, you’re entitled to a 100% refund. After work starts, we review each request individually. Once you approve the gift or we release it, a change of mind is normally non-refundable. Forever Link reviews and initiates refunds separately from the cancellation request. We correct our own mistakes at no extra charge. If we cannot provide the agreed work and you don’t accept an alternative, a full refund applies.' },
];

function StartButton({ onClick, disabled }: { onClick: (event: MouseEvent<HTMLButtonElement>) => void; disabled: boolean }) {
  return <button className={styles.primary} type="button" onClick={onClick} disabled={disabled} aria-haspopup="dialog" aria-describedby="request-price">
    <svg viewBox="0 0 240 58" preserveAspectRatio="none" aria-hidden="true" className={styles.wash}>
      <path fill="#e9a88f" d="M6 8 237 3l2 51q-95 4-232 3Z" />
      <path stroke="#77203f" strokeWidth="1.5" strokeLinejoin="round" d="M3 4Q109 1 235 3l-1 50q-92-1-233 1Z" />
      <path fill="none" stroke="#a74964" strokeWidth="1.5" d="M6 4l48-3m179 25v26" />
    </svg>
    Start a custom order <InkArrow />
  </button>;
}

export function CustomOrder() {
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

  return <div className={styles.page} data-custom-studio>
    <div className={styles.hero}>
      <section className={styles.intro} aria-labelledby="custom-title">
        <h1 id="custom-title">Custom gift <em>studio<svg viewBox="0 0 44 40" aria-hidden="true">
          <path d="M5 20Q6 10 10 3m6 22 16-15M23 34l17-4" />
        </svg></em></h1>
        <p>Tell us who it’s for. We’ll design a digital gift with you on WhatsApp.</p>
        <div className={styles.actions}>
          <StartButton onClick={openRequest} disabled={!interactive} />
          <div className={styles.price} id="request-price"><strong>Free to request</strong> Gifts from ₹199</div>
        </div>
      </section>
      <CustomChat requestOpen={Boolean(request)} />
    </div>
    <div className={styles.more}>
      <a href="#custom-process">See how it works <svg viewBox="0 0 26 28" aria-hidden="true"><path d="M6 3Q5 19 20 22M11 25l10-3-3-10" /></svg></a>
    </div>

    <section className={styles.process} id="custom-process" aria-labelledby="process-title">
      <div className={styles.portrait}>
        <h2 id="process-title">Working with a <em>designer</em></h2>
        <Sketch art="designer" alt="A Forever Link designer sketching a gift on a tablet." className={styles.designer} />
      </div>
      <ol className={styles.steps}>
        {steps.map((step, i) => <li key={step.title}>
          <span aria-hidden="true">{i + 1}</span><div><h3>{step.title}</h3><p>{step.detail}</p></div>
        </li>)}
      </ol>
    </section>
    <section className={styles.faq} aria-labelledby="custom-faq-title">
      <div className={styles.invite}>
        <h2 id="custom-faq-title">Before you <em>start</em></h2>
        <p>Tell us who it’s for and one thing you love about them. We can figure out the rest together.</p>
        <StartButton onClick={openRequest} disabled={!interactive} />
        <Link to="/gifts" className={styles.storeLink}>Browse ready-made gifts <InkArrow /></Link>
      </div>
      <div className={styles.questions}>
        {faqs.map(faq => <details key={faq.question} name="custom-faq">
          <summary>{faq.question}<span aria-hidden="true" /></summary><p>{faq.answer}</p>
        </details>)}
      </div>
    </section>
    {request && <CustomRequestDialog trigger={request.trigger} onClose={closeRequest} />}
  </div>;
}
