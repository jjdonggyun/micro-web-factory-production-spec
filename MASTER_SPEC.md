# Micro Web Factory — Production Architecture & Implementation Specification

> 문서 버전: 1.0
> 기준일: 2026-08-17
> 목적: 여러 개의 소형 웹 서비스를 빠르게 출시하고, 공통 마케팅·SNS 게시·유입 분석·수익 분석을 자동화하는 실제 운영용 플랫폼을 구축한다.
> 대상 독자: Codex/개발 에이전트, 백엔드/프론트엔드 개발자, 운영자

---

## 0. 문서 사용 방법

이 문서는 “프로토타입”이 아니라 실제 서비스 운영을 전제로 한다. Codex는 이 문서의 요구사항을 임의로 축소하거나 데모 코드로 대체하지 않는다.

구현 우선순위는 다음 원칙을 따른다.

1. 보안/데이터 무결성
2. 장애 복구 가능성
3. 운영 가시성
4. 사이트 추가 비용 최소화
5. 자동화
6. UI 편의성

모든 기능을 한 번에 만들지 않는다. `Phase 0 → 1 → 2 → 3 → 4` 순서로 구현하며 각 Phase가 독립적으로 배포 가능해야 한다.

---

# 1. 제품 정의

## 1.1 제품 코드명

`micro-web-factory`

## 1.2 비전

소형 웹서비스 하나의 성공 여부에 의존하지 않고, 아이디어를 빠르게 출시·측정·마케팅·폐기 또는 확장할 수 있는 “Micro Web Portfolio Operating System”을 구축한다.

플랫폼은 아래 사이클을 지원한다.

```text
Idea
  ↓
Create Site
  ↓
Deploy
  ↓
Generate Content
  ↓
Review / Validate
  ↓
Schedule
  ↓
Publish to SNS
  ↓
Track Click / Usage / Revenue
  ↓
Compare Performance
  ↓
Scale / Iterate / Kill
```

## 1.3 핵심 목표

- 신규 사이트를 추가할 때 인증/분석/SEO/UTM/SNS/대시보드를 다시 만들지 않는다.
- 사이트별 코드는 “핵심 기능”에 집중한다.
- SNS 게시 로직은 Provider Adapter로 분리한다.
- 모든 비동기 작업은 재시도·멱등성·이력 추적이 가능해야 한다.
- 사이트/콘텐츠/SNS 계정/캠페인/수익 데이터를 하나의 Control Plane에서 관리한다.
- AI가 생성하더라도 무제한 자동 게시하지 않는다.
- 모든 주요 작업은 감사 로그를 남긴다.

## 1.4 V1 비목표

다음은 V1에서 구현하지 않는다.

- 고객이 직접 가입하는 외부 SaaS 판매 기능
- 사용자별 요금제/Stripe Billing
- 완전한 노코드 사이트 빌더
- SNS 댓글/DM 자동 응답
- 봇 기반 브라우저 로그인 자동화
- 무제한 AI 영상 생성
- 모든 SNS 플랫폼 동시 지원
- 고급 attribution 모델
- 실시간 데이터웨어하우스

단, 데이터 모델은 향후 SaaS 전환이 가능하도록 `workspace_id` 기반 멀티테넌시를 기본으로 한다.

---

# 2. 기술 스택

## 2.1 Core

- Monorepo: Turborepo
- Package manager: pnpm, lockfile 필수 커밋
- Language: TypeScript 5+
- Web framework: Next.js App Router
- React: Next.js가 요구하는 안정 버전 사용
- Runtime: Node.js LTS 계열
- Schema validation: Zod
- Styling: Tailwind CSS + shadcn/ui
- Database/Auth/Storage: Supabase
- Hosting: Vercel
- Durable orchestration: Vercel Workflow DevKit
- Scheduled dispatch: Vercel Cron
- Error monitoring: Sentry
- E2E: Playwright
- Unit/Integration: Vitest

패키지는 구현 시점의 최신 안정 버전을 설치하되 `package.json`과 `pnpm-lock.yaml`에 고정한다. `latest` 문자열을 production dependency로 남기지 않는다.

## 2.2 Storage

V1 기본은 Supabase Storage.

Storage abstraction을 만들어 향후 S3/R2로 교체 가능하게 한다.

```ts
export interface AssetStorage {
  put(input: PutAssetInput): Promise<StoredAsset>;
  remove(key: string): Promise<void>;
  createPublicUrl(key: string): string;
  createSignedUrl(key: string, expiresInSeconds: number): Promise<string>;
}
```

## 2.3 AI

AI는 provider abstraction을 사용한다.

```ts
export interface TextGenerationProvider {
  generateStructured<T>(input: GenerateInput<T>): Promise<T>;
}
```

V1에서는 하나의 실제 provider를 구현하고 나머지는 인터페이스만 유지한다.

AI 출력은 반드시 Zod schema validation을 통과한 뒤 저장한다.

---

# 3. 시스템 아키텍처

## 3.1 Logical Architecture

```text
                         ┌──────────────────────────┐
                         │      Control Console     │
                         │  console.factory.tld     │
                         └────────────┬─────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────┐
│                    Control Plane API                         │
│                                                             │
│ Auth / Sites / Content / Campaign / Social / Analytics     │
│ Redirect / Webhook / Cron / Workflow dispatch              │
└───────────────┬────────────────────┬────────────────────────┘
                │                    │
                ▼                    ▼
        ┌───────────────┐    ┌───────────────────────┐
        │   Supabase    │    │ Vercel Workflow      │
        │ Postgres/Auth │    │ durable orchestration│
        │ Storage       │    └───────────┬───────────┘
        └───────┬───────┘                │
                │                        ▼
                │               ┌─────────────────────┐
                │               │ Social Providers    │
                │               │ X / Instagram      │
                │               │ TikTok / YouTube   │
                │               └─────────────────────┘
                │
                ▼
┌─────────────────────────────────────────────────────────────┐
│                       Site Plane                             │
│                                                             │
│ Site A       Site B        Site C        Site N             │
│ Next.js      Next.js       Next.js       Next.js            │
│                                                             │
│ Shared: @factory/site-core / analytics / seo / ui           │
└─────────────────────────────────────────────────────────────┘
```

## 3.2 Control Plane과 Site Plane 분리 이유

Control Plane은 사이트 운영 메타데이터와 마케팅을 관리한다.
Site Plane은 실제 방문자에게 기능을 제공한다.

사이트 하나가 장애 나도 다른 사이트와 Control Plane에 영향을 주지 않아야 한다.

## 3.3 Deployment Unit

각 `apps/site-*`는 독립 Vercel Project로 배포한다.

Control Plane은 별도 Vercel Project다.

예:

```text
apps/control                 -> control project
apps/site-todays-color       -> todays-color project
apps/site-random-food        -> random-food project
```

---

# 4. Monorepo 구조

