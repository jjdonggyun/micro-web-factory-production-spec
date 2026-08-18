# Security

## RLS

Workspace, member, site, and audit log access is enforced with Supabase RLS. UI visibility is not treated as authorization.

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
