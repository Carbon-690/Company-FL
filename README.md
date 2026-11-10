# Company-FL

Forever Link's combined website, digital artifact and documentation repository.

The working directory and Git repository root is `/home/Carbon/Local_E/Codex/Company-FL`.
The GitHub repository is [Carbon-690/Company-FL](https://github.com/Carbon-690/Company-FL), with `main` as the initial branch.

## Workspace

| Directory | Contents |
| --- | --- |
| `FL-Website/` | React website, Supabase API and migrations, tests, packaging scripts and website documentation |
| `Digital-Artifacts/` | The five gift template codebases, public media and versioned release snapshots/manifests |

Both directories belong to this one repository. Historical references to the separate `Carbon-690/FL-frontend` repository describe earlier work; it is not this repository's push destination.

## Website development

Run application commands from `FL-Website/`:

```bash
cd FL-Website
npm ci
npm run dev
```

Use `FL-Website/.env.example` for frontend configuration and `FL-Website/supabase/.env.example` for backend configuration names. Enter credentials privately; actual environment files and local credential/tool directories are ignored.

Relevant checks:

```bash
npm run test:backend
npm run typecheck
npm run typecheck:backend
npm run build
```

Dependencies, build output, browser-test output and local tool state are ignored. Artifact source assets, release snapshots, ZIPs and manifests are tracked.

## Current implementation

Read [the current handoff](FL-Website/docs/NEXT-CHAT-HANDOFF.md) and [Razorpay checkout setup and acceptance](FL-Website/docs/RAZORPAY-CHECKOUT.md) before continuing checkout work. Git commits and pushes are separate from publishing the website or its artifacts.