```text
micro-web-factory/
├─ apps/
│  ├─ control/
│  │  ├─ src/app/
│  │  │  ├─ (auth)/
│  │  │  ├─ (console)/
│  │  │  │  ├─ dashboard/
│  │  │  │  ├─ sites/
│  │  │  │  ├─ content/
│  │  │  │  ├─ campaigns/
│  │  │  │  ├─ calendar/
│  │  │  │  ├─ social/
│  │  │  │  ├─ analytics/
│  │  │  │  ├─ revenue/
│  │  │  │  └─ settings/
│  │  │  └─ api/
│  │  │     ├─ v1/
│  │  │     │  ├─ events/
│  │  │     │  ├─ redirect/
│  │  │     │  └─ public-config/
│  │  │     ├─ oauth/
│  │  │     ├─ webhooks/
│  │  │     └─ cron/
│  │  └─ src/workflows/
│  │
│  ├─ site-template/
│  │  └─ src/app/
│  │
│  ├─ site-todays-color/
│  └─ site-<next-site>/
│
├─ packages/
│  ├─ config/
│  ├─ ui/
│  ├─ auth/
│  ├─ db/
│  ├─ contracts/
│  ├─ site-core/
│  ├─ analytics-client/
│  ├─ analytics-server/
│  ├─ seo/
│  ├─ marketing-core/
│  ├─ social-core/
│  ├─ social-x/
│  ├─ social-instagram/
│  ├─ social-tiktok/
│  ├─ social-youtube/
│  ├─ storage/
│  ├─ media-renderer/
│  ├─ ai/
│  ├─ crypto/
│  └─ observability/
│
├─ supabase/
│  ├─ migrations/
│  ├─ seed.sql
│  └─ config.toml
│
├─ scripts/
│  ├─ create-site.ts
│  ├─ verify-env.ts
│  ├─ seed-dev.ts
│  └─ health-check.ts
│
├─ docs/
│  ├─ architecture.md
│  ├─ operations.md
│  ├─ social-provider-setup.md
│  └─ incident-runbook.md
│
├─ .github/workflows/
│  ├─ ci.yml
│  └─ db-migrate.yml
│
├─ turbo.json
├─ pnpm-workspace.yaml
├─ package.json
└─ pnpm-lock.yaml
```

---

# 5. Domain Model

모든 business table은 UUID PK를 사용한다.
Timestamp는 `timestamptz`를 사용하고 DB 저장은 UTC로 한다.
UI에서 사용자 timezone으로 변환한다.

## 5.1 주요 상태 enum

```text
workspace_role:
OWNER | ADMIN | EDITOR | VIEWER

site_status:
DRAFT | ACTIVE | PAUSED | ARCHIVED

social_provider:
X | INSTAGRAM | TIKTOK | YOUTUBE

social_account_status:
DISCONNECTED | CONNECTING | CONNECTED | REVIEW_REQUIRED | ACTIVE | DEGRADED | REVOKED

content_status:
DRAFT | GENERATED | VALIDATION_FAILED | READY_FOR_REVIEW | APPROVED | SCHEDULED | PUBLISHING | PARTIALLY_PUBLISHED | PUBLISHED | FAILED | ARCHIVED

approval_policy:
MANUAL | AUTO_TEMPLATE_ONLY | AUTO_ALL_VALIDATED

publish_job_status:
PENDING | CLAIMED | RUNNING | WAITING_PROVIDER | SUCCEEDED | RETRY_SCHEDULED | FAILED | CANCELLED

asset_type:
IMAGE | VIDEO | AUDIO | DOCUMENT

campaign_status:
DRAFT | ACTIVE | PAUSED | COMPLETED | ARCHIVED
```

## 5.2 workspaces

```text
id uuid pk
name text not null
slug text unique not null
owner_user_id uuid not null
created_at timestamptz not null
updated_at timestamptz not null
```

## 5.3 workspace_members

```text
workspace_id uuid fk
user_id uuid fk auth.users
role workspace_role
created_at timestamptz
primary key(workspace_id, user_id)
```

## 5.4 sites

```text
id uuid pk
workspace_id uuid not null
name text not null
slug text not null
domain text
category text
locale text not null default 'ko-KR'
timezone text not null default 'Asia/Tokyo'
status site_status not null
site_public_key text unique not null
allowed_origins text[] not null default '{}'
repository_path text
vercel_project_id text
analytics_enabled boolean not null default true
marketing_enabled boolean not null default false
metadata jsonb not null default '{}'
created_at timestamptz
updated_at timestamptz
unique(workspace_id, slug)
```

`site_public_key`는 공개 이벤트 ingestion 식별자이며 secret으로 취급하지 않는다.
보안은 `allowed_origins`, payload validation, rate limit로 보완한다.

## 5.5 site_secrets

민감 정보는 별도 테이블에 두고 브라우저 권한을 주지 않는다.

```text
id uuid pk
site_id uuid unique not null
key_version integer not null
ciphertext text not null
iv text not null
auth_tag text not null
created_at timestamptz
updated_at timestamptz
```

## 5.6 campaigns

```text
id uuid pk
workspace_id uuid not null
site_id uuid not null
name text not null
description text
goal text
status campaign_status not null
start_at timestamptz
end_at timestamptz
budget_amount numeric(14,2)
budget_currency char(3)
metadata jsonb default '{}'
created_at timestamptz
updated_at timestamptz
```

## 5.7 content_templates

```text
id uuid pk
workspace_id uuid not null
site_id uuid not null
name text not null
content_type text not null
provider social_provider nullable
prompt_template text not null
caption_rules jsonb not null default '{}'
render_template_key text
weight integer not null default 100
auto_publish_allowed boolean not null default false
active boolean not null default true
version integer not null default 1
created_at timestamptz
updated_at timestamptz
```

`auto_publish_allowed=true`인 template만 `AUTO_TEMPLATE_ONLY` 정책에서 자동 승인 대상이다.

## 5.8 contents

```text
id uuid pk
workspace_id uuid not null
site_id uuid not null
campaign_id uuid nullable
content_template_id uuid nullable
content_type text not null
status content_status not null
title text
body text
cta_text text
target_url text
source_payload jsonb not null default '{}'
generated_payload jsonb not null default '{}'
validation_result jsonb not null default '{}'
created_by uuid nullable
approved_by uuid nullable
approved_at timestamptz nullable
created_at timestamptz
updated_at timestamptz
```

## 5.9 content_variants

플랫폼별 caption과 metadata를 분리한다.

```text
id uuid pk
content_id uuid not null
provider social_provider not null
caption text
title text
description text
hashtags text[] default '{}'
link_url text
provider_metadata jsonb default '{}'
created_at timestamptz
updated_at timestamptz
unique(content_id, provider)
```

## 5.10 assets

```text
id uuid pk
workspace_id uuid not null
site_id uuid not null
content_id uuid nullable
asset_type asset_type not null
storage_provider text not null
bucket text not null
object_key text not null
public_url text
mime_type text not null
size_bytes bigint not null
width integer
height integer
duration_ms integer
sha256 text not null
metadata jsonb default '{}'
created_at timestamptz
unique(bucket, object_key)
```

## 5.11 social_accounts

```text
id uuid pk
workspace_id uuid not null
site_id uuid nullable
provider social_provider not null
provider_account_id text not null
provider_username text
status social_account_status not null
scopes text[] default '{}'
capabilities jsonb not null default '{}'
token_expires_at timestamptz
last_verified_at timestamptz
last_error_code text
last_error_message text
metadata jsonb default '{}'
created_at timestamptz
updated_at timestamptz
unique(workspace_id, provider, provider_account_id)
```

## 5.12 social_credentials

브라우저 조회 금지.
access token/refresh token은 AES-256-GCM으로 애플리케이션 레벨 암호화한다.

```text
id uuid pk
social_account_id uuid unique not null
key_version integer not null
access_token_ciphertext text
refresh_token_ciphertext text
iv text not null
auth_tag text not null
created_at timestamptz
updated_at timestamptz
```

실제 구현은 access/refresh token 각각 독립 nonce/iv를 사용하는 구조가 더 안전하므로 JSON envelope 대신 컬럼을 더 분리해도 된다.

## 5.13 publish_schedules

```text
id uuid pk
workspace_id uuid not null
site_id uuid not null
social_account_id uuid not null
name text not null
timezone text not null
rrule text nullable
next_run_at timestamptz nullable
approval_policy approval_policy not null default 'MANUAL'
active boolean not null default true
metadata jsonb default '{}'
created_at timestamptz
updated_at timestamptz
```

