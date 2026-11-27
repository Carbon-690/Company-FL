# Beta checkpoint

The documentation was consolidated on 27 November 2026 against local commit `783bbaa`. This checkpoint describes the local source and retained release evidence. Check the hosted versions separately when planning an operational change.

| Area | Local baseline |
| --- | --- |
| Website | Storefront, gift pages, account, support and custom request flows, and a prerendered Pages package. The approved compact checkout has a responsive payment action and optional coupon disclosure. |
| Checkout | The guest flow can preview an eligible coupon before sign-in. Redemption and payment use the verified account and server-priced order. Normal live and test payments and coupon Payment Links have separate recovery paths. |
| Gift lifecycle | Six gift templates are documented in [gift QA](../product/gift-qa.md). The local source supports compact gift tokens alongside historical links, optional PINs on eligible gifts, purchaser email, and operator-sent WhatsApp. |
| Local testing | The [isolated gift stack](../engineering/local-gift-development.md) exercises synthetic payment, message capture, recovery, and recipient access. |

The [release records](../history/releases/) retain the dated product, gift delivery, Razorpay, WhatsApp, personalisation, photo fix, and reviews evidence. The [approved payment design](../history/decisions/2026-11-26-minimal-payment-design.md) records the layout and sample values. Eligible product availability, provider readiness, and status of real transactions are operational checks.

Before a payment or delivery release, record the site package, API version, database migration, and renderer version separately. The November checkout reports leave controlled coupon capture, minimum-charge or expiry cases, and signed receipt acceptance to be verified where needed. A build, fixture result, and live-provider outcome each establish a different fact.
