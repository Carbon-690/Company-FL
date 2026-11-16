# Customer order delivery flow

Implement the user's requested All Orders, Delivered, and Draft tabs. An unfinished checkout remains a draft, including personalisation saved only on this device. Drafts offer Continue personalising and Delete draft. Keep existing paid-order access controls intact.

1. Add and test a delivery presentation helper: Draft before confirmation, Preparing for the first three minutes after verified payment, Delivering for the next two, Delivered only after every selected channel succeeds, and a technical-delay message for failures or overdue delivery.
2. List saved journey sessions in the dashboard without duplicating account orders; resume the correct saved/server order and confirm deletion before cancelling an unpaid draft. Do not delete or recreate a potentially paid checkout.
3. Enforce the five-minute delivery schedule in the existing server job queue. Preserve manual WhatsApp confirmation and real provider outcomes; never manufacture a successful delivery from elapsed time.
4. Verify status boundaries, interrupted journey recovery, draft deletion, and desktop/mobile dashboard behavior. Run relevant backend checks and typechecks. Changes remain local unless deployment is requested.

Existing uncommitted personalisation work must be preserved. Browser-only drafts remain device-local; account order ownership and server authorization remain authoritative.

## Implementation and verification

- The new journey offers automatic email delivery only. Existing manual WhatsApp delivery records and administration remain intact.
- The database queues the initial gift email for `paid_at + 5 minutes`, allows release after three minutes, and checks due work once per second without empty Edge invocations. Inbox receipt time depends on the provider; successful delivery is never inferred from a timer.
- Draft deletion queues existing cleanup and refuses any provider-bound or unresolved payment that could still capture. Such drafts retain their payment-check/support message rather than risking a charged order's content.
- Separate drafts for the same gift are preserved under their request identities, including original File bytes. Dashboard resume/delete targets the exact saved session.
- Verified: desktop/mobile dashboard and personalisation flows, status boundaries, draft resume/delete/preservation, backend tests, frontend/backend typechecks, production build, and transactional local SQL timing/deletion regression. No hosted migration, commit, push, or deployment.
