# AI Log

## 1. Project setup and database (2026-12-11 19:40)
- Prompt: Scaffold the TS monorepo (client/server), Prisma schema (User/Document/DocumentShare), an idempotent seed and db scripts.
- Generated: root package.json (npm workspaces + concurrently), .gitignore, server/{package.json,tsconfig.json,.env.example,prisma/schema.prisma,prisma/seed.ts,src/index.ts stub}, client/{package.json,tsconfig.json,vite.config.ts,index.html,src/main.tsx,src/index.css}.
- Decisions/tradeoffs: Prisma pinned to v6 because v7 drops `directUrl` from the schema; bcryptjs (pure JS, same hashes) instead of native bcrypt to avoid node-gyp on Windows/Node 26.
- Things I should verify: Ran migrate `init`, seed (x2, idempotent), dev and prod start against Supabase: all OK. Check the doc renders once the TipTap editor exists.
- My review: Checked the schema against the data model (single owner, unique doc+user share, cascade delete on documents). Accepted the Prisma 6 pin and the bcryptjs swap. Caught that server/.env.example had been renamed to .env instead of copied; had it recreated with placeholders only and confirmed .env is git-ignored. Verified in Supabase that the seed is idempotent (3 users, 1 doc, no duplicates).

## 2. Backend API (2026-12-11 20:30)
- Prompt: Build the REST API: JWT auth, one access helper, document CRUD, sharing, users list, Zod validation, central error handler.
- Generated: server/src/{lib.ts (prisma, HttpError, getDocumentAccess), auth.ts (login/me/requireAuth, /users), documents.ts (CRUD + shares), index.ts (1MB JSON limit, error handler, /api 404)}.
- Decisions/tradeoffs: Express 5 forwards async errors, so no wrapper. Login compares against a dummy hash for unknown emails (same timing). Env is loaded with Node's process.loadEnvFile (no dotenv). No rate limiting on login yet.
- Things I should verify: 44 local checks passed (owner/editor/viewer/no access, validation, 413, unshare). No-access and unknown docs both return 404; list items omit content; shares only shown to owner.
- My review: Reviewed the access helper: every document route goes through getDocumentAccess, and no-access returns 404 so document existence isn't leaked. Checked the results table case by case (owner/editor/viewer/no access). Agreed the failing case was a wrong test expectation (editor removing a share must be 403, not 404). Caught that process.loadEnvFile() would crash on Render without a .env file; made it conditional. Login rate limiting deferred and documented as a known limitation.

## 3. Frontend (2026-12-11 20:05)
- Prompt: Build the React client: login (+demo buttons), dashboard, TipTap editor with toolbar, debounced autosave, viewer mode, owner share modal.
- Generated: client/src/{api.ts (fetch wrapper, 401 logout, types, relativeTime), auth.tsx (context, protected layout + header), main.tsx (routes), pages/{Login,Dashboard,Editor,ShareModal}.tsx}, index.css (doc typography). Added react-router.
- Decisions/tradeoffs: TipTap v3 StarterKit already includes Underline (no extra dep). Native <dialog> for the share modal, window.confirm for delete, Intl.RelativeTimeFormat for dates. One shared save queue for title+content; flushes on blur/Enter and on leaving the page.
- Things I should verify: Playwright walkthrough passed (Alice formats + reload, shares Bob viewer / Carol editor, both behave correctly, error→retry, 401→login). Fixed 2 bugs found: toolbar clicks stole editor focus; share picker got cleared mid-selection.
- My review: Manually tested the full flow in the browser (Alice creates and formats, reload keeps formatting, share with Bob as viewer and Carol as editor, both behave correctly). Reviewed the toolbar focus bug fix (preventDefault on mousedown) and agreed it was the root cause of the lost formatting. Kept native <dialog> and confirm() for speed; a custom modal and toast would be nicer but are not worth the time here.
