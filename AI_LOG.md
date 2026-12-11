# AI Log

## 1. Project setup and database (2026-12-11 19:40)
- Prompt: Scaffold the TS monorepo (client/server), Prisma schema (User/Document/DocumentShare), an idempotent seed and db scripts.
- Generated: root package.json (npm workspaces + concurrently), .gitignore, server/{package.json,tsconfig.json,.env.example,prisma/schema.prisma,prisma/seed.ts,src/index.ts stub}, client/{package.json,tsconfig.json,vite.config.ts,index.html,src/main.tsx,src/index.css}.
- Decisions/tradeoffs: Prisma pinned to v6 because v7 drops `directUrl` from the schema; bcryptjs (pure JS, same hashes) instead of native bcrypt to avoid node-gyp on Windows/Node 26.
- Things I should verify: Ran migrate `init`, seed (x2, idempotent), dev and prod start against Supabase: all OK. Check the doc renders once the TipTap editor exists.
- My review: Checked the schema against the data model (single owner, unique doc+user share, cascade delete on documents). Accepted the Prisma 6 pin and the bcryptjs swap. Caught that server/.env.example had been renamed to .env instead of copied; had it recreated with placeholders only and confirmed .env is git-ignored. Verified in Supabase that the seed is idempotent (3 users, 1 doc, no duplicates).
