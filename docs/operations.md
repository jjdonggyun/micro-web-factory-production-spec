# Operations

## Secrets

Secrets are configured in Supabase and Vercel, never committed to Git.

Required server secrets:

- `SUPABASE_SERVICE_ROLE_KEY`
- `CRON_SECRET`
- `SOCIAL_TOKEN_ENCRYPTION_KEY_V1`
- `SOCIAL_TOKEN_ACTIVE_KEY_VERSION`

Local-only bootstrap credentials:

- `LOCAL_BOOTSTRAP_EMAIL`
- `LOCAL_BOOTSTRAP_PASSWORD`

Never configure the local bootstrap variables in staging or production.

## Health

Control app:

- `GET /api/health/live`: process liveness.
- `GET /api/health/ready`: env and lightweight database readiness.

Site template:

- `GET /api/health/live`: process liveness.

Today's Color:

- `GET /api/health/live`: process liveness.

## Analytics

- `POST /api/v1/events` ingests batched anonymous events using `X-Site-Key`, exact Origin validation, a 64 KiB body limit, schema validation, event deduplication, and a distributed database rate limit.
- `GET /go/:slug` redirects and records redirect clicks.
- `POST /api/cron/analytics-rollup` requires `Authorization: Bearer $CRON_SECRET`.
- Raw analytics event retention is 90 days through `delete_expired_analytics_events`.

Run `pnpm test:integration` after Local Supabase is bootstrapped. Run `pnpm test:e2e` to exercise the two real Next.js servers against the Local database.

## Incidents

For publishing incidents in later phases, disable global publishing first using `PUBLISHING_GLOBAL_ENABLED=false`, then inspect audit logs and provider-specific job records. Phase 0 does not execute publishing workflows.

## Backups

Before production migrations, confirm Supabase backup/restore status and test restore procedures in staging. Encryption keys must be backed up outside Git; losing them makes encrypted social credentials unrecoverable.