## 5.14 publish_jobs

```text
id uuid pk
workspace_id uuid not null
site_id uuid not null
content_id uuid not null
content_variant_id uuid not null
social_account_id uuid not null
provider social_provider not null
scheduled_at timestamptz not null
status publish_job_status not null default 'PENDING'
priority smallint not null default 100
attempt_count integer not null default 0
max_attempts integer not null default 5
next_attempt_at timestamptz
claimed_at timestamptz
started_at timestamptz
finished_at timestamptz
workflow_run_id text
idempotency_key text not null
external_post_id text
external_post_url text
provider_request_id text
last_error_class text
last_error_code text
last_error_message text
metadata jsonb default '{}'
created_at timestamptz
updated_at timestamptz
unique(provider, social_account_id, idempotency_key)
```

## 5.15 publish_attempts

```text
id uuid pk
publish_job_id uuid not null
attempt_no integer not null
started_at timestamptz not null
finished_at timestamptz
outcome text
http_status integer
provider_error_code text
provider_error_message text
request_fingerprint text
response_excerpt text
created_at timestamptz
unique(publish_job_id, attempt_no)
```

토큰, authorization header, secret, 원본 provider response의 민감 필드는 절대 저장하지 않는다.

## 5.16 redirect_links

```text
id uuid pk
workspace_id uuid not null
site_id uuid not null
content_id uuid nullable
campaign_id uuid nullable
slug text unique not null
target_url text not null
utm_source text
utm_medium text
utm_campaign text
utm_content text
active boolean not null default true
expires_at timestamptz
created_at timestamptz
```

## 5.17 analytics_events

Raw event는 장기보관 목적이 아니다.

```text
id uuid pk
workspace_id uuid not null
site_id uuid not null
session_id text
anonymous_id text
event_name text not null
occurred_at timestamptz not null
received_at timestamptz not null
page_url text
referrer text
utm_source text
utm_medium text
utm_campaign text
utm_content text
redirect_slug text
device_type text
country_code char(2)
properties jsonb default '{}'
```

PII 최소화 원칙:
- IP 원문 저장 금지. 필요 시 서버에서 국가/레이트리밋 판단 후 폐기.
- user-agent 전체 문자열 장기 저장 금지.
- email/name/phone을 analytics properties에 넣지 않는다.

V1 raw retention: 90일.
Rollup은 무기한 저장.

## 5.18 analytics_daily_rollups

```text
workspace_id uuid
site_id uuid
date date
dimension_type text
dimension_value text
visitors bigint
sessions bigint
pageviews bigint
completions bigint
shares bigint
outbound_clicks bigint
revenue numeric(14,2)
created_at timestamptz
updated_at timestamptz
primary key(site_id, date, dimension_type, dimension_value)
```

## 5.19 revenue_events

```text
id uuid pk
workspace_id uuid not null
site_id uuid not null
occurred_at timestamptz not null
source text not null
amount numeric(14,2) not null
currency char(3) not null
external_reference text
properties jsonb default '{}'
created_at timestamptz
```

## 5.20 audit_logs

```text
id uuid pk
workspace_id uuid not null
actor_type text not null
actor_user_id uuid nullable
action text not null
entity_type text not null
entity_id uuid nullable
request_id text
ip_hash text
metadata jsonb default '{}'
created_at timestamptz not null
```

---

# 6. 필수 인덱스

최소 다음 인덱스를 생성한다.

```sql
create index idx_sites_workspace on sites(workspace_id, status);
create index idx_contents_site_status_created on contents(site_id, status, created_at desc);
create index idx_publish_jobs_due on publish_jobs(status, scheduled_at, next_attempt_at)
  where status in ('PENDING', 'RETRY_SCHEDULED');
create index idx_publish_jobs_account on publish_jobs(social_account_id, scheduled_at desc);
create index idx_publish_attempts_job on publish_attempts(publish_job_id, attempt_no desc);
create index idx_analytics_events_site_time on analytics_events(site_id, occurred_at desc);
create index idx_analytics_events_campaign on analytics_events(site_id, utm_campaign, occurred_at desc);
create index idx_redirect_links_slug on redirect_links(slug) where active = true;
create index idx_audit_workspace_time on audit_logs(workspace_id, created_at desc);
```

대시보드 쿼리를 추가할 때 `EXPLAIN ANALYZE`로 검증하고 필요한 index를 추가한다.

---

# 7. Supabase 보안 정책

## 7.1 기본 원칙

- 브라우저에 `service_role`/secret key 노출 금지.
- public/exposed table에는 RLS 필수.
- `user_metadata`를 권한 판단에 사용 금지.
- workspace membership을 권한 기준으로 사용한다.
- 민감 token table은 authenticated/anon 직접 접근을 차단한다.
- 모든 write는 server action 또는 route handler를 통한다.

## 7.2 권한 Helper

서버 코드에서 공통 함수를 둔다.

```ts
requireUser()
requireWorkspaceMember(workspaceId)
requireWorkspaceRole(workspaceId, ['OWNER', 'ADMIN'])
requireSiteAccess(siteId)
```

UI에서 버튼을 숨기는 것과 서버 권한 검증을 별개로 한다.

## 7.3 RLS 정책 예시

`sites` SELECT:

```sql
exists (
  select 1
  from workspace_members wm
  where wm.workspace_id = sites.workspace_id
    and wm.user_id = auth.uid()
)
```

UPDATE/DELETE는 ADMIN/OWNER만 허용한다.

`social_credentials`는 authenticated/anon grant를 하지 않는다.

## 7.4 Encryption

환경변수:

```text
SOCIAL_TOKEN_ENCRYPTION_KEY_V1=<base64 32-byte key>
SOCIAL_TOKEN_ACTIVE_KEY_VERSION=1
```

AES-256-GCM 사용.

암호화 envelope:

```ts
interface EncryptedSecret {
  version: number;
  algorithm: 'AES-256-GCM';
  iv: string;
  ciphertext: string;
  authTag: string;
}
```

키 rotation을 위해 `key_version` 필수.

---

# 8. 인증 및 Console Access

## 8.1 V1

- Supabase Auth 사용
- 회원가입 공개 금지
- OWNER 계정만 seed 또는 invite로 생성
- email/password 또는 magic-link 중 하나를 일관되게 사용
- production에서는 MFA 도입 가능 구조 유지

## 8.2 Session

Next.js SSR 방식으로 세션 처리.

보호 라우트는 서버에서 user를 확인한다.
클라이언트가 전달한 user id/workspace id를 신뢰하지 않는다.

---

# 9. Site SDK / Site Template

신규 Micro Site는 공통 SDK를 사용한다.

## 9.1 site.config.ts

각 사이트 root에 필수.

```ts
import { defineSite } from '@factory/site-core';

export default defineSite({
  slug: 'todays-color',
  name: '오늘의 색',
  defaultLocale: 'ko-KR',
  timezone: 'Asia/Tokyo',
  category: 'fun',
  seo: {
    title: '오늘의 색',
    description: '오늘 나에게 어울리는 색을 확인해보세요.',
  },
  analytics: {
    enabled: true,
  },
  sharing: {
    enabled: true,
  },
});
```

## 9.2 공통 이벤트

모든 사이트가 아래 이벤트 이름을 사용한다.

```text
page_view
session_start
tool_start
tool_complete
result_view
share_click
outbound_click
ad_impression
affiliate_click
purchase
error
```

사이트 특화 이벤트는 `custom.<name>` 규칙.

