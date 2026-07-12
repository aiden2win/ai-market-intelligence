# AI Market Intelligence — 매일 아침 8시 AI 산업 브리핑

전략기획·사업개발·투자·제품·파트너십 담당자를 위한 **AI 산업 Market & Competitor Intelligence 웹서비스**.
로컬 OpenClaw AI 뉴스 에이전트가 조사한 AI 산업 뉴스를 검증·분류·평가해 매일 오전 8시(KST) 하나의 배치로 발행합니다.

> 단순 뉴스 모음이 아니라, 각 뉴스에 **비즈니스 시사점 · 영향 기업 · 후속 모니터링 포인트 · 중요도/신뢰도**를 붙여
> "오늘 무엇에 대응할지"를 3분 안에 판단하게 하는 것이 목적입니다.

## 해결하려는 문제

AI 산업은 하루에도 수십 건의 출시·투자·제휴·규제 소식이 쏟아지지만, 실무자에게 필요한 것은 기사 목록이 아니라:

- 오늘 가장 중요한 변화는 무엇인가? (중요도·신뢰도 기준 정렬)
- 그것이 시장과 경쟁 구도에 어떤 의미인가? (뉴스별 비즈니스 시사점)
- 무엇을 계속 지켜봐야 하는가? (모니터링 포인트, Watchlist)

기존 뉴스 서비스와의 차이: 기사 나열이 아니라 **사건 단위 그룹화 + 시그널 태깅(M&A/Funding/Policy…) + 근거가 공개된 중요도 산정 + 원자적 일일 발행**을 제공하는 Business Intelligence 도구입니다.

## 핵심 기능

- **오늘의 AI 브리핑** — 헤드라인·요약·핵심 테마·꼭 볼 뉴스(개별 뉴스로 링크)·에이전트 노트
- **뉴스 카드** — 무슨 일이 있었는가 / 비즈니스 시사점 / 앞으로 확인할 사항 / 영향 기업 / 원문 링크·출처 항상 표시
- **중요도(0~100)·신뢰 구분** — 공식 발표/복수 출처 확인/단일 보도/업계 관측/미확인을 명시 (근거: [METHODOLOGY.md](METHODOLOGY.md))
- **중복 제거·사건 그룹화** — 같은 사건을 다룬 여러 매체 기사를 하나의 대표 뉴스 + 관련 출처로 정리
- **검색·필터·정렬** — 카테고리(15종)·비즈니스 시그널(14종)·기업·출처 유형·지역·신뢰도·날짜, 최신/중요도/신뢰도 정렬
- **일자별 브리핑 아카이브**, **Watchlist**(관심 기업·키워드, 로그인 없이 localStorage), **북마크·읽음·최근 본 뉴스**
- **전일 대비 변화** — 급상승 키워드, 새로 등장한 기업
- **오전 8시 원자적 발행** — 검증된 당일 배치를 한 번에 공개, 준비 전에는 이전 브리핑 유지 + "업데이트 중" 표시
- **관리자 화면** — 일일 작업 상태, 실행 기록(단계 타이밍·수신/저장/중복 수), 수동 발행, 뉴스 비공개 처리
- 다크모드, 반응형, 로딩·빈·오류 상태, 한국어 UI

## 시스템 구조

```mermaid
flowchart LR
    A["OpenClaw 뉴스 에이전트<br/>(Mac 로컬, ChatGPT 로그인 기반)<br/>매일 07:00 수집"] -->|로컬 결과 파일| B["동기화 스크립트<br/>07:45 launchd<br/>검증·변환·전송"]
    B -->|"POST /api/ingest<br/>(Bearer key)"| C[("Neon PostgreSQL")]
    D["Vercel Cron<br/>08:00 KST"] -->|원자적 발행| C
    C --> E["Next.js 웹서비스<br/>대시보드·뉴스·아카이브·관리자"]
```

- **OpenClaw의 역할**: 인터넷 뉴스 조사, 원문 제목·URL 기록, 요약·비즈니스 시사점 초안, 로컬 결과 파일 생성. 기존 ChatGPT 로그인 기반 구조를 그대로 유지하며 OpenAI API 키가 필요 없습니다.
- **웹서비스의 역할**: 결과 파일 검증(Zod)·변환, URL 정규화·중복 제거·사건 그룹화, 중요도·신뢰도 산정, 발행 상태 관리(원자적 발행·지연 처리), 검색·필터·아카이브·Watchlist·관리자.
- 상세: [ARCHITECTURE.md](ARCHITECTURE.md) · [OPENCLAW_INTEGRATION.md](OPENCLAW_INTEGRATION.md)

