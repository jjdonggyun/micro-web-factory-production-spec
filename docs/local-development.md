# Local Development

1. Install Node.js 22+, pnpm 10+, Docker, and Supabase CLI.
2. Copy `.env.example` to root `.env.local`. The file is ignored by Git and is loaded by both Next.js apps.
3. Start Supabase:

```bash
pnpm exec supabase start
pnpm db:reset
pnpm bootstrap:local -- --write-env
```

4. Run apps:

```bash
pnpm dev
```

5. Verify:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration
pnpm build
pnpm test:e2e
```

The Supabase CLI is pinned as a root development dependency. `bootstrap:local` never calls a production endpoint, generates a local password when one is absent, stores it only in ignored `.env.local`, and prints no password or server secret.

The Local CLI's modern `PUBLISHABLE_KEY` maps to `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Its modern `SECRET_KEY` maps to the server-only `SUPABASE_SERVICE_ROLE_KEY` compatibility name.

Local Supabase Logflare/Vector is disabled because it is not part of product analytics and requires a separately exposed Docker daemon on Windows. Phase 1 analytics remains fully available through `analytics_events`, rollup RPCs, and the Control dashboard.
