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

Create `.env.local` files from `.env.example` and register the same variables in Vercel for staging and production. Never commit real secrets.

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

## Local Development

```bash
supabase start
pnpm db:reset
pnpm dev
```

Control app runs on port `3000`; site template runs on port `3001`.
Today's Color runs on port `3002`.

## Create a Site

After creating an OWNER workspace, register a site record:

```bash
pnpm create:site --workspace-id <workspace_uuid> --name "Today's Color" --slug todays-color --origin https://color.example.com --repository-path apps/site-todays-color
```

The script prints the site public key and the public env values to set on the site deployment.

## Verify

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## Supabase

Schema changes live in `supabase/migrations`. Do not change production schema manually in the dashboard. Phase 0 creates workspaces, workspace members, sites, audit logs, enums, constraints, indexes, triggers, and RLS policies. Phase 1 adds redirect links, analytics events, daily rollups, rate-limit storage, and service-role-only maintenance functions.

## Deployment

- Vercel project: `apps/control`
- Vercel project per site app, starting from `apps/site-template`
- Staging and production must use separate Supabase projects.
- Preview deployments must not point at production Supabase.
- Production DB migrations use the protected `Production DB Migration` workflow.
