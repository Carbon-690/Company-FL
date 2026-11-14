# Manual WhatsApp gift delivery

Approved in chat on 13 November 2026: prepare the gift as usual, email its details to `rudr137p@gmail.com`, and include an “Open WhatsApp to deliver” button targeting the supplied international delivery number with a prefilled gift message and the exact existing gift link. The operator chooses Forever Link's WhatsApp Business account and presses Send.

The existing recipient email channel stays independent. WhatsApp request emails use Resend and its existing durable queue/fence/retry/receipt controls. No gift message is sent through Meta's API. A signed receipt for the operator's email is not WhatsApp delivery. Verified administrators can explicitly mark the current delivery job as manually sent; this records the operator's assertion, not a provider delivery receipt. Contact revisions, expiry, release authorization, Test Mode isolation and stable gift tokens still apply.

Use the existing checkout and working tree because the delivery foundation is uncommitted there. No commit, push, hosted migration, real message or deployment is part of local implementation. Enable the manual channel only through a private switch after deployment. Browser plugin is not available; use the repository's focused Playwright checks on desktop and mobile.

Implementation choice: retain logical WhatsApp jobs, bind their actual transport to an internal email, and label manual completion separately. This reuses existing release and recovery behavior without introducing a second gift queue. The previously discussed automated Cloud API approach is superseded for gift-link delivery.
