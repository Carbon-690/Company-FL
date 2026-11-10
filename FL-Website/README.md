# Forever Link website

The website workspace is `/home/Carbon/Local_E/Codex/Company-FL/FL-Website`. It belongs to the combined `Company-FL` repository rooted at `/home/Carbon/Local_E/Codex/Company-FL`, alongside `Digital-Artifacts/`. The React application, Supabase backend source, migrations and tests live in this website subdirectory; run the commands below here. The GitHub destination is `Carbon-690/Company-FL`.

## Run locally

Use Node.js 22+ and npm.

```bash
npm ci
npm run dev
```

Open the local address printed by the development server, usually `http://localhost:5173`. Existing local frontend configuration was copied privately in `.env.local`; it remains ignored by Git. For a new environment, use `.env.example`. Backend provider configuration is described in `supabase/.env.example` and the backend runbook.

## Checks

```bash
npm run typecheck
npm run typecheck:backend
npm run build
npm run test:backend
```

For affected browser flows, use `npm run test:e2e -- <test-file>`. This machine can use `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium`; other machines may require `npx playwright install chromium`. Playwright output defaults to the system temporary directory.

## Source and documentation

| Location | Purpose |
| --- | --- |
| `app/` | Website routes, components, styles, content and browser integrations |
| `public/` | Website images, fonts, icons and asset licenses |
| `supabase/` | Edge Function source, database migrations, SQL checks, email template and backend runbooks |
| `tests/` | API and browser tests |
| `reference/` | Approved visual references and artwork provenance |
| `docs/design/` | Retained storefront and custom-page design concepts |

Start with [current backend status and remaining configuration](docs/BACKEND-STATUS.md), the [backend setup and operations runbook](supabase/README.md), and the [API contract](supabase/API.md). These files retain the source workspace's dated implementation records; copying them does not re-verify hosted state.

The [website concept](docs/product/WEBSITE-CONCEPT.md) preserves the confirmed product rules and open decisions. [Architecture documents](docs/architecture/) retain the owner's input and dated planning/review context. Read them alongside the current backend status and implementation, since later decisions can supersede earlier proposals. [Storefront notes](docs/storefront-frontend.md), the [performance report](docs/PERFORMANCE-REPORT.md), and the [latest backend implementation plan](docs/superpowers/plans/2026-11-09-production-backend.md) provide focused development context.

Payment collection and actual digital artifact/template rendering remain deferred in the copied source. Builds, commits, backend deployment and website publication are separate operations.

## Workspace copy — 9 November 2026

Copied from `/home/Carbon/Local_E/Codex/FL-redesigning/foreverlink-frontend`, with selected product/architecture documents from its parent workspace. The source folder remains intact. Original Git history, branch and remote configuration are retained; removal of obsolete tracked files and documentation reorganization are uncommitted cleanup changes in this copy.

Old deployment ZIPs, backup packages, database/design playgrounds, proposed artwork drafts, performance captures, historical verification screenshots, old handoffs and superseded implementation plans remain in the old workspace. Dependencies and generated build/type output are recreated locally and ignored by Git. Historical performance evidence remains at `/home/Carbon/Local_E/Codex/FL-redesigning/performance-evidence`.
