import { useId, useState } from 'react';
import { getWhatsAppSupportUrl } from '../config/support';
import { faqs } from '../data/faqs';
import styles from './FaqHelp.module.css';

function SupportChat() {
  return <span className={styles.chat} aria-hidden="true">
    <svg viewBox="0 0 72 56" width="72" height="56">
      <path fill="#ffedc9" d="M9 34C-4 23 4 7 23 5C38 3 50 11 48 23C47 35 31 40 18 37L6 43Z" />
      <path stroke="#dfa465" strokeWidth="2.6" d="M8 28Q11 33 17 34M21 34.7l6-.1" />
      <path stroke="#723843" strokeWidth="4.8" d="M13 21v.3M21 20v.4M29 19v.2" />
    </svg>
    <svg viewBox="0 0 72 56" width="72" height="56">
      <path fill="#ef9b9e" d="M60 44C73 35 67 20 51 19C37 17 27 25 29 36C31 46 43 50 53 47L64 53Z" />
      <path fill="#fff5de" strokeWidth="1.65" d="M48 41C44 37 37 33 40 29C42 26 46 28 48 31C50 27 55 27 56 31Q57 35 48 41Z" />
      <path stroke="#c3782e" strokeWidth="2.5" d="M53 11l2-7M60 14l6-5M65 19l5-1" />
    </svg>
  </span>;
}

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
                <span>{item.question}</span>
                <svg className={styles.toggle} aria-hidden="true" viewBox="0 0 24 24">
                  <path d="M3 13Q13 11 21 12" />
                  <path d="M12 3Q11 10 12 21" />
                </svg>
              </button>
            </h3>
            <div id={answerId} role="region" aria-labelledby={questionId} hidden={!expanded}>
              <p className={styles.answer}>{item.answer}</p>
            </div>
          </div>;
        })}
      </div>
      <div className={styles.support} data-faq-support>
        <h3 className={styles.supportHeading}><SupportChat />We're here if you need us.</h3>
        <p>For questions about delivery or an existing order, help is available through WhatsApp.</p>
        {supportUrl
          ? <a className={styles.supportCta} href={supportUrl} target="_blank" rel="noopener noreferrer">{supportLabel}</a>
          : <button className={styles.supportCta} type="button" disabled>{supportLabel}</button>}
      </div>
    </div>
  </section>;
}
