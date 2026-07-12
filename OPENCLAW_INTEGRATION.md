# OPENCLAW_INTEGRATION — OpenClaw 뉴스 에이전트 연동 설계

## 확인된 실제 운영 구조 (2026-07-13 기준)

이 문서는 가정이 아니라 **로컬 환경에서 직접 확인한 사실**을 기준으로 작성했다.

- OpenClaw는 `~/.openclaw`에 설치되어 launchd 서비스 2개(`ai.openclaw.gateway`, `ai.openclaw.node`)로 상시 실행 중이다.
- OpenClaw 내부 크론 잡 **"AI News Stand Daily"** (`cron 0 7 * * *`, Asia/Seoul)가 매일 07:00에 세션 `session:ai-news-stand-daily`로 agent turn을 보낸다.
- 그 세션은 `~/Projects/ai-news-stand`에서 뉴스 에이전트(`npm run agent:run`)를 실행한다. 에이전트는 ChatGPT 로그인 기반 OpenClaw 환경에서 동작하며, 별도 OpenAI API 키를 요구하지 않는다 (`OPENAI_API_KEY`는 선택 사항이고 없으면 휴리스틱 fallback).
- **결과 파일 (본 서비스의 입력 계약)**:
  - `~/Projects/ai-news-stand/data/raw/raw-sources.json` — RSS 원시 스냅샷
  - `~/Projects/ai-news-stand/data/processed/normalized-stories.json` — 정규화 스토리
  - `~/Projects/ai-news-stand/src/data/live-intelligence.json` — **최종 일일 다이제스트 (우리가 읽는 파일)**

`live-intelligence.json` 구조 (실측):

```jsonc
{
  "generatedAt": "ISO-8601",
  "automation": { "mode": "local-agent", "llmApplied": false, ... },
  "brief": { "headline", "summary", "topThemes[]", "mustWatch[]", "editorNote" },
  "stats": { ... },
  "sources": [ ... ],   // 6개 피드
  "stories": [ {
    "id", "title", "summary", "url", "publisher", "sourceType",
    "publishedAt", "category", "topics[]", "entities[]",
    "importanceScore", "whyItMatters"(한국어), "watchlist"(한국어)
  } ]
}
```

## 선택한 연동 방식: 파일 기반 + 동기화 스크립트

OpenClaw 쪽은 **아무것도 변경하지 않는다** (기존 크론·세션·파일 유지, 백업 불필요 — 읽기 전용 접근).
OpenClaw가 웹서비스 API를 직접 호출한다고 가정하지 않으며, 별도의 전달 계층을 둔다:

```text
OpenClaw cron (07:00) ── ai-news-stand 에이전트 실행
        ↓ (로컬 파일 생성)
live-intelligence.json
        ↓ 07:45 launchd: npm run openclaw:sync
scripts/process-openclaw-output.ts   ← 검증·변환 (Zod), out/batch-YYYY-MM-DD.json
scripts/sync-news-data.ts            ← POST /api/ingest (Bearer INGEST_API_KEY, 재시도)
        ↓ 서버: 중복 제거 확인 후 저장, edition status = ready (사용자 비공개)
Vercel Cron (23:00 UTC = 08:00 KST) → GET /api/cron/publish
        ↓ ready 배치를 원자적으로 published 전환
웹사이트 발행
```

이 방식을 선택한 이유:

1. **기존 구조 무변경** — OpenClaw 크론과 ai-news-stand 파이프라인이 그대로 동작한다.
2. **Mac 의존성 격리** — 발행(08:00)은 Vercel Cron이 수행하므로, Mac이 늦게 켜져도 이전 브리핑이 유지되고 지연 상태가 표시된다. 동기화가 08:00 이후에 실행되면 `--publish-if-due`가 즉시 발행을 트리거한다.
3. **멱등성** — runId(파일의 generatedAt 기반) + canonical URL 유니크 제약으로 재실행해도 중복 저장되지 않는다.

## 변환 규칙 (원본 손상 없음, 사실 생성 없음)

| OpenClaw 필드 | 표준 필드 | 비고 |
|---|---|---|
| `title` / `summary` | `title` / `summary` | HTML 엔티티 디코딩만 수행 |
| `url` | `sourceUrl` + `canonicalUrl` | 추적 파라미터 제거 정규화 |
| `publisher`, `sourceType` | `sourceName`, `sourceType` | news→media, social→sns 매핑 |
| `category` | `category` | 표준 15개 카테고리로 매핑 + 제목 기반 보정 |
| `entities`/`topics` | `companies`/`technologies`/`keywords` | 알려진 목록 기반 보수적 분류 |
| `whyItMatters` | `businessImpact` | 한국어 원문 그대로 |
| `watchlist` | `watchPoints` | 한국어 원문 그대로 |
| `importanceScore` | 재계산 입력의 한 요소 (최대 5/100) | 서버가 규칙 기반으로 재산정 |
| (없음) | `titleKo` | **null 유지 — 기계 번역으로 만들어내지 않는다** |
| (없음) | `signals`, `region`, `confidenceLevel` | 규칙 기반 태깅 (METHODOLOGY 참고) |

## 대안 검토

- **OpenClaw에 새 크론 잡 추가**(동기화까지 OpenClaw가 수행): 기존 에이전트 설정 변경을 요구하므로 배제. 단, 사용자가 원하면 OpenClaw 크론 잡을 하나 추가해 `npm run openclaw:sync`를 실행시키는 것도 가능하다 (기존 잡은 그대로 두고 별도 잡 추가).
- **웹훅/직접 API 호출**: OpenClaw 세션이 외부 API를 직접 호출하게 만드는 방식은 에이전트 프롬프트 수정이 필요하고 실패 시 재시도 제어가 어려워 배제.

## 알려진 형식 리스크

- `live-intelligence.json` 형식이 바뀌면 `openclawOutputSchema`(Zod) 검증이 실패하며 동기화가 중단된다 → 데이터 오염 대신 명시적 실패. `tests/fixtures/openclaw-sample.json`(실데이터 축약본)으로 회귀 테스트가 잡는다.
- 요약(`summary`)은 현재 영어(원문 발췌) 중심이고, 한국어 분석은 `whyItMatters`/`watchlist` 필드에 있다. 완전한 한국어 요약을 원하면 OpenClaw 에이전트 프롬프트에서 요약을 한국어로 생성하도록 확장해야 한다 (웹서비스에서 기계 생성하지 않는다).