## 9.3 analytics client

```ts
track('tool_complete', {
  resultType: 'mint',
});
```

Client SDK는 batching한다.

- 최대 10개 이벤트 또는 5초
- `sendBeacon` 지원
- 실패는 사용자 기능을 막지 않음
- payload 최대 크기 제한

## 9.4 Public Event API

```http
POST /api/v1/events
Content-Type: application/json
X-Site-Key: <site_public_key>
Origin: https://site-domain.example
```

Request:

```json
{
  "events": [
    {
      "eventId": "uuid",
      "eventName": "tool_complete",
      "occurredAt": "ISO8601",
      "sessionId": "opaque-id",
      "anonymousId": "opaque-id",
      "pageUrl": "https://...",
      "properties": {}
    }
  ]
}
```

Response:

```json
{
  "accepted": 1,
  "rejected": 0
}
```

검증:

- site key 존재
- site ACTIVE
- Origin이 `allowed_origins`에 포함
- batch size <= 20
- timestamp가 비정상적으로 오래되거나 미래면 reject
- properties JSON byte limit
- rate limit
- eventId duplicate는 무시

## 9.5 신규 사이트 생성 CLI

```bash
pnpm create:site --slug=random-food --name="오늘 뭐 먹지"
```

스크립트는:

1. `apps/site-template` 복제
2. package name 변경
3. `site.config.ts` 생성
4. env example 생성
5. README 생성
6. workspace config 등록

DB `sites` row 생성/production deployment는 자동으로 하지 않는다.

---

# 10. SEO 설계

각 사이트는 최소 다음을 구현한다.

- `generateMetadata`
- canonical URL
- title/description
- OpenGraph/Twitter metadata
- `robots.ts`
- `sitemap.ts`
- favicon/app icons
- structured data가 적합한 서비스만 JSON-LD
- 결과 페이지의 index 정책 명시

동적 결과가 무한히 생기는 서비스는 결과마다 index하지 않는다.
Thin content 대량 생성 금지.

OG Image는 `next/og` 또는 공통 renderer 사용.

---

# 11. Content Generation Pipeline

## 11.1 상태 흐름

```text
DRAFT
 ↓ generate
GENERATED
 ↓ validate
READY_FOR_REVIEW ── reject/edit ──> DRAFT
 ↓ approve
APPROVED
 ↓ schedule
SCHEDULED
 ↓ due
PUBLISHING
 ↓
PUBLISHED / PARTIALLY_PUBLISHED / FAILED
```

Validation 실패:

```text
GENERATED
 ↓
VALIDATION_FAILED
```

## 11.2 생성 입력

AI에게 다음 context만 전달한다.

```ts
interface ContentGenerationContext {
  site: {
    name: string;
    category: string;
    locale: string;
    brandVoice: string;
  };
  template: {
    contentType: string;
    promptTemplate: string;
    rules: Record<string, unknown>;
  };
  campaign?: {
    name: string;
    goal?: string;
  };
  sourcePayload: Record<string, unknown>;
  targetProviders: SocialProvider[];
}
```

## 11.3 생성 출력

```ts
const GeneratedContentSchema = z.object({
  masterTitle: z.string().max(200),
  masterBody: z.string().max(5000),
  cta: z.string().max(200).optional(),
  variants: z.array(z.object({
    provider: SocialProviderSchema,
    caption: z.string(),
    hashtags: z.array(z.string()).max(10),
    title: z.string().optional(),
    description: z.string().optional(),
  })),
});
```

## 11.4 Validation Layer

필수 검사:

- empty/length
- URL validity
- banned words
- 금지된 과장 문구
- 개인정보 포함 가능성
- 동일 사이트 최근 N개와 높은 중복도
- hashtag limit
- provider capability
- asset 존재 여부
- target URL 허용 도메인
- template auto-publish permission

AI 자체에게 validation을 맡기지 않는다.
결정 가능한 규칙은 코드로 검증한다.

## 11.5 Duplicate Protection

`content_fingerprint`를 계산한다.

```text
SHA256(normalized caption + asset sha256 + target_url + provider)
```

최근 30일 동일 fingerprint 발행 금지.

---

# 12. Media Generation

## 12.1 V1 이미지

템플릿 기반 이미지가 기본.

```text
Input JSON
 ↓
Satori / next/og-compatible renderer
 ↓
PNG
 ↓
Storage
 ↓
assets table
```

템플릿 예:

```ts
interface SocialCardInput {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  accentText?: string;
  footer?: string;
  backgroundVariant: string;
}
```

일반 규격을 provider별 preset으로 관리한다.
실제 provider 제한은 adapter validation에서 최신 규칙을 적용한다.

## 12.2 Video

V1에서는 다음 두 케이스를 지원한다.

1. 운영자가 업로드한 MP4를 publish asset으로 사용
2. 자동 영상 renderer는 별도 capability flag 뒤에 둔다

```text
VIDEO_RENDERING_ENABLED=false
```

향후 자동 영상은 `MediaRenderProvider` 인터페이스로 구현한다.

```ts
interface MediaRenderProvider {
  renderVideo(input: VideoRenderInput): Promise<AssetRef>;
}
```

Control Plane 요청 처리를 막는 동기 FFmpeg 실행은 금지.

---

# 13. Social Provider Architecture

## 13.1 인터페이스

```ts
export interface SocialPublisher {
  provider: SocialProvider;

  getCapabilities(account: SocialAccount): Promise<ProviderCapabilities>;

  validateDraft(input: PublishDraft): Promise<ValidationResult>;

  ensureValidCredential(accountId: string): Promise<void>;

  publish(input: PublishInput): Promise<PublishResult>;

  getPublishStatus?(externalId: string): Promise<PublishStatus>;

  getMetrics?(externalId: string): Promise<PostMetrics>;
}
```

## 13.2 capabilities 예

```json
{
  "text": true,
  "image": true,
  "video": false,
  "carousel": false,
  "directPublish": true,
  "requiresReview": false,
  "maxCaptionLength": 0,
  "supportedMimeTypes": []
}
```

provider의 실제 capability는 계정 연결 시 조회/계산 후 DB에 캐시한다.

## 13.3 Provider 구현 정책

### X

V1 실제 구현 대상.

- OAuth user authorization
- text post
- media upload가 필요한 경우 media API abstraction
- create post result의 external ID 저장
- provider error를 internal error class로 매핑

### Instagram

V1 실제 구현 대상.

- Professional account만 연결 허용
- content publishing permission 확인
- media container 생성
- 처리 완료 확인이 필요한 media는 polling
- publish 호출
- external media id 저장

### TikTok

V1 연결 및 photo/video publishing flow 구현 가능.

- scope/capability 검사
- creator info query
- Direct Post 가능 상태 확인
- unaudited/review 상태는 `REVIEW_REQUIRED`로 표시
- provider가 public publish를 허용하지 않으면 시스템이 성공으로 오인하지 않음
- PULL_FROM_URL과 FILE_UPLOAD를 adapter 내부 전략으로 분리

### YouTube

V1에서는 운영자가 업로드한 영상 publish 지원을 목표로 한다.

- OAuth
- resumable upload
- title/description/privacy
- 검증되지 않은 프로젝트의 public publishing 제약을 account capability에 반영

## 13.4 Internal Error Class

```ts
export type ProviderErrorClass =
  | 'AUTH_EXPIRED'
  | 'AUTH_REVOKED'
  | 'RATE_LIMITED'
  | 'INVALID_CONTENT'
  | 'MEDIA_NOT_READY'
  | 'PROVIDER_TEMPORARY'
  | 'PROVIDER_POLICY'
  | 'NETWORK'
  | 'UNKNOWN';
```

