# Security

## RLS

Workspace, member, site, redirect, analytics event, and rollup access is enforced with Supabase RLS. UI visibility is not treated as authorization. Console routes verify Auth before rendering and verify workspace membership on the server.

Authenticated clients cannot append audit records. Direct updates use column-level grants to prevent tenant re-parenting and public-key replacement. Composite site/workspace foreign keys enforce tenant consistency for redirect and analytics rows.

## Logging

`@factory/observability` masks common secret fields before structured logs are emitted.

Masked keys include password, access token, refresh token, authorization, cookie, API secret, service role, and client secret.

## Headers

Control and site apps set baseline security headers:

- `Content-Security-Policy`
- `X-Content-Type-Options`
- `Referrer-Policy`
- `Permissions-Policy`

## Secret Handling

Server secrets must not use `NEXT_PUBLIC_*`. Service role and encryption keys must be configured in Vercel/Supabase secret stores only.

`site_public_key` is intentionally public identification, not authentication. Analytics ingestion also requires an allowed Origin, strict payload validation, bounded body/property sizes, duplicate protection, and database-backed rate limiting.