## 일일 스케줄 (Asia/Seoul, 환경변수로 조정 가능)

| 시각 | 작업 |
|---|---|
| 07:00 | OpenClaw 크론이 뉴스 수집 시작 (`NEWS_COLLECTION_START_TIME`) |
| 07:40 | 오전 브리핑 수집 마감 기준 (`MORNING_EDITION_CUTOFF_TIME`) |
| 07:45 | 로컬 동기화 → 서버에 ready 상태로 저장 (사용자 비공개) |
| 07:55 | 발행 준비 목표 (`MORNING_EDITION_READY_TIME`) |
| **08:00** | **Vercel Cron이 원자적 발행** (`MORNING_EDITION_PUBLISH_TIME`) |

지연 시: 이전 브리핑 유지, 메인에 "업데이트 중" 표시, 준비 완료 즉시 발행(동기화 스크립트의 `--publish-if-due`), 예정·실제 발행 시각 모두 기록. 마감 후 도착한 뉴스는 발행 후 수시 업데이트로 추가됩니다.

## 기술 스택 (선택 이유는 ARCHITECTURE.md)

Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · Drizzle ORM · **Neon PostgreSQL** (Vercel Marketplace) · Zod · Vitest (+ 개발/테스트용 PGlite 임베디드 Postgres) · Vercel (Cron 포함) · GitHub

## 로컬 실행

```bash
npm install
npm run dev        # http://localhost:3000
```

DATABASE_URL이 없으면 자동으로 PGlite(임베디드 Postgres)로 동작해 계정 없이 전체 흐름을 실행할 수 있습니다.
`.env.local`에 로컬용 키를 넣으면 (예: `INGEST_API_KEY`, `ADMIN_PASSWORD`, `SYNC_TARGET_URL=http://localhost:3000`) 아래 파이프라인을 그대로 실험할 수 있습니다:

```bash
npm run openclaw:process   # OpenClaw 결과 파일 → out/batch-YYYY-MM-DD.json (검증·변환)
npm run openclaw:sync      # 변환 + /api/ingest 전송 + 발행 시각 경과 시 발행
npm run openclaw:publish   # 발행 트리거 (강제: npx tsx scripts/publish-daily-briefing.ts --force)
```

## 환경변수

전체 목록과 설명은 [.env.example](.env.example) 참고.

| 변수 | 위치 | 용도 |
|---|---|---|
| `DATABASE_URL` | Vercel (Neon 설치 시 자동) | PostgreSQL 연결 |
| `INGEST_API_KEY` | Vercel + Mac `.env.local` | 동기화 스크립트 인증 (`openssl rand -hex 32`) |
| `CRON_SECRET` | Vercel | Vercel Cron 발행 엔드포인트 인증 |
| `ADMIN_PASSWORD` (+`ADMIN_SESSION_SECRET`) | Vercel | 관리자 화면 |
| `SYNC_TARGET_URL`, `OPENCLAW_OUTPUT_FILE` | Mac `.env.local` | 동기화 대상·입력 파일 경로 |
| `NEWS_TIMEZONE`, `NEWS_COLLECTION_START_TIME`, `MORNING_EDITION_CUTOFF_TIME`, `MORNING_EDITION_READY_TIME`, `MORNING_EDITION_PUBLISH_TIME` | 선택 | 스케줄 설정값 |

`.env` 파일은 커밋하지 않습니다 (`.env.example`만 제공). ChatGPT 로그인 정보·세션은 이 저장소와 무관하며 포함되지 않습니다.

## 데이터베이스 설정 / 배포

```bash
vercel link                             # 프로젝트 연결
vercel integration add neon             # Marketplace에서 Neon 설치 (약관 동의는 브라우저에서 1회)
vercel env pull .env.local --yes        # DATABASE_URL 수신
npm run db:push                         # 스키마 반영 (drizzle-kit push)
# Vercel 대시보드/CLI로 INGEST_API_KEY, CRON_SECRET, ADMIN_PASSWORD 설정
vercel --prod                           # 배포 (vercel.json의 Cron 자동 등록)
```