재시도 가능:

```text
RATE_LIMITED
MEDIA_NOT_READY
PROVIDER_TEMPORARY
NETWORK
```

원칙적으로 재시도 불가:

```text
AUTH_REVOKED
INVALID_CONTENT
PROVIDER_POLICY
```

AUTH_EXPIRED는 refresh 성공 후 1회 재시도.

---

# 14. OAuth Flow

## 14.1 시작

```http
GET /api/oauth/:provider/start?siteId=<uuid>
```

서버가 state를 생성하고 저장한다.

state payload를 브라우저에서 임의 생성하지 않는다.

DB/Redis state:

```text
oauth_state
provider
workspace_id
site_id
initiated_by
expires_at
used_at
```

## 14.2 Callback

```http
GET /api/oauth/:provider/callback
```

검증:

- state 존재
- 만료되지 않음
- 1회성
- user session 유효
- workspace 권한

그 후 code exchange → token encryption → account metadata fetch → `social_accounts` upsert.

## 14.3 Token refresh

Publish 직전 `ensureValidCredential()`.

만료 10분 이내라면 선제 refresh.
refresh 결과는 transaction 단위로 저장.

동시 refresh 방지를 위해 DB advisory lock 또는 account-level lock을 사용한다.

---

# 15. Scheduler & Durable Workflow

## 15.1 Cron 역할

Cron은 실제 SNS API 호출을 직접 수행하지 않는다.

```text
Vercel Cron
  ↓
/api/cron/dispatch-publish-jobs
  ↓
Claim due jobs
  ↓
Start durable workflow per job
  ↓
Return quickly
```

## 15.2 Cron Security

`Authorization: Bearer ${CRON_SECRET}` 검증.

secret 불일치 시 401.

## 15.3 Job Claiming

중복 실행 방지가 필수.

DB RPC 예시 개념:

```sql
select ...
from publish_jobs
where
  status in ('PENDING', 'RETRY_SCHEDULED')
  and scheduled_at <= now()
  and coalesce(next_attempt_at, scheduled_at) <= now()
order by priority asc, scheduled_at asc
for update skip locked
limit 20;
```

같은 transaction에서 `CLAIMED`, `claimed_at` 업데이트.

Supabase RPC로 노출할 경우 service role만 실행 가능하게 한다.

## 15.4 publishWorkflow(jobId)

```text
loadJob
 ↓
preflight
 ↓
markRunning
 ↓
ensureCredential
 ↓
validateProviderDraft
 ↓
publish
 ↓
if async provider -> poll/wait
 ↓
persistResult
 ↓
markSucceeded
 ↓
emitAuditEvent
```

각 외부 I/O는 `use step` 함수로 분리.

## 15.5 Retry Backoff

기본:

```text
attempt 1: +1 min
attempt 2: +5 min
attempt 3: +15 min
attempt 4: +60 min
attempt 5: +6 hr
```

provider Retry-After가 있으면 우선 적용.

jitter 추가.

## 15.6 Idempotency

`idempotency_key`:

```text
SHA256(site_id + content_variant_id + social_account_id + schedule_slot)
```

unique constraint 필수.

provider가 자체 idempotency key를 지원하면 동일 키 전달.
지원하지 않는 provider는 다음 순서로 보호한다.

1. local unique constraint
2. job state
3. publish attempt audit
4. timeout 발생 시 provider status 조회 가능하면 조회
5. 결과 불명확한 경우 자동 재게시보다 `FAILED_NEEDS_REVIEW` 성격으로 정지

“성공 여부 불명확” 상태에서 무조건 재시도하여 중복 게시하는 것을 금지한다.

---

# 16. Publish Scheduling

UI에서 시간 선택 시 사이트/account timezone을 명시한다.
DB는 UTC 저장.

게시 job 생성 시 `scheduled_at`을 확정 UTC timestamp로 저장한다.
RRULE schedule은 다음 실행 시각 생성용일 뿐 이미 생성된 job timestamp를 변경하지 않는다.

콘텐츠 수정 후 이미 scheduled job이 있으면:

- 아직 PENDING: variant snapshot/version 확인 후 업데이트 가능
- RUNNING 이후: 수정 금지

권장: publish job이 특정 `content_variant_id` + version을 참조하도록 versioning한다.

---

# 17. Approval Policy

## MANUAL

모든 콘텐츠 승인 필요.

## AUTO_TEMPLATE_ONLY

다음 모두 만족 시 자동 승인:

- template.auto_publish_allowed = true
- code validation pass
- asset validation pass
- provider account ACTIVE
- content duplicate check pass
- campaign active

## AUTO_ALL_VALIDATED

향후 운영 안정화 후 사용.
OWNER만 활성화 가능.

V1 기본값은 `MANUAL`.

---

# 18. Redirect / UTM Tracking

## 18.1 Public URL

```text
https://go.<root-domain>/<slug>
```

## 18.2 Redirect Flow

```text
GET /abc123
 ↓
lookup redirect_links
 ↓
validate active/expiry
 ↓
fire click event asynchronously
 ↓
302 target_url + UTM
```

redirect response는 analytics 저장 실패 때문에 느려지거나 실패하면 안 된다.

## 18.3 UTM 표준

```text
utm_source = instagram | tiktok | x | youtube
utm_medium = social
utm_campaign = campaign.slug
utm_content = content.id or short-id
```

---

# 19. Analytics

## 19.1 핵심 KPI

사이트별:

- Visitors
- Sessions
- Pageviews
- Tool Start
- Tool Completion
- Completion Rate
- Share Rate
- Returning Visitor Rate
- Outbound CTR
- Revenue
- RPM (revenue / 1000 visits)

콘텐츠별:

- Published count
- Clicks
- CTR
- Site completions after click
- Share after click
- Revenue attribution

## 19.2 Daily Rollup

매일 전날 raw event를 aggregate한다.

```text
/api/cron/analytics-rollup
```

중복 실행 안전해야 한다.
`upsert`로 deterministic rollup.

## 19.3 Retention

```text
raw analytics_events: 90 days
audit_logs: 365 days minimum
publish_attempts: 365 days
rollups: indefinite
```

삭제 job은 batch delete.

---

# 20. Dashboard Requirements

## 20.1 `/dashboard`

표시:

- Active sites
- Today visitors
- 7d visitors
- 7d revenue
- Scheduled posts today
- Failed publish jobs
- Social accounts needing attention
- Top 5 sites
- Top 5 contents

## 20.2 `/sites`

목록:

- Name
- Domain
- Status
- 7d visitors
- 7d revenue
- Marketing enabled
- Last deploy metadata

## 20.3 `/content`

필터:

- site
- provider
- content type
- status
- campaign
- date

Actions:

- generate
- edit
- validate
- approve
- schedule
- cancel
- archive

## 20.4 `/calendar`

월/주 보기.

카드 표시:

- site
- provider icon
- account
- scheduled time
- status

Drag & drop 변경은 V1 후반.

## 20.5 `/social`

계정 카드:

- provider
- username
- status
- scopes
- token expiry
- last verified
- capability
- reconnect button

## 20.6 `/analytics`

차트:

- traffic trend
- completion trend
- social click trend
- revenue trend

표:

- site performance
- campaign performance
- content performance
- provider performance

---

# 21. API Design

내부 Console mutation은 Server Actions 사용 가능하나, domain/service layer는 route handler에 종속시키지 않는다.

## 21.1 공통 응답

Success:

```json
{
  "data": {},
  "requestId": "uuid"
}
```

Error:

```json
{
  "error": {
    "code": "CONTENT_VALIDATION_FAILED",
    "message": "Content validation failed",
    "details": {}
  },
  "requestId": "uuid"
}
```

