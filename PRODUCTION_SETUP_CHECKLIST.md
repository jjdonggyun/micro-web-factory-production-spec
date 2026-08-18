# Production Setup Checklist

## Accounts / Infrastructure

- [ ] GitHub repository created
- [ ] Vercel team/project for control app
- [ ] Vercel project for first site
- [ ] Supabase staging project
- [ ] Supabase production project
- [ ] Sentry project
- [ ] Root/control/go domains prepared

## Security

- [ ] Generate CRON_SECRET with cryptographically secure random bytes
- [ ] Generate 32-byte social token encryption key
- [ ] Store encryption key outside Git
- [ ] Configure Vercel production secrets
- [ ] Confirm service role key is server-only
- [ ] Confirm public signup disabled
- [ ] Create OWNER account
- [ ] Review RLS policies
- [ ] Run database security advisors

## Deployment Isolation

- [ ] Preview does not point to production Supabase
- [ ] Staging env configured
- [ ] Production env configured
- [ ] Production migrations protected
- [ ] Backup/restore procedure documented

## Social Providers

### X
- [ ] Developer app created
- [ ] OAuth redirect URI configured
- [ ] Required write permission approved/configured
- [ ] Test account connected
- [ ] Real post smoke test

### Instagram
- [ ] Meta app created
- [ ] Professional Instagram account prepared
- [ ] Content publish permission/scopes configured
- [ ] Redirect URI configured
- [ ] Test image publish

### TikTok
- [ ] TikTok developer app created
- [ ] Content Posting API added
- [ ] Required publish/upload scopes requested
- [ ] Domain/URL verification configured if using pull-from-URL
- [ ] Audit/public visibility status recorded in Control Plane
- [ ] Private/test publish verified before enabling automation

### YouTube
- [ ] Google Cloud project
- [ ] YouTube Data API enabled
- [ ] OAuth consent/config
- [ ] youtube upload scope configured
- [ ] API project verification/audit status known
- [ ] Test private upload completed

## First Site

- [ ] Site registered in Control Plane
- [ ] `allowed_origins` set exactly
- [ ] Site public key configured in Vercel
- [ ] Custom domain connected
- [ ] robots/sitemap/canonical verified
- [ ] analytics page_view observed
- [ ] tool_complete observed
- [ ] share_click observed
- [ ] redirect/UTM verified

## Publishing Safety

- [ ] Global publish kill-switch tested
- [ ] Site publish pause tested
- [ ] Social account pause tested
- [ ] MANUAL approval default confirmed
- [ ] Duplicate fingerprint test passes
- [ ] Job idempotency test passes
- [ ] Retry test passes
- [ ] Unknown-result scenario does not blindly repost

## Observability

- [ ] Sentry receiving server errors
- [ ] requestId in logs
- [ ] publishJobId correlation visible
- [ ] cron failure observable
- [ ] provider auth failure visible in console
- [ ] failed job alert configured

## Go-Live Gate

- [ ] `pnpm lint` passes
- [ ] `pnpm typecheck` passes
- [ ] `pnpm test` passes
- [ ] `pnpm build` passes
- [ ] Playwright critical path passes
- [ ] Production DB migration completed
- [ ] RLS manually spot-checked
- [ ] No secrets in repository history
- [ ] First production SNS post manually approved
- [ ] First analytics attribution verified end-to-end
