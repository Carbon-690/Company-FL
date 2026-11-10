import { useId, useState } from 'react';
import { getWhatsAppSupportUrl } from '../config/support';
import { faqs } from '../data/faqs';
import styles from './FaqHelp.module.css';

export function FaqHelp() {
  const id = useId();
  const [expandedId, setExpandedId] = useState<string | null>(faqs[0].id);
  const supportUrl = getWhatsAppSupportUrl(import.meta.env.VITE_WHATSAPP_BUSINESS_NUMBER);
  const supportLabel = <>
    <span className={styles.ctaLabel}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20.2 11.5a8.2 8.2 0 0 1-8.4 8.2 8.3 8.3 0 0 1-3.4-.8L4 20l1.3-4.2a8.1 8.1 0 0 1-1.1-4.2 8 8 0 0 1 8-8.1 8 8 0 0 1 8 8Z" />
        <path d="M9.2 8.4c-.3-.5-.6-.4-.9-.2-.4.3-.7 1-.5 1.6.5 1.7 2.6 3.8 4.5 4.5.6.2 1.2 0 1.5-.3l.7-1.1-1.8-.9-.8.9c-.9-.4-1.7-1.1-2.2-2l.8-.8-1.3-1.7Z" />
      </svg>
      Chat on WhatsApp
    </span>
    <svg className={styles.ctaArrow} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 17 17 7M8 7h9v9" />
    </svg>
  </>;

  return <section id="faq-help" className={styles.section} aria-labelledby={`${id}-heading`} data-aura-section="faq">
    <div className={styles.inner}>
      <div className={styles.introduction}>
        <p className={styles.eyebrow}>FAQs / Help</p>
        <h2 id={`${id}-heading`} className={styles.heading}>A little <em>clarity,</em><br />before you begin.</h2>
        <p className={styles.intro}>Gifting should feel thoughtful, not complicated. Here are a few things you might like to know.</p>
      </div>
      <div className={styles.list}>
        {faqs.map(item => {
          const expanded = expandedId === item.id;
          const questionId = `${id}-${item.id}-question`;
          const answerId = `${id}-${item.id}-answer`;
          return <div key={item.id} className={styles.item}>
            <h3 className={styles.questionHeading}>
              <button
                id={questionId}
                className={styles.questionButton}
                type="button"
                aria-expanded={expanded}
                aria-controls={answerId}
                onClick={() => setExpandedId(current => current === item.id ? null : item.id)}
              >
                <span className={styles.question}>{item.question}</span>
                <span className={styles.toggle} aria-hidden="true" />
              </button>
            </h3>
            <div id={answerId} role="region" aria-labelledby={questionId} hidden={!expanded}>
              <p className={styles.answer}>{item.answer}</p>
            </div>
          </div>;
        })}
      </div>
      <div className={styles.support} data-faq-support>
        <p><strong>We're here if you need us.</strong>For questions about delivery or an existing order, help is available through WhatsApp.</p>
        {supportUrl
          ? <a className={styles.supportCta} href={supportUrl} target="_blank" rel="noopener noreferrer">{supportLabel}</a>
          : <button className={styles.supportCta} type="button" disabled>{supportLabel}</button>}
      </div>
    </div>
  </section>;
}
