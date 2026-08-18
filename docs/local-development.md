# Local Development

1. Install Node.js 22+, pnpm 10+, Docker, and Supabase CLI.
2. Copy `.env.example` to the appropriate local env files.
3. Start Supabase:

```bash
supabase start
pnpm db:reset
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
pnpm build
```

Supabase CLI was not vendored into this repository. Install it from Supabase before running database commands.
