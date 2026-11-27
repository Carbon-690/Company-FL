# Forever Link website

Run these commands from `FL-Website/` with Node.js 22.18 or newer and npm.

```sh
npm ci
npm run dev
```

Use [the frontend environment example](.env.example) for browser configuration and [the backend environment example](supabase/.env.example) for server configuration names. Put actual credentials in the appropriate private environment. The regular development server and the [isolated gift test stack](docs/engineering/local-gift-development.md) use different settings.

Start with the [documentation index](docs/README.md). It links to the product rules, current release checkpoint, operating guides, and [visual references](reference/).

For app changes, run the appropriate checks from this folder. The main entries are `npm run typecheck`, `npm run typecheck:backend`, `npm run test:backend`, and `npm run build`. Use [the release guide](docs/operations/release-and-backend.md) to package a Pages build or verify public routes.

The [gift conversion rulebook](../Digital-Artifacts/Gift-conversion_rulebook.md) shows where to edit and preview the standalone gifts. The [recipient renderers](../Digital-Artifacts/Dynamic-Hydrated-Artifacts/) share the Company-FL repository with the website and backend. Website publication, API deployment, database migrations, and gift renderer releases are separate steps.
