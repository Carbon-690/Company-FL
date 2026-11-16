# Order Details Improvements Implementation Plan

> **For agentic workers:** Use the approved critique in this chat as the design. Implement the bounded tasks below; preserve all existing uncommitted work.

**Goal:** Make order details answer delivery status, destination, and next steps before exposing occasional settings.

**Architecture:** Reuse AccountOrders, AccountWorkspace, GiftDelivery, and the existing delivery-state helper. Use existing catalogue thumbnails and cream/burgundy design tokens. Keep all backend commands and gift URL restrictions intact.

**Tech Stack:** React, React Router, CSS Modules, Playwright, Node tests.

**Spec:** User-approved critique in this chat: compact summary; delivery first; contextual actions; supporting hosting/personalisation details; collapsed PIN/contact/ownership controls.

## Constraints and decisions

- Continue the current dirty checkout: this directly extends the previous My Orders change and depends on its uncommitted dashboard work. Do not stash, commit, deploy, or copy unrelated changes into another checkout.
- No new dependencies or generated assets; this is one existing account screen using its current design system.
- Preserve payment safeguards, preparation capability, PIN operations, resend/contact commands, ownership controls, and the absence of preview/open/share links.
- Retain the existing three-minute/five-minute delivery timing. Reconcile missing channel information with the saved delivery receipt; never imply manual WhatsApp has provider confirmation.

## Tasks

- [x] Add focused browser expectations for delivery-first layout, collapsed settings, status consistency, stage-specific actions, navigation, and narrow mobile screens. Observe failures before implementation.
- [x] Rebuild the selected-order summary and supporting accordions in AccountOrders; adapt the workspace title/navigation for the selected order. Keep advanced controls collapsed and preparation available only as a secondary action.
- [x] Restyle GiftDelivery into the primary status/destination panel and reconcile fallback status copy. Verify targeted delivery-state cases and existing delivery interactions.
- [x] Run typecheck, focused desktop/mobile Playwright checks, and inspect screenshots. Review only this task's incremental diff; report any limitations.

## Verification

- Typecheck passed; eight delivery-state tests passed.
- Eighteen focused desktop/mobile Chromium checks passed, covering account navigation, gift-link absence, delivery-first details, PIN save, legacy orders, three/five-minute boundaries, manual WhatsApp, resends, and contact correction.
- Screenshots inspected at 1280px and 320px; browser overflow assertions passed at 1280px, 390px, and 320px.
- Incremental review found no actionable regressions. No commit, push, or deployment was performed.

## Approved action-row follow-up

The user selected the Action rows alternative to replace the settings accordions. Personalisation, PIN, ownership, and eligible preparation/cancellation settings now use icon/description/button rows with desktop dialogs and mobile bottom sheets. Personalisation loads on first open and can retry a failed load; transfer-code state survives dialog close/reopen. Keyboard focus wraps within dialogs and returns to the originating row, or the settings heading when a completed action removes its row.

Verification: typecheck and fourteen focused desktop/mobile Chromium checks passed, including 320px sheet placement, PIN save, personalisation load retry, transfer create/reopen/revoke, preparation confirmation, delivery resends/contact correction, and continued absence of finished-gift links. Screenshots inspected for action rows, desktop dialogs, and the 320px mobile sheet. Changes remain local and uncommitted.

## Review focus

- Delivered receipt with no per-channel records must not also say queued.
- Mixed channels and manual WhatsApp must remain incomplete until all selected channels finish.
- Draft, test-payment, delayed, closed, and former-owner views must not gain inappropriate actions or gift links.
- Long names/references/destinations and 320px screens must wrap without horizontal overflow.
- Back navigation and switching account sections must restore the normal workspace heading.
