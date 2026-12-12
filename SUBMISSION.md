# Submission

## What's included
- [ ] **Live app:** https://ajaia-docs-2p7f.onrender.com (free plan; the first load can take about 1 minute)
- [ ] **Walkthrough video:** link in [`VIDEO_URL.txt`](VIDEO_URL.txt)
- [ ] **Test accounts:** `alice@demo.com`, `bob@demo.com`, `carol@demo.com`, all with password `demo1234` (one-click buttons on the login page)
- [ ] **Source code:**
  - [`client/`](client/): React + TipTap SPA
  - [`server/`](server/): Express API, Prisma schema and migrations, seed, tests (`server/test/`)
- [ ] **Sample import files:** [`samples/`](samples/) (`sample.md`, `sample.txt`, `sample.docx`)
- [ ] **Screenshots:** [`docs/screenshots/`](docs/screenshots/) (login, dashboard, editor, Share modal, Bob's view-only editor, mobile dashboard and editor)
- [ ] **Docs:**
  - [`README.md`](README.md): setup, review path, features, limitations
  - [`ARCHITECTURE.md`](ARCHITECTURE.md): design and tradeoffs
  - [`AI_WORKFLOW.md`](AI_WORKFLOW.md): how AI was used and verified
  - [`AI_LOG.md`](AI_LOG.md): per-step log with my reviews
- [ ] **Env template:** [`server/.env.example`](server/.env.example) (no secrets committed)

## Status
**Working:**
- **Basics:** login, rate limiting, dashboard, create and delete.
- **Editor:** rich-text editing with autosave.
- **Sharing:** viewer and editor roles, enforced on the server.
- **Import:** `.txt`, `.md` and `.docx`, up to 2 MB.
- **Responsive UI.**
- **Health check:** it also pings the database.
- **Tests:** 15 API tests.
- **Deployment:** live on Render.

**Incomplete / intentionally cut:**
- **Real-time collaboration:** saves are last-write-wins.
- **Comments and version history.**
- **Registration and password reset.**
- **Separate databases:** one database is shared by local and production.
- **Client bundle:** not code-split.

**Next:** conflict detection (409 on a stale save), CI with a throwaway Postgres, code-splitting the editor, export to `.md` / `.docx`, then version history.
