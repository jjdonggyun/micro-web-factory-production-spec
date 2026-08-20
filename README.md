# Micro Web Factory

Production foundation for operating multiple Micro Web services from one Control Plane.

This repository includes Phase 0 foundation and Phase 1 Site Factory + Analytics: Control app shell, site template shell, Today's Color site app, Supabase schema/RLS, environment validation, logging/error boundaries, analytics ingestion, redirect tracking, rollups, tests, CI, and documentation.

## Architecture

- `apps/control`: Next.js App Router control plane for operators.
- `apps/site-template`: reference site shell for future Micro Webs such as Today's Color.
- `apps/site-todays-color`: first real reference site using the analytics SDK.
- `packages/config`: Zod environment validation.
- `packages/contracts`: shared domain contracts.
- `packages/db`: Supabase browser/server/admin client boundaries and database types.
- `packages/auth`: workspace role authorization helpers.
- `packages/observability`: structured logging, secret masking, typed errors.
- `packages/ui`: shared operational UI components.
- `packages/site-core`: common site runtime interfaces.
- `packages/analytics-client`: Phase 1-ready event schema boundary.
- `packages/analytics-server`: server-side analytics ingestion service boundary.

## Requirements

- Node.js 22+
- pnpm 10+
- Docker
- Supabase CLI for local database work

## Install

```bash
pnpm install
```

## Environment

Create one ignored root `.env.local` from `.env.example`. Local Next.js apps and CLI scripts load it from the monorepo root. Register the corresponding values separately in each Vercel project for staging and production. Never commit real secrets.

Server-only values include:

- `SUPABASE_SERVICE_ROLE_KEY`
- `CRON_SECRET`
- `SOCIAL_TOKEN_ENCRYPTION_KEY_V1`
- `SOCIAL_TOKEN_ACTIVE_KEY_VERSION`

Public browser values include:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_SITE_KEY`
- `NEXT_PUBLIC_CONTROL_API_URL`
- `NEXT_PUBLIC_SITE_URL`

`SUPABASE_SERVICE_ROLE_KEY` accepts the modern `sb_secret_*` key. The variable name is retained for compatibility with the architecture specification; it is server-only and must never enter a client bundle.

## Local Development

```bash
pnpm exec supabase start
pnpm db:reset
pnpm bootstrap:local -- --write-env
pnpm dev
```

Control runs on `http://localhost:3000`; Today's Color runs on `http://localhost:3001`. `bootstrap:local` creates or updates the Local Auth OWNER, workspace, membership, and site, then writes only ignored local environment values. It refuses non-local Supabase URLs.

## Create a Site

Generate a new deployable site application from the shared template:

```bash
pnpm create:site -- --slug=random-food --name="오늘 뭐 먹지"
```

The command only creates `apps/site-random-food` and its site config, env example, package metadata, and README. Database registration and deployment remain explicit Control Plane operations.

## Verify

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration
pnpm build
pnpm test:e2e
```

`test:integration` requires Local Supabase. Playwright starts the real Control and Today's Color servers and verifies Browser → API → Database, negative ingestion cases, redirect tracking, cron rollup, and operator login.

## Supabase

Schema changes live in `supabase/migrations`. Do not change production schema manually in the dashboard. Phase 0 creates workspaces, workspace members, sites, audit logs, enums, constraints, indexes, triggers, and RLS policies. Phase 1 adds redirect links, analytics events, daily rollups, rate-limit storage, and service-only maintenance functions. Modern secret keys still require explicit SQL privileges on SQL-created tables; the migrations grant only the server role and RLS-protected operator roles that need access.

## Deployment

- Vercel project: `apps/control`
- Vercel project per site app, starting from `apps/site-template`
- Staging and production must use separate Supabase projects.
- Preview deployments must not point at production Supabase.
- Production DB migrations use the protected `Production DB Migration` workflow.
