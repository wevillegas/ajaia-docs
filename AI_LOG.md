# AI Log

## 1. Project setup and database (2026-12-11 19:40)
- Prompt: Scaffold the TS monorepo (client/server), Prisma schema (User/Document/DocumentShare), an idempotent seed and db scripts.
- Generated: root package.json (npm workspaces + concurrently), .gitignore, server/{package.json,tsconfig.json,.env.example,prisma/schema.prisma,prisma/seed.ts,src/index.ts stub}, client/{package.json,tsconfig.json,vite.config.ts,index.html,src/main.tsx,src/index.css}.
- Decisions/tradeoffs: Prisma pinned to v6 because v7 drops `directUrl` from the schema; bcryptjs (pure JS, same hashes) instead of native bcrypt to avoid node-gyp on Windows/Node 26.
- Things I should verify: Ran migrate `init`, seed (x2, idempotent), dev and prod start against Supabase: all OK. Check the doc renders once the TipTap editor exists.
- My review: Checked the schema against the data model (single owner, unique doc+user share, cascade delete on documents). Accepted the Prisma 6 pin and the bcryptjs swap. Caught that server/.env.example had been renamed to .env instead of copied; had it recreated with placeholders only and confirmed .env is git-ignored. Verified in Supabase that the seed is idempotent (3 users, 1 doc, no duplicates).

## 2. Backend API (2026-12-11 19:45)
- Prompt: Build the REST API: JWT auth, one access helper, document CRUD, sharing, users list, Zod validation, central error handler.
- Generated: server/src/{lib.ts (prisma, HttpError, getDocumentAccess), auth.ts (login/me/requireAuth, /users), documents.ts (CRUD + shares), index.ts (1MB JSON limit, error handler, /api 404)}.
- Decisions/tradeoffs: Express 5 forwards async errors, so no wrapper. Login compares against a dummy hash for unknown emails (same timing). Env is loaded with Node's process.loadEnvFile (no dotenv). No rate limiting on login yet.
- Things I should verify: 44 local checks passed (owner/editor/viewer/no access, validation, 413, unshare). No-access and unknown docs both return 404; list items omit content; shares only shown to owner.
- My review: Reviewed the access helper: every document route goes through getDocumentAccess, and no-access returns 404 so document existence isn't leaked. Checked the results table case by case (owner/editor/viewer/no access). Agreed the failing case was a wrong test expectation (editor removing a share must be 403, not 404). Caught that process.loadEnvFile() would crash on Render without a .env file; made it conditional. Login rate limiting deferred and documented as a known limitation.

## 3. Frontend (2026-12-11 20:00)
- Prompt: Build the React client: login (+demo buttons), dashboard, TipTap editor with toolbar, debounced autosave, viewer mode, owner share modal.
- Generated: client/src/{api.ts (fetch wrapper, 401 logout, types, relativeTime), auth.tsx (context, protected layout + header), main.tsx (routes), pages/{Login,Dashboard,Editor,ShareModal}.tsx}, index.css (doc typography). Added react-router.
- Decisions/tradeoffs: TipTap v3 StarterKit already includes Underline (no extra dep). Native <dialog> for the share modal, window.confirm for delete, Intl.RelativeTimeFormat for dates. One shared save queue for title+content; flushes on blur/Enter and on leaving the page.
- Things I should verify: Playwright walkthrough passed (Alice formats + reload, shares Bob viewer / Carol editor, both behave correctly, error→retry, 401→login). Fixed 2 bugs found: toolbar clicks stole editor focus; share picker got cleared mid-selection.
- My review: Manually tested the full flow in the browser (Alice creates and formats, reload keeps formatting, share with Bob as viewer and Carol as editor, both behave correctly). Reviewed the toolbar focus bug fix (preventDefault on mousedown) and agreed it was the root cause of the lost formatting. Kept native <dialog> and confirm() for speed; a custom modal and toast would be nicer but are not worth the time here.

