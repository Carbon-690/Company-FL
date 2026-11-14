# Personalisation Playground Implementation Plan

> Local review prototype. Execute the approved direction in this independent folder; do not edit or deploy the live website.

**Goal:** Provide a polished, runnable prototype for reviewing all three journey stages, paid/free completion and recovery.

**Architecture:** Independent React/Vite app with template sample data, local draft persistence and hash navigation. Separate form stages, gift preview and review controls. No remote application services.

**Tech Stack:** React19, TypeScript5, Vite7; reuse installed dependencies through a local symlink and copy only public fonts/assets. Playwright plus in-app browser checks.

**Spec:** design.md and approved chat architecture.

## Tasks

- [x] Create shell/config, local design tokens, template data/icons and generated reference/assets.
- [x] Implement Personalisation, Delivery and final review with local save/resume, validation, image/music selection and keyboard-friendly navigation.
- [x] Implement isolated simulation controls, paid/free outcomes, paid guest tracking/account preview and save/exit/resume.
- [x] Build and typecheck; inspect desktop/mobile; exercise guest paid/free, validation, back/edit, saved reload and pending/failure/retry paths. Review changed files against isolated scope.

## Review focus

- All visible actions respond without contacting production services.
- Failed local saves do not display a false saved state.
- Sample price and simulated checkout remain identifiable.
- Mobile footer does not cover the form; photos and long text fit.
- No login required at any checkout step, and free completion creates no paid tracking credential.
