# Codex Execution Prompt — Micro Web Factory

아래 내용을 Codex에 그대로 전달한다.

---

당신은 production-grade SaaS/웹 플랫폼을 구현하는 senior full-stack engineer다.

현재 repository에서 `MASTER_SPEC.md`를 먼저 전체 읽고 그 문서를 이 프로젝트의 Source of Truth로 사용하라.

목표는 여러 Micro Web을 독립 배포하면서 공통 Analytics, Content Marketing, SNS Publishing을 중앙 Control Plane에서 운영하는 `micro-web-factory`를 구축하는 것이다.

## 절대 규칙

1. 데모/샘플 수준으로 축소하지 마라.
2. 보안, RLS, OAuth state, token encryption, idempotency, retry, audit 요구사항을 생략하지 마라.
3. Production secret을 source code에 넣지 마라.
4. 모든 DB 변경은 migration으로 관리하라.
5. Supabase 관련 API/CLI가 현재 설치 버전과 다를 수 있으므로 구현 전에 현재 공식 docs/changelog와 CLI `--help`를 확인하라.
6. Next.js App Router 최신 규칙을 사용하고 오래된 Pages Router 패턴을 새로 만들지 마라.
7. 외부 SNS API는 adapter boundary 밖으로 새지 않게 하라.
8. Provider credential이 없어 실제 API smoke test가 불가능하면 mock contract test까지 구현하고, 실제 연결 절차를 docs에 작성하라. 임의 token을 넣지 마라.
9. 타입 오류를 `any`, `@ts-ignore`, 테스트 삭제로 숨기지 마라.
10. 각 Phase 종료 시 lint/typecheck/test/build를 실제 실행하고 실패를 해결하라.

## 실행 방법

먼저 현재 repository 상태를 점검하라.

- 기존 파일/구조 확인
- package manager 확인
- Node/pnpm 버전 확인
- git status 확인
- 이미 존재하는 코드를 파괴하지 말 것

그 다음 `MASTER_SPEC.md`의 Phase 0을 구현하라.

### Phase 0 목표

- pnpm + Turborepo monorepo
- `apps/control`
- `apps/site-template`
- shared packages
- Supabase local config
- initial production schema migration
- RLS
- Supabase Auth 기반 protected console
- workspace/site 관리 기초
- env validation
- observability baseline
- health endpoints
- CI
- unit/integration test baseline

### 구현 기준

Control app은 Next.js App Router 기반으로 작성하라.

UI는 Tailwind + shadcn/ui 스타일의 단순하고 운영 친화적인 관리자 화면으로 만든다.
불필요한 애니메이션은 넣지 않는다.

Service architecture는:

```text
UI
→ Server Action / Route Handler
→ Application Service
→ Repository / Provider
```

를 지켜라.

React component에서 직접 privileged DB write를 수행하지 마라.

### Database

`MASTER_SPEC.md`에 정의된 전체 도메인 모델을 한 번에 무리하게 UI까지 구현할 필요는 없지만, 초기 schema는 앞으로 migration 충돌이 최소화되도록 핵심 테이블을 설계하라.

Phase 0 필수:

- workspaces
- workspace_members
- sites
- audit_logs

Phase 1~3 테이블은 initial migration에 함께 만들지, 후속 migration으로 분리할지 판단할 수 있다. 단 문서의 column/state 요구사항을 변경하려면 이유를 `docs/architecture-decisions.md`에 기록하라.

RLS를 반드시 켜라.
브라우저에 service role key를 노출하지 마라.

### Authentication

외부 공개 signup은 제공하지 않는다.
OWNER bootstrap/invite 중심으로 구성한다.
보호 route는 server-side session 검증을 한다.

### Environment

root `.env.example`을 만들고 secret/public 변수를 명확히 구분하라.
Zod env schema를 적용하라.

production에서 필수 env 누락 시 fail-fast 하라.

### Testing

최소 다음 테스트를 작성하라.

- env validation
- authorization helper
- workspace access helper
- site config validation
- health endpoint
- RLS 또는 DB integration test 실행 기반

### Documentation

생성:

- README.md
- docs/architecture.md
- docs/local-development.md
- docs/operations.md
- docs/architecture-decisions.md

README에 정확한 로컬 실행 절차를 작성하라.

### 종료 조건

Phase 0 구현 후 반드시 다음을 실행하라.

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

모든 명령이 성공하도록 수정하라.

마지막 보고에는 다음만 명확히 정리하라.

- 구현한 것
- 변경된 주요 파일
- DB migration
- 테스트 결과
- 아직 credential 때문에 실행하지 못한 외부 연동
- Phase 1 시작 전에 사람이 해야 하는 설정

Phase 0이 완전하게 끝나기 전 Phase 1의 SNS/AI 기능을 성급히 구현하지 마라.

---

## Phase 0 완료 후 다음 Codex 명령

Phase 0이 완료되고 검증되었다면 다음 별도 요청으로 진행한다.

```text
MASTER_SPEC.md를 다시 읽어라.
Phase 0 결과를 유지하면서 Phase 1 — Site Factory + Analytics를 구현하라.

필수 범위:
- scripts/create-site.ts
- @factory/site-core
- @factory/analytics-client
- POST /api/v1/events
- site public key + allowed origin validation
- event batching
- redirect_links + redirect tracker
- UTM builder
- analytics_events
- analytics_daily_rollups
- daily rollup cron
- raw event retention 구조
- dashboard basic KPI
- apps/site-todays-color 실제 sample app
- end-to-end analytics verification

중복 event 방지, payload 제한, rate limiting abstraction, PII 최소화 요구사항을 반드시 적용하라.
완료 후 lint/typecheck/test/build와 Playwright E2E를 실행하라.
```
