# Architecture

## System

```mermaid
flowchart LR
  B["Browser<br/>React + TipTap SPA"] -- "HTTPS /api/* (JWT bearer)" --> S
  subgraph R["Render Web Service (Node 22)"]
    S["Express 5 API"] --- ST["Static client<br/>(client/dist + SPA fallback)"]
  end
  S -- "Prisma 6 (pooler :6543)" --> DB[("PostgreSQL<br/>Supabase")]
```

There is one Node process. It serves `/api/*` and the built client. In development, Vite serves the client and proxies `/api` to Express.

## Data model
- `User`: `id`, `email` (unique), `name`, `passwordHash` (bcrypt).
- `Document`: `id`, `title`, `content` (Json), `ownerId → User`, timestamps. Each document has exactly one owner.
- `DocumentShare`: `documentId`, `userId`, `role` (`VIEWER | EDITOR`).
  - Constraint: `@@unique([documentId, userId])`.
  - Shares are deleted in cascade with their document.

## Access control
- **One function decides access.** `getDocumentAccess(userId, docId)` returns `owner | editor | viewer | null`, and every document route goes through it.
- **What each role can do:**
  - **Viewer:** read.
  - **Editor:** read, plus edit the title and content.
  - **Owner:** everything above, plus share, change roles, unshare and delete.
- **404 vs 403:**
  - **No access → 404 "Document not found",** the same response as for a missing document. This way the API never reveals that a document exists.
  - **Access but not enough role → 403** (for example, a viewer editing or an editor sharing).
- **Where it runs:** the rules run on the server only. The UI just mirrors the `role` the API returns, so hiding a button is never the security boundary.
- **Login:** bcrypt is compared against a dummy hash for unknown emails, so the response time doesn't reveal which emails exist. Login is also rate-limited (10 attempts per IP per 15 minutes).

## Content storage
Documents are stored as **TipTap JSON** (ProseMirror document JSON) in a Postgres `Json` column.

| Concern | How it works |
|---|---|
| Why JSON and not HTML | The editor loads exactly what it saved: no HTML round-trips and no stored markup to sanitize on every render. |
| Saving | The client debounces edits (1 s) and sends a `PATCH` with `{ title?, content? }`. |
| Lists | The documents list never includes `content`. |

## Import pipeline
`POST /api/documents/import` runs these steps:

1. **Auth** runs before the upload is buffered.
2. **multer** reads the upload into memory (max 2 MB, one file).
3. **Extension and emptiness checks.**
4. **Convert to HTML:**
   - `.md` → `marked`
   - `.docx` → `mammoth` (`styleMap: u => u` keeps underline)
   - `.txt` → escaped paragraphs
5. **sanitize-html** keeps only the tags the editor supports. It strips scripts, styles, event handlers and `javascript:` links.
6. **`@tiptap/html` `generateJSON`** converts the HTML, using the same StarterKit as the client.
7. **Create the document.** The title comes from the file name. The API returns 201.

Raw HTML is never stored.

## Deployment
- **Render:** one free Web Service.
  - **Build command:** `npm ci --include=dev && prisma migrate deploy && build`. The free plan has no pre-deploy hook, so migrations run during the build.
  - **Start command:** `node dist/index.js`, which listens on `0.0.0.0:$PORT`. The app sets `trust proxy` to 1, so the rate limit sees the real client IP.
  - **Health check:** `/api/health` runs `SELECT 1` and returns 503 if the database is down.
- **Supabase Postgres:**
  - `DATABASE_URL` uses the pgbouncer pooler, for runtime.
  - `DIRECT_URL` uses the session pooler, for migrations.
- **Environment:** `.env` is loaded only when it exists (local development). On Render, the variables come from the dashboard.

## Prioritization and tradeoffs
**Prioritized:**
- A correct, enforced access model, with tests for every role, because it is the core business rule.
- Reliable saving: autosave with save status, retry, and a guard against losing unsaved changes.
- A safe import pipeline.
- A UI that is calm, readable and responsive.
- A one-click review path (demo accounts, samples, live URL).

**Intentionally cut:**
- **Real-time collaboration.** Saves are last-write-wins. CRDTs (Yjs) and a WebSocket server would be a project of their own; the next step would be optimistic concurrency (409 on a stale `updatedAt`).
- **Comments and version history.**
- **Registration and password reset.** Seeded demo users are enough for evaluation.

**Accepted tradeoffs:**
- **Shared database for local and production.** Faster setup. A real project would use one database per environment, and the tests create and remove their own users so they never touch real data.
- **Prisma pinned to 6.** Prisma 7 drops `directUrl`, which the Supabase pooler setup relies on. The cost is 4 high-severity `npm audit` advisories in Prisma's own dependencies.
- **Bundle size.** The client is one chunk of about 700 kB (222 kB gzipped), mostly TipTap and ProseMirror. Code-splitting the editor route is a known follow-up.
- **Native `<dialog>`, `<select>` and `confirm()`** instead of custom components: accessible by default and quick to build.
