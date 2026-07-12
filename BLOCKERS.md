# BLOCKERS — 사용자 액션이 필요한 항목

> 최종 갱신: 2026-07-13 새벽

## ✅ 이미 완료된 것 (사용자 작업 불필요)

- GitHub 업로드: https://github.com/aiden2win/ai-market-intelligence
- Vercel 프로덕션 배포: **https://ai-market-intelligence-ebon.vercel.app**
- 프로덕션 환경변수 등록 완료: `INGEST_API_KEY`, `CRON_SECRET`, `ADMIN_PASSWORD`
  (값은 Mac의 이 저장소 `.env.local`에서 확인 — 관리자 비밀번호는 `ADMIN_PASSWORD_PROD` 항목)
- Vercel Cron 등록 확인: `/api/cron/publish` 매일 23:00 UTC (= 08:00 KST)
- 로컬 자동 동기화 launchd 설치·로드 완료: `ai.aiden.market-intel-sync` (매일 07:45)
- 보안 검증: ingest/cron/admin API 미인증 401, 관리자 화면 로그인 보호 확인
- 전체 파이프라인은 로컬(PGlite)에서 실제 OpenClaw 결과 34건으로 E2E 검증 완료

## ⛔ 남은 차단 1건: Neon PostgreSQL 약관 동의 (브라우저 1분)

**차단 원인**: `vercel integration add neon`이 `integration_terms_acceptance_required` 반환.
마켓플레이스 약관 동의는 계정 소유자만 할 수 있어 CLI/에이전트가 대신할 수 없습니다.
프로덕션 `DATABASE_URL`이 없어서 현재 배포본의 데이터 화면은 "불러오지 못했습니다" 상태입니다 (의도된 안전 동작 — 정적 페이지·보안·Cron은 모두 정상).

**사용자가 할 일**:

1. 브라우저에서 열기 → **https://vercel.com/aym2wyn-9348s-projects/~/integrations/accept-terms/neon?source=cli**
2. 약관 동의

**동의 후 이어서 실행** (이 저장소 루트에서 — 순서대로 5개):

```bash
vercel integration add neon              # Neon 설치 (프로젝트에 DATABASE_URL 자동 주입)
vercel env pull .env.local --yes         # 로컬로 DATABASE_URL 수신 (기존 키는 유지됨 — 주의: 덮어쓰기라면 INGEST_API_KEY 등 로컬 항목 재확인)
npm run db:push                          # 스키마 생성
vercel deploy --prod --yes               # 재배포 (DATABASE_URL 반영)
npm run openclaw:sync                    # 실데이터 투입 + 발행 시각 경과 시 자동 발행
```

첫 발행을 즉시 보고 싶으면 마지막에: `npx tsx scripts/publish-daily-briefing.ts --force`

**완료 확인**: https://ai-market-intelligence-ebon.vercel.app 접속 → 브리핑·뉴스 표시,
`curl https://ai-market-intelligence-ebon.vercel.app/api/status`가 `latestEditionDate` 반환.

> 참고: `vercel env pull`은 .env.local을 새로 쓰므로, 실행 후 `SYNC_TARGET_URL`·`INGEST_API_KEY`·`ADMIN_PASSWORD_PROD`가 사라졌다면 git에 없는 값이니 아래에서 복구하세요: Vercel 대시보드 → 프로젝트 → Settings → Environment Variables.

## 참고 사항

- `ai-market-intelligence.vercel.app` 도메인은 **다른 프로젝트가 선점**하고 있어 사용할 수 없습니다 (해당 주소는 별개의 영문 "MarketIntel" 앱). 본 서비스의 프로덕션 주소는 `ai-market-intelligence-ebon.vercel.app`이며, 원하면 Vercel 대시보드에서 커스텀 도메인을 연결할 수 있습니다.
- launchd 해제 방법: `launchctl unload ~/Library/LaunchAgents/ai.aiden.market-intel-sync.plist`
- Mac이 07:45에 절전 상태면 동기화가 깨어난 뒤 1회 실행됩니다. 정시 발행을 원하면 OPENCLAW_OPERATIONS.md의 절전 설정을 참고하세요.
