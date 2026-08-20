# Architecture Decisions

## ADR-0001: Phase 0 Schema Scope

Phase 0 implements only `workspaces`, `workspace_members`, `sites`, and `audit_logs`. Later tables from the master specification are intentionally deferred to keep migration review small and reduce production blast radius.

## ADR-0002: Supabase Client Separation

Browser, server, and admin clients are exposed through separate factory functions in `@factory/db`. Service role usage requires explicit server-only input and is never hidden behind a public helper.

## ADR-0003: Public Signup Disabled

Public signup is disabled in local Supabase config and the UI provides no public signup form. OWNER bootstrap is an operational setup step until the invite flow is implemented.

## ADR-0004: Latest Libraries Not Chosen Blindly

The npm registry currently exposes newer major versions for some tools. Phase 0 pins stable compatible versions: Next.js 15, React 19, TypeScript 5, pnpm 10, and Turborepo 2.

## ADR-0005: Public Analytics Uses Server-Side Validation

The site public key is intentionally public. It is not used as a secret. The Control Plane accepts analytics only after exact origin validation, payload validation, per-site rate limiting, and database-level event deduplication.

## ADR-0006: Supabase Data API Grants Are Explicit

Supabase is changing default table exposure behavior. Migrations explicitly grant authenticated access for RLS-protected operator tables and keep public ingestion behind server route handlers that use service-role access.

## ADR-0007: Modern Supabase Keys Keep Stable Environment Names

The browser uses the modern `sb_publishable_*` value through `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. The backend uses the modern `sb_secret_*` value through the specification-compatible `SUPABASE_SERVICE_ROLE_KEY` name. The value, usage boundary, and bundle exposure determine security; renaming the variable alone does not.

## ADR-0008: Local Bootstrap Is a Refusing CLI

OWNER bootstrap is implemented only as a server-side CLI. It requires `APP_ENV=local`, verifies a localhost Supabase URL, creates Auth/workspace/membership/site records idempotently, and never exposes an HTTP bootstrap endpoint.

## ADR-0009: Phase 1 Tenant Integrity Is Enforced in PostgreSQL

Redirect and analytics records use composite `(site_id, workspace_id)` foreign keys. RLS controls row access, while column privileges prevent authenticated clients from changing tenant identity fields or public site keys directly.
