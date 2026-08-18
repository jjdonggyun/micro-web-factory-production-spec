# Architecture

Micro Web Factory separates the Control Plane from Site Plane apps.

The Control Plane owns operational metadata: workspaces, members, sites, audit logs, future content, publishing, and analytics controls. Site apps are independently deployed Next.js applications that use shared packages for SEO, analytics, configuration, and runtime contracts.

## Monorepo

```text
apps/
  control/
  site-template/
  site-todays-color/
packages/
  analytics-client/
  analytics-server/
  auth/
  config/
  contracts/
  db/
  observability/
  site-core/
  ui/
supabase/
  migrations/
  seed.sql
```

## Request Boundary

UI calls Server Actions or Route Handlers. Business logic belongs in services and repositories, not React components. Privileged Supabase access is server-only.

## Analytics Flow

```text
Site app
  -> @factory/analytics-client batching SDK
  -> POST /api/v1/events
  -> @factory/analytics-server validation
  -> Supabase service-role repository
  -> analytics_events
  -> POST /api/cron/analytics-rollup
  -> analytics_daily_rollups
```

The public site key is not a secret. It is accepted only with exact allowed origin validation, schema validation, event ID deduplication, payload limits, and rate limiting.

## Environment Strategy

- Local: Supabase local.
- Staging: staging Supabase project and staging Vercel environment.
- Production: production Supabase project and production Vercel environment.

Preview deployments must use preview or staging resources only.