## 21.2 내부 Error Code 예

```text
UNAUTHORIZED
FORBIDDEN
NOT_FOUND
VALIDATION_ERROR
CONFLICT
RATE_LIMITED
SITE_INACTIVE
SOCIAL_ACCOUNT_INACTIVE
SOCIAL_AUTH_EXPIRED
SOCIAL_PROVIDER_POLICY_BLOCK
CONTENT_VALIDATION_FAILED
DUPLICATE_CONTENT
PUBLISH_STATE_CONFLICT
INTERNAL_ERROR
```

Stack trace를 client에 반환하지 않는다.

---

# 22. Observability

## 22.1 requestId

모든 route handler에서 requestId 생성/전파.

publish workflow에는:

```text
request_id
workflow_run_id
publish_job_id
provider_request_id
```

를 correlation key로 사용한다.

## 22.2 Structured Log

JSON log:

```json
{
  "level": "info",
  "event": "publish.succeeded",
  "requestId": "...",
  "workspaceId": "...",
  "siteId": "...",
  "publishJobId": "...",
  "provider": "INSTAGRAM",
  "durationMs": 1234
}
```

민감 값 금지:

- access token
- refresh token
- Authorization header
- OAuth code
- encryption key
- user password

## 22.3 Alert 대상

- publish failed >= threshold
- cron dispatcher failure
- OAuth refresh failure
- DB error rate 증가
- analytics ingestion 5xx spike
- provider-wide degradation

---

# 23. Rate Limiting

최소 적용 endpoint:

```text
POST /api/v1/events
GET /go/:slug
/api/oauth/*
/api/webhooks/*
```

production에서는 distributed rate limiter를 사용한다.
인터페이스:

```ts
interface RateLimiter {
  consume(key: string, policy: RateLimitPolicy): Promise<RateLimitResult>;
}
```

IP 원문을 DB 장기 저장하지 않는다.
필요 시 HMAC 기반 ephemeral hash 사용.

---

# 24. Webhook Security

provider webhook을 지원할 경우:

- provider signature 검증
- timestamp/replay 검증
- raw body가 필요한 provider는 parsing 전에 raw body 확보
- event id dedup
- 빠르게 2xx 후 durable workflow로 처리

`provider_webhook_events`에 최소 메타데이터와 처리 상태 저장.

---

# 25. Environment Strategy

## 25.1 환경

```text
Local
Staging
Production
```

DB:

- local: Supabase local
- staging: staging Supabase project
- production: production Supabase project

Preview deployment가 production DB를 바라보지 않게 한다.

## 25.2 필수 환경변수

Control:

```text
APP_ENV
APP_URL
ROOT_DOMAIN
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
SUPABASE_SERVICE_ROLE_KEY
CRON_SECRET
SOCIAL_TOKEN_ENCRYPTION_KEY_V1
SOCIAL_TOKEN_ACTIVE_KEY_VERSION
SENTRY_DSN
SENTRY_AUTH_TOKEN
AI_PROVIDER
AI_API_KEY

X_CLIENT_ID
X_CLIENT_SECRET
X_REDIRECT_URI

META_APP_ID
META_APP_SECRET
INSTAGRAM_REDIRECT_URI

TIKTOK_CLIENT_KEY
TIKTOK_CLIENT_SECRET
TIKTOK_REDIRECT_URI

GOOGLE_CLIENT_ID
GOOGLE_CLIENT_SECRET
YOUTUBE_REDIRECT_URI
```

Site app:

```text
NEXT_PUBLIC_SITE_KEY
NEXT_PUBLIC_CONTROL_API_URL
NEXT_PUBLIC_SITE_URL
```

secret env를 `NEXT_PUBLIC_`로 만들지 않는다.

## 25.3 env validation

Zod schema로 앱 부팅 시 검증.
production에서 필수 env 누락 시 fail-fast.

---

# 26. Database Migration Rules

- SQL migration은 `supabase/migrations`에서 관리
- Dashboard 수동 schema 변경 금지
- migration 생성은 Supabase CLI 명령을 확인한 뒤 수행
- extension version을 SQL에 명시적으로 pin하지 않는다
- production 적용 전 staging 적용
- destructive migration은 expand/contract 방식

예:

```text
1. nullable new column 추가
2. app dual write
3. backfill
4. read path 전환
5. old column 제거
```

---

# 27. CI/CD

## 27.1 PR CI

반드시 실행:

