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
