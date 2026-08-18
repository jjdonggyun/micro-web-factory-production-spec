# Operations

## Secrets

Secrets are configured in Supabase and Vercel, never committed to Git.

Required server secrets:

- `SUPABASE_SERVICE_ROLE_KEY`
- `CRON_SECRET`
- `SOCIAL_TOKEN_ENCRYPTION_KEY_V1`
- `SOCIAL_TOKEN_ACTIVE_KEY_VERSION`

## Health

Control app:

- `GET /api/health/live`: process liveness.
- `GET /api/health/ready`: env and lightweight database readiness.

Site template:

- `GET /api/health/live`: process liveness.

Today's Color:

- `GET /api/health/live`: process liveness.

## Analytics

- `POST /api/v1/events` ingests batched anonymous events.
- `GET /go/:slug` redirects and records redirect clicks.
- `POST /api/cron/analytics-rollup` requires `Authorization: Bearer $CRON_SECRET`.
- Raw analytics event retention is 90 days through `delete_expired_analytics_events`.

## Incidents

For publishing incidents in later phases, disable global publishing first using `PUBLISHING_GLOBAL_ENABLED=false`, then inspect audit logs and provider-specific job records. Phase 0 does not execute publishing workflows.

## Backups

Before production migrations, confirm Supabase backup/restore status and test restore procedures in staging. Encryption keys must be backed up outside Git; losing them makes encrypted social credentials unrecoverable.