## 자동 수집·발행 설정 (Mac)

- 07:00 수집: 기존 OpenClaw 크론 잡("AI News Stand Daily")이 이미 수행 — 변경 불필요
- 07:45 동기화: `ops/ai.aiden.market-intel-sync.plist`를 launchd에 등록 (방법: [OPENCLAW_OPERATIONS.md](OPENCLAW_OPERATIONS.md))
- 08:00 발행: `vercel.json`의 Cron이 자동 수행 (Mac 꺼져 있어도 동작)
- Mac 절전·ChatGPT 세션 만료 등 장애 시나리오와 복구 절차: [OPENCLAW_OPERATIONS.md](OPENCLAW_OPERATIONS.md)

## 테스트

```bash
npm run lint && npm run typecheck && npm test   # vitest 30 tests
```

- 단위: URL 정규화, 제목 유사도, HTML 엔티티 디코딩, 중복 제거·대표 선정, 중요도·신뢰도 산정
- 통합: 실제 OpenClaw 출력 형식 픽스처 기반 변환 검증 + PGlite로 ingest→발행→지연 시나리오 실행
- E2E: 실제 OpenClaw 결과 파일(34건)로 변환→동기화→발행→화면 확인 완료

## 데이터 품질·보안 원칙

- 공개 RSS/Atom만 수집, 약관 위반 크롤링·유료 전문 저장 없음 ([DATA_SOURCES.md](DATA_SOURCES.md))
- 원문에 없는 사실·수치를 생성하지 않음, 한국어 제목 기계 번역 없음, 모든 카드에 원문 링크
- SNS 루머와 공식 발표를 신뢰 구분으로 분리 표기
- 검증 실패 데이터는 발행되지 않음, 테스트 데이터를 실데이터처럼 표시하지 않음
- API 키는 전부 서버측 환경변수, 오류 응답·로그에 원문 데이터·비밀값 미출력

## 알려진 한계

- **수집이 Mac 로컬에 의존** — Mac 꺼짐/절전/ChatGPT 세션 만료 시 그날 수집 지연 (발행 시스템은 지연을 감지·표시하고 이전 브리핑 유지)
- 수집 소스가 영어권 6개 피드 중심 — 국내 매체 커버리지 부족
- 뉴스 본문 요약이 영어(원문 발췌) 중심 — 한국어 분석은 시사점·모니터링 포인트 필드에 제공. 완전한 한국어 요약은 OpenClaw 에이전트 프롬프트 확장 필요
- 중요도·시사점은 자동 생성 참고 지표 — 의사결정 전 원문 확인 권장
- Watchlist·북마크는 브라우저 저장(localStorage) — 계정 동기화 미지원 (DB 스키마는 계정 확장 가능 구조)

## 향후 개선

- 국내 소스·공식 채널 추가, arXiv research 유형
- 이메일/Slack 아침 브리핑 발송, 팀 Watchlist·코멘트(계정 도입 시)
- 주간 리포트(7일 추세), 기업 프로필 페이지
- SNS 공식 API adapter (자격 증명 있을 때만 활성화)

---

## 포트폴리오 노트 — 이 프로젝트가 보여주려는 것

비개발자(전략기획·사업개발 5년 6개월) 기획자가 AI 코딩 도구를 활용해 만든 프로젝트입니다.

- **사용자 문제 정의**: "아침마다 흩어진 AI 뉴스에서 비즈니스 신호를 골라내는 일"을 실무자 관점에서 구조화
- **비즈니스 요구 → 제품 기능 변환**: 신뢰도 구분(루머≠공식 발표), 사건 그룹화(중복 기사 정리), 원자적 발행(일관된 아침 브리핑), 지연 처리(신뢰 유지) 같은 운영 요구를 상태 머신과 스키마로 번역
- **역할 분리 설계**: 조사(로컬 AI 에이전트)와 검증·발행(웹서비스)의 책임을 나누고 파일 기반 계약으로 연결
- **데이터 품질에 대한 태도**: 중요도 산정 근거 공개(Methodology), 사실/미확인 구분, 검증 실패 시 미발행
- **B2B 확장 방향**: 팀 Watchlist·이메일 브리핑·계정 기반 협업으로 확장 가능한 데이터 모델