## 3b. Visual redesign (2026-12-11 20:30)
- Prompt: Elegant, serious, minimalist restyle of Login, Header, Dashboard, Editor and Share modal; visual/markup only, lucide-react allowed.
- Generated: ui-ux-pro-max defined the tokens (warm neutrals, single ink accent #1F3A5F, Inter + Newsreader, 4/6/8 radius, hairlines). impeccable applied them: client/src/{index.css (@theme tokens, doc typography), ui.tsx (btn/field/Avatar/RoleBadge/Select/Wordmark)}, restyled pages, Google Fonts in index.html; then critique + detector pass.
- Decisions/tradeoffs: Rejected the skill's teal+orange palette and Bodoni (two loud colors; hard to read at length). Native <dialog>/<select> kept; CSS tooltips; delete icon shows on hover only where hover exists.
- Things I should verify: Walkthrough re-run: 28/28 pass. Critique fixes: editor bars aligned to the page edge, duplicate role badge removed, empty-state text balanced. Check the look on your own screen.
- My review: Reviewed the redesign page by page in the browser. Agreed with rejecting the teal+orange palette (two strong accents, not "serious") and Bodoni (poor long-form readability); kept ink blue #1F3A5F with Newsreader + Inter. Checked the diff only touches markup/styles (handlers, API calls and state unchanged). Accepted the three accessible-name changes as improvements ("Remove {name}", shortcuts moved to aria-keyshortcuts).

## 4. File import (2026-12-11 20:45)
- Prompt: Import .txt/.md/.docx into a new document (server-side conversion to TipTap JSON), enable the dashboard Import button, add /samples.
- Generated: server/src/import.ts (multer 2MB memory upload, marked/mammoth/txt→HTML, sanitize-html, @tiptap/html generateJSON with StarterKit), mounted in index.ts; client api.ts FormData support; Dashboard import button + hint/error/loading; samples/{sample.md,sample.txt,sample.docx}.
- Decisions/tradeoffs: Auth runs before multer so anonymous uploads aren't buffered. mammoth needs styleMap "u => u" to keep underline. Whitespace-only files count as empty; a broken .docx gives "Could not read this .docx file".
- Things I should verify: curl 10/10 and UI 14/14 passed (3 samples keep formatting; .pdf, empty, >2MB, fake .docx, no file, no auth rejected). XSS payload stripped to plain text. Test docs deleted.
- My review: Imported the three samples myself; formatting preserved. Good catch on mammoth dropping underline by default (added u => u mapping). Verified sanitization: HTML is sanitized server-side before converting to TipTap JSON, so the DB never stores raw HTML. Reviewed npm audit: 4 high alerts come from Prisma 6 internals (pre-existing); not upgrading to Prisma 7 because it drops directUrl. Documented as a known limitation.

## 5. Automated tests (2026-12-11 21:00)
- Prompt: Vitest + supertest tests for access control, validation/auth and import, self-contained against the real DB.
- Generated: server/src/app.ts (exported app), env.ts (conditional .env load, imported first), index.ts (listen only); server/test/api.test.ts (13 tests); vitest.config.mts; "test" scripts in server and root.
- Decisions/tradeoffs: One file run sequentially; 4 throwaway users (test-<run>-<role>@test.local) logged in through the API; afterAll deletes their shares, docs and users. Slow (~65s) because every query goes to remote Supabase.
- Things I should verify: 13/13 pass; DB counts identical before/after (3 users, 3 docs, 2 shares). Breaking the viewer rule on purpose made its test fail (then reverted).
- My review: Reviewed the tests: they cover the core business rule (owner/editor/viewer/no access) and run isolated against Supabase with their own users and full cleanup (verified DB counts unchanged). Asked for proof the tests catch regressions: disabling the viewer rule made exactly that test fail. Accepted the ~65s runtime for now; a local test DB would be the next improvement.

## 6. Deploy-ready for Render (2026-12-11 21:15)
- Prompt: Prepare a single free Render Web Service: PORT/0.0.0.0, migrate deploy, devDeps at build, Node 22, DB health check, local prod build.
- Generated: index.ts listens on 0.0.0.0; /api/health runs SELECT 1 (503 if DB down) + test; server "db:deploy" (prisma migrate deploy); root engines node 22.x; lockfile synced.
- Decisions/tradeoffs: Free plan has no pre-deploy hook, so migrate deploy runs in the Build Command (needs DB env vars at build time). Lockfile already has Linux native binaries (esbuild, rolldown, tailwind, tsc 7).
- Things I should verify: Clean install+build on Node 22.19/npm 10 with NODE_ENV=production OK; prod server: health 200 (503 with bad DB), SPA routes, login; 14/14 tests on Node 22. Set env vars in Render before the first deploy.
- My review: Checked the Render config: migrations run with "migrate deploy" in the build (free plan has no pre-deploy), devDependencies included for the build, Node pinned to 22.x, server binds to 0.0.0.0:$PORT, health check pings the DB. Accepted sharing one Supabase DB between local and production for this scope; documented as a tradeoff (separate DBs per environment in a real setup).

## 6b. Responsive fixes (2026-12-11 21:25)
- Prompt: Make every page work from 360px to desktop with no horizontal scroll, 40px touch targets, markup only; impeccable for the polish pass.
- Generated: impeccable `adapt`: ui.tsx (40px controls below sm), index.css (body overflow-x clip safety net, doc overflow-wrap anywhere, mobile doc scale), auth.tsx (truncated name, icon-only logout), Dashboard (stacked rows, full-width actions), Editor (icon-only Share, toolbar fits one row at 360px and wraps below so no tool is ever hidden, full-width paper, tooltips hidden/invisible), ShareModal (max-h + internal scroll, stacked selects).
- Decisions/tradeoffs: The only real overflow was the invisible toolbar tooltips (opacity 0 still in layout). Overflow is measured with the clip disabled so the safety net can't hide bugs.
- Things I should verify: Playwright: scrollWidth <= innerWidth on 8 views x 360/390/768/1280, no <40px targets on mobile, modal fits 360x420; impeccable detect []. 390px screenshots reviewed (local scratchpad, not committed).
- My review: Found the layout breaking on mobile while testing the live deploy (horizontal scroll, toolbar and rows overflowing). Asked for real overflow fixes instead of just hiding overflow-x globally. Verified on my phone and at 360/390/768px that there is no horizontal scroll, the toolbar wraps into two rows so no button gets cut off and titles truncate. No behavior changes in the diff.

## 7. Final touches and submission docs (2026-12-11 21:50)
- Prompt: Add login rate limiting (+ trust proxy, + test), then write README, ARCHITECTURE, AI_WORKFLOW, SUBMISSION and VIDEO_URL for reviewers.
- Generated: express-rate-limit on POST /api/auth/login (10/15 min/IP, JSON 429), app.set("trust proxy", 1), 1 new test (15/15 pass); README.md, ARCHITECTURE.md, AI_WORKFLOW.md (from this log, [TODO: confirm] where unsure), SUBMISSION.md, VIDEO_URL.txt; docs/screenshots/ (6 PNGs, desktop + mobile; retaken from the live site in 7b).
- Decisions/tradeoffs: Limiter counts every attempt and is in-memory per instance. The test uses its own X-Forwarded-For IP so other logins don't affect it (also proves trust proxy works).
- Things I should verify: Read the docs for accuracy and paste the Loom link. The AI_WORKFLOW.md [TODO: confirm] (toolbar wrap) was resolved once the 6b review line was corrected. Live /api/health returned 200.
- My review: Reviewed README, ARCHITECTURE and AI_WORKFLOW for accuracy against what was actually built; fixed the 6b toolbar description (two rows, not horizontal scroll). Rate limiting added with trust proxy for Render and a test that proves the 429. Demo data cleanup and screenshots were handled in step 7b.

## 7b. Live screenshots and demo data cleanup (2026-12-11 22:10)
- Prompt: Retake docs/screenshots against the live site with few logins, leave the live DB clean for reviewers, commit and push; review AI_LOG for errors.
- Generated: Live DB cleanup (deleted Alice's "sample 1/2/3"; Bob and Carol owned none) and a new "Q1 Product Roadmap" doc (H1/H2, bold/italic/underline, both lists) shared with Bob (viewer) and Carol (editor). Retook 01-04 and added 07-viewer-editor.png from the live site with 2 logins. AI_LOG fixes: step 2/3 times made chronological, missing blank line, stale screenshot notes.
- Decisions/tradeoffs: Render was still serving the step 6 build (no 6b styles, no rate limit), so the mobile screenshots (05-06) were not replaced with outdated UI; retake them after the next deploy.
- Things I should verify: Deploy the latest commit in Render, then check 05/06 and that /api/auth/login returns RateLimit headers. Your step 7 review mentions a demo doc that was no longer in the DB.
- My review: Verified the live DB is clean for reviewers: one demo doc ("Q1 Product Roadmap") shared with Bob (viewer) and Carol (editor). Caught that production was still on the step 6 build: Render auto-deploy was set to On Commit but no deploys fired after step 6, because the new repo was missing from the Render GitHub app's repository access. Triggered a manual deploy of the latest commit, verified it is live, and added the repo to the app's access.