```text
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

변경된 site만 build하도록 turbo cache 활용 가능.

## 27.2 Production DB Migration

별도 GitHub Actions workflow.

요구:

- protected environment
- production secret
- migration dry review
- backup/restore procedure 문서화

애플리케이션 배포와 DB destructive change를 동일 순간에 묶지 않는다.

## 27.3 Vercel

- `main` -> production
- PR -> preview
- production env와 preview env 분리
- Cron은 production route만 동작한다고 가정하고 preview 검증용 manual endpoint/test를 둔다

---

# 28. Security Headers

모든 site와 control에 최소 적용:

```text
Content-Security-Policy
X-Content-Type-Options: nosniff
Referrer-Policy
Permissions-Policy
Strict-Transport-Security (production HTTPS)
```

CSP는 실제 사용 script/image/connect origin에 맞춰 구성.
`unsafe-eval` 기본 금지.

---

# 29. CSRF / Mutation Security

- Cookie session 기반 mutation은 origin 검증
- Server Action에서 권한 재검증
- OAuth callback state 검증
- webhook은 provider signature 방식 사용
- GET request로 business state 변경 금지

---

# 30. Content Security / Brand Safety

DB에 `brand_rules` 또는 site metadata로 관리:

```json
{
  "bannedWords": [],
  "requiredDisclosures": [],
  "maxHashtags": 5,
  "allowEmoji": true,
  "forbiddenClaims": [],
  "allowedTargetDomains": []
}
```

AI 생성물에는 생성 provenance를 metadata에 기록:

```json
{
  "generatedBy": "ai",
  "provider": "...",
  "model": "...",
  "promptVersion": 3
}
```

provider가 AI-generated disclosure field를 지원/요구할 경우 adapter가 반영한다.

---

# 31. Social Provider Policy Gate

provider별로 다음 config를 둔다.

```ts
interface ProviderOperationalPolicy {
  directPublishEnabled: boolean;
  publicVisibilityApproved: boolean;
  automaticPublishingEnabled: boolean;
  reason?: string;
}
```

예:

```text
TikTok app audit 미완료
→ directPublishEnabled=true (test 가능)
→ publicVisibilityApproved=false
→ automaticPublishingEnabled=false
→ account status REVIEW_REQUIRED
```

관리 UI에서 “연결됨”과 “실제 공개 자동 게시 가능”을 구분한다.

---

# 32. Failure Scenarios

## 32.1 SNS 성공 후 DB 응답 전에 timeout

재시도 전에 provider status 조회 가능 여부 확인.
상태 확인 불가하면 자동 재게시 금지.
수동 검토 대상으로 전환.

## 32.2 token expired

refresh → encrypted save → publish 1회 재시도.
refresh 실패하면 account `DEGRADED` 또는 `REVOKED`.

## 32.3 provider 429

Retry-After 적용.
계정별 concurrency 제한.

## 32.4 provider 5xx

exponential backoff.

## 32.5 asset URL 만료

publish 직전에 새 signed URL 생성.
provider가 장시간 처리하는 경우 충분한 TTL 사용.

## 32.6 workflow crash

durable step 결과를 기준으로 resume.
DB state와 workflow state를 reconciliation 가능하게 한다.

## 32.7 Cron 중복 호출

DB job claiming + SKIP LOCKED로 안전해야 한다.

---

# 33. Reconciliation Jobs

매시간 실행:

```text
stuck-publish-job-reconciler
```

대상:

- CLAIMED > 10분
- RUNNING > provider 예상 timeout
- WAITING_PROVIDER > max wait

조치:

- workflow 상태 조회
- provider status 조회 가능하면 확인
- recover 또는 FAILED_NEEDS_REVIEW 성격으로 실패 처리

DB에 영구 `RUNNING` 상태가 남지 않게 한다.

---

# 34. Analytics Event Quality

event에는 schema version 포함 가능:

```json
{
  "schemaVersion": 1
}
```

서버에서 unknown property를 무조건 DB column으로 승격하지 않는다.
`properties` JSONB에 저장한다.

주요 KPI event는 명시적 validation schema를 둔다.

---

# 35. Privacy / Cookie Strategy

V1 기본 analytics는 익명 first-party 식별자를 사용한다.

- advertising identifier 사용 금지
- 민감 개인정보 수집 금지
- 지역별 쿠키/동의 요구사항을 적용할 수 있게 consent state 지원

```ts
consent: 'unknown' | 'essential-only' | 'analytics'
```

동의가 필요한 지역에서는 analytics 이벤트 전송을 정책에 맞게 제어한다.
법률 문구 자체는 별도 법률 검토 대상이다.

---

# 36. Testing Strategy

## 36.1 Unit

필수:

- crypto encrypt/decrypt
- idempotency key
- UTM builder
- validation rules
- provider error mapping
- scheduling timezone conversion
- analytics payload validation

## 36.2 Integration

- Supabase RLS
- job claim RPC
- publish state transition
- OAuth state lifecycle
- event ingestion
- redirect tracking
- rollup

## 36.3 Provider Contract Test

실제 API를 CI마다 호출하지 않는다.
HTTP adapter layer를 mock server로 검증.

provider sandbox/test 계정으로 별도 smoke test script 제공.

```bash
pnpm smoke:social:x
pnpm smoke:social:instagram
```

## 36.4 E2E

Playwright scenario:

```text
login
→ create site
→ create content
→ generate
→ approve
→ schedule
→ fake provider publish
→ job becomes SUCCEEDED
→ analytics dashboard visible
```

## 36.5 Build Gate

production deploy 전에 `lint/typecheck/test/build` 모두 pass.

---

# 37. Local Development

## 37.1 Prerequisites

- Node LTS
- pnpm
- Docker
- Supabase CLI

## 37.2 Commands

```bash
pnpm install
supabase start
pnpm db:reset
pnpm dev
```

## 37.3 Seed

seed에 포함:

- owner user 안내 또는 bootstrap flow
- default workspace
- sample site
- mock social account
- sample content templates

실제 production token은 seed에 절대 포함하지 않는다.

---

# 38. Developer Experience

root scripts:

```json
{
  "scripts": {
    "dev": "turbo dev",
    "build": "turbo build",
    "lint": "turbo lint",
    "typecheck": "turbo typecheck",
    "test": "turbo test",
    "test:e2e": "playwright test",
    "create:site": "tsx scripts/create-site.ts",
    "env:verify": "tsx scripts/verify-env.ts"
  }
}
```

---

# 39. Service Layer Rules

React component에서 직접 Supabase write를 하지 않는다.

구조:

```text
UI
 ↓
Server Action / Route Handler
 ↓
Application Service
 ↓
Repository / Provider
```

예:

```text
approveContentAction
 ↓
ContentService.approve()
 ↓
ContentRepository.updateStatus()
 ↓
