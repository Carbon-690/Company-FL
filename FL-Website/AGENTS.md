# Repository Guidelines

## Project Structure

This guide covers `FL-Website/` in the Company-FL repository. `app/routes.ts` registers React Router pages in `app/routes/`. Reusable UI lives in `app/components/`, shared logic in `app/lib/`, and shared styles in `app/styles/`. Find served assets in `public/` and design references in `reference/`.

The backend lives in `supabase/functions/foreverlink-api/`, with migrations in `supabase/migrations/`. See [the documentation index](docs/README.md) for product rules and operating guides. Standalone gifts and recipient renderers live in `../Digital-Artifacts/`.

## Development Commands

Run these from `FL-Website/` with Node.js 22.18 or newer.

- `npm ci` installs the locked dependencies. `npm run dev` starts the local development server.
- `npm run build` builds the React Router app. `npm run build:pages` prepares the prerendered Pages build. See the [release guide](docs/operations/release-and-backend.md) for packaging.
- `npm run typecheck` generates route types and checks the frontend. `npm run typecheck:backend` checks the Edge Function TypeScript.

## Coding Style

Match nearby TypeScript and TSX. Use two-space indentation, single quotes, and semicolons. Name components in PascalCase (`GiftDetail.tsx`) and route files in kebab-case (`gift-detail.tsx`). Reuse existing helpers, CSS modules, and shared tokens in `app/styles/tokens.css`.

## Testing

- Playwright browser tests use `tests/*.spec.ts`. Run `npm run test:e2e -- tests/checkout.spec.ts` for one suite. The default configuration includes desktop and mobile Chromium.
- Node tests use `tests/*.test.ts` or `tests/*.test.mjs`. Run `npm run test:backend` for API behavior and `npm run test:seo` for metadata and build output. Database assertions live in `supabase/tests/`.
- Cover the changed behavior and likely regressions. Use fixtures or the [isolated gift stack](docs/engineering/local-gift-development.md) for payments and delivery checks.

## Commits and Pull Requests

Use short, imperative subjects. Recent commits commonly use prefixes like `feat:` and `chore:`. In pull requests, summarize the change and checks, link relevant issues, and include desktop and mobile screenshots for visual changes. Call out any separate migration or deployment steps.

## Configuration

Start from `.env.example` and `supabase/.env.example`. Keep provider credentials and webhook secrets in private server configuration.
