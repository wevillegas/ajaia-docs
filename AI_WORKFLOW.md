# AI workflow

This summary is based on [AI_LOG.md](AI_LOG.md), which records every step with what the AI generated and my own review.

## Tools
- **Claude Code** built the app step by step. The project rules in `CLAUDE.md` required it to stop after each step for my confirmation and to log every step in `AI_LOG.md`.
- **ui-ux-pro-max skill** proposed the design tokens (palette, type, radius, borders) for the visual redesign (step 3b).
- **impeccable skill:**
  - In step 3b it applied the tokens to every page, then ran a critique and its design detector.
  - In step 6b it did the responsive pass.
- **Playwright** drove the app for browser walkthroughs, screenshots and responsive checks. **curl** checked the API, and **Vitest + supertest** run the automated tests.

## Where AI sped things up
- **Scaffolding:** the monorepo, Prisma schema and seed, and a full REST API with Zod validation and a central error handler, each in one step.
- **Import pipeline:** a working `.txt` / `.md` / `.docx` pipeline (convert, sanitize, TipTap JSON) plus sample files.
- **Tests:** a self-contained test suite against the real database, with its own users and full cleanup.
- **Deployment:** the deploy config and a clean production build on Node 22.
- **Verification:** repetitive work such as running 44 API checks and walkthroughs at 4 screen widths took minutes instead of hours.

## AI output I changed or rejected
- **Design:** I rejected the skill's teal + orange palette and Bodoni font. Two loud accents didn't feel serious, and Bodoni is poor for long-form reading. I kept ink blue `#1F3A5F` with Newsreader and Inter.
- **Env file:** `server/.env.example` had been renamed to `.env` instead of copied. I had it recreated with placeholders only, and confirmed `.env` is git-ignored.
- **Render crash:** I caught that `process.loadEnvFile()` would crash on Render, where there is no `.env` file, and had it made conditional.
- **Test expectation:** in the step 2 API checks, one failure was a wrong expectation, not a bug: an editor removing a share must get 403, not 404. I agreed to fix the test.
- **Responsive approach:** when I tested the live deploy on mobile, the layout overflowed. I asked for real fixes to the overflowing elements instead of just hiding `overflow-x` globally.
- **Toolbar wrapping:** I asked for the toolbar to wrap instead of scrolling, so the numbered-list button is never cut off on narrow screens. [TODO: confirm. My 6b review line still says "the toolbar wraps into two rows so no button gets cut off".]
- **Deferred items:** I deferred login rate limiting at first and documented it as a limitation. It was added in step 7.
- **Accepted with tradeoffs:** I accepted the Prisma 6 pin (v7 drops `directUrl`) and kept native `<dialog>` and `confirm()` for speed. I also accepted one shared database for local and production, documented as a tradeoff.

## How I verified correctness, UX and reliability
- **Access control:**
  - I reviewed that every document route goes through `getDocumentAccess`, and that no access returns 404 so a document's existence isn't revealed.
  - I checked the results table case by case: owner, editor, viewer and no access.
- **Automated tests:**
  - The API tests (15 as of step 7) cover all roles, validation, 401, rate limiting, health and import.
  - I asked for proof that the tests catch regressions. **Disabling the viewer rule on purpose made exactly that test fail.**
  - I also confirmed the database counts were unchanged after a run.
- **Manual testing:**
  - I tested the full flow in the browser: Alice creates and formats, a reload keeps the formatting, and she shares with Bob as viewer and Carol as editor.
  - I imported the three samples myself.
  - I reviewed the redesign page by page.
  - I checked the responsive fixes on my phone and at 360, 390 and 768px.
- **Playwright walkthroughs:** these found two real bugs that were fixed. Toolbar clicks stole focus from the editor (fixed with `preventDefault` on mousedown), and the share picker was cleared mid-selection.
  - Walkthroughs were re-run after every UI change (28/28 after the redesign).
  - Overflow checks covered 8 views at 4 widths, with the CSS safety net disabled so it couldn't hide bugs.
- **Security:**
  - An XSS payload (`<script>`, `onclick`, `onerror`, `javascript:` links) is stripped to plain text, and that is covered by a test.
  - I verified that HTML is sanitized on the server before it becomes TipTap JSON, so the database never stores raw HTML.
- **Diff reviews:** for the redesign and responsive steps, I checked that the diff only touched markup and styles, with no handler, API or state changes.
- **Dependencies:** I reviewed `npm audit`. The 4 high-severity advisories come from Prisma 6's own dependencies (they predate the import dependencies), and they are documented.
