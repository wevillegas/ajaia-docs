# Ajaia Docs

A lightweight collaborative document editor (a "Google Docs lite"). You sign in, create and format rich-text documents that autosave, import `.txt` / `.md` / `.docx` files, and share documents with other users as **viewer** or **editor**. Access control is enforced on the server in one place. It is a TypeScript monorepo: a React + TipTap client and an Express + Prisma API on PostgreSQL, deployed as a single Render service.

**Live demo:** https://ajaia-docs-2p7f.onrender.com
> The app runs on Render's free plan, which sleeps when idle, so the **first load can take about 1 minute**.

![Editor](docs/screenshots/03-editor.png)

More screenshots (dashboard, Share modal, Bob's view-only editor, mobile) are in [`docs/screenshots/`](docs/screenshots/).

## Demo accounts

| User  | Email            | Password   | Use it for                    |
|-------|------------------|------------|-------------------------------|
| Alice | `alice@demo.com` | `demo1234` | Owner: create, format, share  |
| Bob   | `bob@demo.com`   | `demo1234` | Viewer (read-only)            |
| Carol | `carol@demo.com` | `demo1234` | Editor (can edit, can't share)|

The login page has one-click buttons for each account. A demo document, **Q1 Product Roadmap**, is owned by Alice and already shared with Bob (viewer) and Carol (editor).

### Suggested 2-minute review path
1. **Alice:** click **New document**, type a title, and use bold, italic, underline, H1/H2 and both list types. "Saved" appears after about 1 second, and reloading keeps the formatting.
2. **Alice:** click **Share** and add Bob as **Viewer** and Carol as **Editor**.
3. **Alice:** click **Import file** and pick `samples/sample.md` or `samples/sample.docx`. Headings, emphasis and lists are preserved, and the new document opens.
4. **Bob:** open the document from **Shared with me**. You see a "View only" banner and can't edit or share.
5. **Carol:** open the same document and edit it. The changes save, and Alice sees them after a reload. Carol has no Share button and no delete option.
6. **Optional:** go to `/documents/<random-id>`. You get a "Document not found" page, the same response you get for a document you can't access.

## Features (working end to end)
- **Auth:** email and password login (JWT, 7 days), logout, protected routes, and login rate limiting (10 attempts per IP per 15 minutes).
- **Dashboard:** "My documents" and "Shared with me", with owner, role badge and relative "updated" time; create and delete (owner only).
- **Editor (TipTap):** inline title, toolbar with bold, italic, underline, H1, H2, paragraph, bullet list and numbered list (with keyboard shortcuts).
  - **Autosave:** debounced to 1 s, with a save status and retry on error.
  - **Unsaved-changes guard:** warns before you close the tab with unsaved changes.
- **Sharing:** the owner shares by user as viewer or editor, changes roles and revokes access. Viewers get a read-only editor.
- **File import:** creates a new document from a file. Conversion and sanitization happen on the server.
- **Responsive:** works from 360px to desktop with no horizontal scroll and 40px touch targets on mobile.
- **Health check:** `GET /api/health` also pings the database.

### Supported import types
`.txt`, `.md`, `.docx`, up to **2 MB**.

| Type    | Conversion |
|---------|------------|
| `.txt`  | Paragraphs, with HTML escaped |
| `.md`   | Converted with `marked` |
| `.docx` | Converted with `mammoth`; underline is preserved |

Other types, empty files and files over 2 MB are rejected with a clear message. Sample files are in [`samples/`](samples/).

## Tech stack
| Layer | Tech |
|---|---|
| Client | React 19, Vite, TypeScript, Tailwind CSS v4, TipTap v3 (StarterKit), react-router, lucide-react |
| Server | Node 22, Express 5, TypeScript, Prisma 6, Zod, jsonwebtoken, bcryptjs, multer, express-rate-limit |
| Import | marked, mammoth, sanitize-html, @tiptap/html |
| Database | PostgreSQL (Supabase) |
| Tests | Vitest + supertest (API) |
| Deploy | Render (one Web Service that serves the API and the built client) |

## Local setup
Requirements: **Node 22**, and a PostgreSQL database (a free Supabase project or any Postgres).

```bash
npm install
cp server/.env.example server/.env   # then fill in the values below
```

`server/.env`:

| Variable | Description |
|---|---|
| `DATABASE_URL` | Runtime connection. For Supabase, use the transaction pooler on port 6543 with `?pgbouncer=true`. |
| `DIRECT_URL` | Used for migrations. For Supabase, use the session pooler on port 5432. With plain Postgres, use the same URL as `DATABASE_URL`. |
| `JWT_SECRET` | Any long random string. |
| `PORT` | Optional. Defaults to 3000. |

Then:

```bash
npm run db:deploy -w server   # apply migrations (use db:migrate when changing the schema)
npm run db:seed -w server     # demo users + welcome doc (idempotent)
npm run dev                   # API on :3000, client on http://localhost:5173
```

**Tests:**

```bash
npm test
```

The suite (15 API tests, about 80 s against a remote database) runs against `DATABASE_URL`. It creates its own throwaway `@test.local` users and deletes everything it created, so seeded data is never touched.

**Production build:**

```bash
npm run build && npm start
```

This serves the API and the built client together on http://localhost:3000.

**Render settings:**
- **Build command:** `npm ci --include=dev && npm run db:deploy -w server && npm run build`
- **Start command:** `npm start`
- **Health check path:** `/api/health`
- **Environment variables:** `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`

## Known limitations
- **No real-time collaboration:** saves are last-write-wins. If two people edit the same document at once, the later save overwrites the earlier one.
- **Accounts:** there is no registration or password reset; only the seeded accounts exist.
- **Sessions:** the JWT is stored in `localStorage` and can't be revoked before it expires (7 days).
- **Rate limiting:** the limit is kept in memory, per instance.
- **Import:** only content the editor supports survives. Tables, images and colors are dropped.
- **Shared database:** one Supabase database is used for both local and production, and the tests run against a real database, which makes them slow.
- **Bundle size:** the client ships as a single chunk of about 700 kB (222 kB gzipped).
- **Dependency audit:** `npm audit` reports 4 high-severity advisories from Prisma 6's own dependencies. Fixing them requires Prisma 7, which drops `directUrl`.
- **Free plan cold start:** the first request after idle takes about 1 minute.

## What I'd build next with 2-4 more hours
1. **Conflict detection:** optimistic concurrency, where a save sends `updatedAt` and gets a 409 with a "reload or overwrite" prompt. This is a cheap step before real-time editing (Yjs + Hocuspocus).
2. **CI:** GitHub Actions running the tests against a throwaway Postgres container, plus a separate database per environment.
3. **Bundle size:** code-split the editor route to shrink the first load.
4. **Export:** export a document to `.md` / `.docx`, the reverse of the import pipeline.
5. **Version history:** snapshots on save with restore, and/or simple comments.

## More docs
- [ARCHITECTURE.md](ARCHITECTURE.md): system design, access control, import pipeline and tradeoffs
- [AI_WORKFLOW.md](AI_WORKFLOW.md): how AI was used and how its output was verified
- [SUBMISSION.md](SUBMISSION.md): what's included, and status
- [AI_LOG.md](AI_LOG.md): step-by-step log of the build
