# ARCHITECTURE

## 시스템 개요

```mermaid
flowchart TB
    subgraph MAC["Mac 로컬 (사용자 환경)"]
        OC["OpenClaw Gateway/Node<br/>(ChatGPT 로그인 기반, launchd 상시 실행)"]
        CRON1["OpenClaw Cron<br/>매일 07:00 KST"]
        AGENT["ai-news-stand 뉴스 에이전트<br/>fetch → normalize → digest"]
        FILE[("live-intelligence.json<br/>(로컬 결과 파일)")]
        SYNC["동기화 스크립트 (launchd 07:45)<br/>process-openclaw-output → sync-news-data"]
        CRON1 --> AGENT
        OC -.orchestrates.-> CRON1
        AGENT --> FILE
        FILE -->|읽기 전용| SYNC
    end

    subgraph VERCEL["Vercel (ai-market-intelligence)"]
        INGEST["POST /api/ingest<br/>Bearer 인증·Zod 검증·멱등 저장"]
        DB[("Neon PostgreSQL<br/>editions / news_items / ingest_runs")]
        PUB["GET /api/cron/publish<br/>Vercel Cron 23:00 UTC (=08:00 KST)"]
        WEB["Next.js App Router<br/>대시보드·뉴스·아카이브·Watchlist·관리자"]
        INGEST --> DB
        PUB -->|원자적 발행| DB
        DB --> WEB
    end

    SYNC -->|HTTPS + INGEST_API_KEY| INGEST
    USER(["사용자<br/>매일 아침 8시"]) --> WEB
```

## 발행 상태 머신

```mermaid
stateDiagram-v2
    [*] --> processing: ingest 수신
    processing --> ready: 검증 통과 (사용자 비공개)
    ready --> published: 08:00 Cron / 수동 발행
    processing --> failed: 검증 실패
    ready --> delayed: 08:00까지 미준비(당일 신규)
    delayed --> published: 지연 후 준비 완료 시
    published --> published: 추가 배치 = 수시 업데이트
```

- `ready` 이전 데이터는 어떤 화면에도 노출되지 않는다.
- 발행은 edition 단위 원자적 전환: 같은 `batchId`로 브리핑과 뉴스 목록이 일치한다.
- 오늘 배치가 없으면 **직전 발행본 유지 + "업데이트 중" 배너**.

## 데이터 모델 (Drizzle / PostgreSQL)

- `editions` — 일일 배치. `edition_date` unique, `status`, `briefing`(jsonb), `stats`(jsonb), 예정/실제 발행 시각.
- `news_items` — 뉴스. `(canonical_url, edition_date)` unique로 중복 저장 차단. 분류(카테고리·시그널·기업·기술·키워드), 평가(중요도·출처 신뢰도·요약 충실도·신뢰 구분), 사건 그룹(`dup_group_id`, `is_representative`, `related_urls`).
- `ingest_runs` — 실행 로그. `run_id` unique(멱등성), 단계 타이밍, 수신/저장/중복/거부 수, 예정·실제 발행 시각.

## 처리 파이프라인 (src/lib)

1. `transform.ts` — OpenClaw 출력 스키마 검증(Zod) → 표준 스키마 변환. HTML 엔티티 디코딩, 카테고리/시그널/지역 규칙 분류, 엔티티 분리(기업/기술/키워드).
2. `normalize.ts` — URL canonical화(추적 파라미터 제거), 제목 정규화, 유사도.
3. `dedupe.ts` — canonical URL 중복 제거 + 사건 그룹화(제목 유사도·기업 겹침·시간창) + 대표 선정(공식 발표 > 신뢰도 > 충실도 > 최초 보도).
4. `scoring.ts` — 중요도(요소별 가중 합산 0~100), 출처 신뢰도, 신뢰 구분(confirmed/cross_checked/reported/observation/unverified).
5. `pipeline.ts` — ingest(멱등 저장, ready 전환) / publishDue(원자적 발행, 지연 처리).

## 기술 선택과 이유

| 선택 | 이유 |
|---|---|
| Next.js 16 App Router + TS | 요구 스택. 서버 컴포넌트로 DB 직조회, API Routes로 ingest/cron 처리 |
| Tailwind v4 (+ 자체 경량 컴포넌트) | shadcn/ui 수준의 일관성은 유지하되 의존성 최소화. CSS 변수 기반 다크모드 |
| **Neon PostgreSQL** (Vercel Marketplace) | 서버리스 HTTP 드라이버로 Vercel Functions와 궁합, Marketplace 설치 시 환경변수 자동 주입 |
| Drizzle ORM | 스키마가 코드로 명시되고 (jsonb 포함) 타입 안전. drizzle-kit push로 마이그레이션 |
| Zod | ingest 경계에서 외부 데이터 검증 (요구사항) |
| **PGlite** (dev/test 전용) | DB 계정 승인 전에도 전체 파이프라인을 로컬 실행·테스트 가능. 프로덕션에서는 사용하지 않음 (`DATABASE_URL` 없으면 명시적 오류) |
| Vercel Cron (23:00 UTC) | 발행을 Mac 가동 여부와 분리 — 지연 시에도 상태 전환·기록이 서버에서 일어남 |

## 보안 경계

- `/api/ingest` — `Authorization: Bearer INGEST_API_KEY`, 요청 크기 4MB 제한, 인스턴스 단위 rate limit, Zod 검증, 필드 경로만 반환(데이터 비노출).
- `/api/cron/publish` — Authorization 헤더로만 인증: Vercel Cron의 `Bearer CRON_SECRET` 또는 수동 트리거의 `Bearer INGEST_API_KEY` (키가 URL·로그에 남지 않도록 query 인증 미지원).
- `/admin` + `/api/admin/*` — `ADMIN_PASSWORD` 검증 후 HMAC 서명 httpOnly 쿠키(12h), 로그인 시도 rate limit.
- 클라이언트 번들에는 어떤 비밀값도 포함되지 않는다 (모든 키는 서버 전용 env).
- 외부 기사 HTML은 렌더링하지 않는다 — 텍스트만 저장·표시(제어문자 제거), 원문은 링크로 연결.