AuditService.record()
```

Business logic을 route/page 파일에 넣지 않는다.

---

# 40. State Machine Enforcement

상태 전이를 서비스 함수에서 명시적으로 제한한다.

예:

```ts
const allowedTransitions = {
  DRAFT: ['GENERATED', 'ARCHIVED'],
  GENERATED: ['READY_FOR_REVIEW', 'VALIDATION_FAILED', 'DRAFT'],
  READY_FOR_REVIEW: ['APPROVED', 'DRAFT'],
  APPROVED: ['SCHEDULED', 'DRAFT'],
  SCHEDULED: ['PUBLISHING', 'CANCELLED'],
};
```

DB update를 아무 곳에서나 `status='PUBLISHED'`로 직접 하지 않는다.

---

# 41. Audit Requirements

다음 action은 반드시 audit:

```text
workspace.member.add/remove
site.create/update/archive
social.connect/disconnect/reconnect
content.generate
content.edit
content.approve
content.schedule
content.cancel
publish.start/succeed/fail
secret.rotate
settings.change
```

---

# 42. Initial Social Publishing Scope

Production V1 우선순위:

```text
P0: X text
P0: Instagram image
P1: TikTok photo
P1: manually uploaded video → TikTok
P1: manually uploaded video → YouTube
P2: Instagram Reel
P2: automatic video rendering
```

Provider 심사 미완료가 전체 제품 출시를 막지 않게 한다.

---

# 43. Provider Adapter 구현 세부 원칙

각 adapter package 내부:

```text
src/
├─ client.ts
├─ auth.ts
├─ publisher.ts
├─ schemas.ts
├─ errors.ts
├─ capabilities.ts
└─ __tests__/
```

외부 API response는 즉시 Zod parse.
unknown response를 그대로 domain에 넘기지 않는다.

HTTP timeout 명시.
AbortController 사용.

모든 request에 correlation log.

---

# 44. Content Calendar Generator

향후 자동 콘텐츠 계획 생성용.

V1에서는 최소 기능:

```ts
createSchedulePlan({
  siteId,
  startDate,
  days: 7,
  providers,
  postsPerProviderPerDay,
})
```

template weight 기반 random selection은 seedable 해야 테스트 가능.

최근 사용 template 반복 방지.

---

# 45. Revenue Integration

V1은 수익 값을 manual/API ingestion할 수 있는 구조로 시작한다.

```http
POST /api/internal/revenue-events
```

사용 예:

- affiliate callback
- 광고 수익 daily import
- product purchase webhook

workspace admin 또는 signed internal request만 허용.

---

# 46. Site Performance Decision Support

대시보드에서 사이트별 7d/30d:

```text
Visitors
Completion Rate
Share Rate
Social CTR
Revenue
RPM
Content Posts
Cost Estimate
```

향후 `KEEP / ITERATE / PAUSE / SCALE` recommendation을 만들 수 있도록 data model 유지.

V1에서 자동 사이트 폐기는 금지.

---

# 47. Cost Controls

AI와 media 비용 폭주 방지.

DB config:

```text
workspace_daily_ai_limit
site_daily_generation_limit
site_daily_publish_limit
```

AI call마다 usage metadata 기록.

```text
ai_usage_events
provider
model
input_tokens
output_tokens
estimated_cost
content_id
created_at
```

실패 재시도 시 동일 generation을 불필요하게 다시 생성하지 않는다.

---

# 48. Admin Safety Controls

Global kill switch:

```text
MARKETING_GLOBAL_ENABLED=true|false
PUBLISHING_GLOBAL_ENABLED=true|false
```

DB에도 workspace/site/account 단위 enable flag.

Emergency:

```text
global false
→ new publish workflow 시작 금지
→ 현재 external API call 직전에도 재확인
```

---

# 49. Health Endpoints

```http
GET /api/health/live
GET /api/health/ready
```

live:
- process 응답 가능

ready:
- DB lightweight query
- 필수 env 존재

외부 SNS API까지 readiness에서 호출하지 않는다.

---

# 50. Backup / Recovery

Production 운영 문서에 포함:

- Supabase backup 정책 확인
- DB migration 전 backup point 확보
- Storage object lifecycle
- social token 유실 시 reconnect 절차
- encryption key 백업/rotation 절차

Encryption key를 잃으면 social token 복호화 불가하므로 비밀관리 시스템에 별도 안전 보관.

---

# 51. Incident Runbook

최소 상황:

## SNS 대량 실패

1. global publishing disable
2. provider별 실패율 확인
3. token 문제인지 provider outage인지 분류
4. 재시도 job pause
5. provider 복구 후 제한적으로 resume

## 중복 게시 의심

1. 해당 account/site pause
2. publish_attempts 확인
3. external IDs 확인
4. 자동 retry 차단
5. idempotency failure root cause 수정

## Analytics 폭증

1. site key/origin 확인
2. rate limit 강화
3. 의심 site analytics pause
4. raw event cleanup

---

# 52. Phase별 구현 계획

## Phase 0 — Foundation

완료 기준:

- Turborepo 생성
- control app
- site-template app
- shared config/ui/contracts
- Supabase local
- Auth
- workspace/site schema
- RLS
- env validation
- CI
- Sentry baseline
- `/health`

이 단계에서 SNS 구현 금지.

## Phase 1 — Site Factory + Analytics

완료 기준:

- `create:site`
- site SDK
- event ingestion
- redirect tracker
- UTM builder
- analytics rollup
- dashboard basic
- sample `site-todays-color`

실제 production에 첫 사이트 배포 가능해야 한다.

## Phase 2 — Content Engine

완료 기준:

- templates
- content CRUD
- AI structured generation
- deterministic validation
- image renderer
- approval UI
- calendar/schedule UI
- duplicate protection

이 단계까지는 SNS 실제 API 없이 fake provider로 E2E 가능.

## Phase 3 — Social Publishing

완료 기준:

- OAuth framework
- encrypted credential storage
- X adapter
- Instagram adapter
- durable publish workflow
- cron dispatcher
- retry/idempotency
- publish attempts/audit
- reconnect UI
- provider fake server tests

이 단계가 “실제 SNS 자동화 V1”.

## Phase 4 — TikTok / YouTube / Optimization

완료 기준:

- TikTok adapter
- YouTube adapter
- manual video asset flow
- post metrics sync
- content performance dashboard
- template performance weight helper
- reconciliation jobs
- retention jobs

---

# 53. Codex 구현 규칙

Codex는 다음을 지켜야 한다.

- TODO만 남기고 핵심 구현을 건너뛰지 않는다.
- secret을 mock production 값으로 commit하지 않는다.
- schema 변경 시 migration 파일 생성.
- 타입 에러를 `any`로 숨기지 않는다.
- external API response는 schema validation.
- 상태 변경마다 권한 검증.
- business logic과 UI 분리.
- 중요한 함수에 unit test.
- Phase 종료 시 lint/typecheck/test/build 실행.
- 실패한 테스트를 삭제해서 통과시키지 않는다.
- 실제 provider credential이 없으면 adapter contract/mock까지 구현하고 설정 방법을 문서화한다.

---

# 54. Acceptance Criteria — Production V1

다음을 모두 만족하면 V1 완료로 판단한다.

```text
[ ] OWNER가 로그인할 수 있다.
[ ] Site를 등록/수정/중지할 수 있다.
[ ] 새 site-template에서 공통 analytics SDK를 사용할 수 있다.
[ ] 실제 site 방문 이벤트가 Control Plane에 기록된다.
[ ] UTM redirect click을 추적할 수 있다.
[ ] 콘텐츠 템플릿을 생성할 수 있다.
[ ] AI로 구조화된 콘텐츠 초안을 생성할 수 있다.
[ ] 코드 validation을 통과/실패시킬 수 있다.
[ ] 운영자가 콘텐츠를 승인할 수 있다.
[ ] 게시 시간을 timezone 기준으로 예약할 수 있다.
[ ] SNS 계정을 OAuth로 연결할 수 있다.
[ ] token이 DB에 평문으로 저장되지 않는다.
[ ] X 또는 Instagram 최소 한 플랫폼에서 실제 게시가 된다.
[ ] cron 중복 실행에도 게시 중복이 발생하지 않는다.
[ ] 일시적 provider 오류가 재시도된다.
[ ] 영구 오류는 무한 재시도되지 않는다.
[ ] 성공/실패 이력이 Console에 보인다.
[ ] provider credential 만료/해제가 UI에 표시된다.
[ ] global/site/account 단위 게시 중지 기능이 있다.
[ ] analytics dashboard에서 사이트/콘텐츠 성과를 볼 수 있다.
[ ] audit log가 남는다.
[ ] staging과 production DB가 분리되어 있다.
[ ] CI에서 lint/typecheck/test/build가 통과해야 merge 가능하다.
```

---

# 55. 첫 번째 실제 사이트: Today’s Color Reference

첫 사이트는 공통 플랫폼 검증용으로 단순해야 한다.

## 기능

```text
사용자 진입
→ 오늘의 색 보기
→ 랜덤/날짜 기반 결과 생성
→ 결과 카드
→ 공유
→ 다시 보기
```

개인정보 입력 없이 동작.

## Event

```text
page_view
tool_start
tool_complete { colorId }
result_view { colorId }
share_click { provider, colorId }
```

## Marketing Content

```text
daily_color
color_question
color_personality
seasonal_color
```

## Render Template

```text
1080-ish social portrait/square presets
background color
color hex
short headline
brand footer
```

이 사이트를 통해 Factory의 analytics/content/publish end-to-end를 먼저 검증한다.

---

# 56. 설계상 중요한 최종 원칙

### 1. DB가 최종 상태의 Source of Truth다.
Workflow는 실행 오케스트레이션이며 business canonical state는 DB에 남긴다.

### 2. Cron은 Dispatcher일 뿐이다.
긴 작업을 Cron request 안에서 끝내려 하지 않는다.

### 3. SNS API를 Domain에 직접 섞지 않는다.
Provider Adapter를 거친다.

### 4. AI는 생성 도구지 권한 시스템이 아니다.
승인/validation/정책은 코드와 데이터로 결정한다.

### 5. 중복 게시 방지가 단순 retry보다 중요하다.
외부 API 성공 여부가 불명확할 때 자동 재게시하지 않는다.

### 6. 사이트 수가 늘어도 Control Plane은 하나다.
사이트는 독립 배포, 공통 운영은 중앙화한다.

### 7. 실패한 사이트를 싸게 버릴 수 있어야 한다.
플랫폼은 특정 사이트에 종속되지 않는다.

### 8. Production secret과 개인 토큰은 절대 Git에 들어가지 않는다.

### 9. Provider 정책은 코드 상수로 하드코딩하지 않는다.
Capabilities/Operational Policy로 관리한다.

### 10. “연결 성공”과 “실제 공개 자동 게시 가능”은 다른 상태다.

---

# 57. 첫 구현 시작점

Codex는 `CODEX_EXECUTION_PROMPT.md`를 읽은 뒤 Phase 0부터 시작한다.

Phase 0에서 먼저 생성해야 할 핵심 결과물:

```text
package.json
pnpm-workspace.yaml
turbo.json
apps/control
apps/site-template
packages/config
packages/contracts
packages/db
packages/auth
packages/site-core
packages/analytics-client
packages/observability
supabase/config.toml
supabase/migrations/<initial-schema>.sql
.github/workflows/ci.yml
.env.example
README.md
docs/architecture.md
```

Phase 0을 완료한 뒤 실행:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

모두 성공해야 Phase 1로 진행한다.
