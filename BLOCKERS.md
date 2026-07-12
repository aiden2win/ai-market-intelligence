# BLOCKERS — 사용자 액션이 필요한 항목

> 최종 갱신: 2026-07-13 (작업 세션 중)

## 1. Neon PostgreSQL 마켓플레이스 약관 동의 (필수, 브라우저 1회 클릭)

**상태**: 차단됨 — CLI가 비대화형 모드에서 약관 동의를 대신할 수 없고, 계정 약관 동의는 소유자만 가능.

**차단 원인**: `vercel integration add neon` 실행 시
`integration_terms_acceptance_required` 응답. 프로덕션 `DATABASE_URL`이 아직 없음.

**사용자가 할 일 (1분)**:

1. 브라우저에서 열기 → **https://vercel.com/aym2wyn-9348s-projects/~/integrations/accept-terms/neon?source=cli**
2. 약관 확인 후 동의

**동의 후 이어서 실행할 명령** (이 저장소 루트에서):

```bash
vercel integration add neon              # 이제 설치 진행됨 (프로젝트 ai-market-intelligence에 연결)
vercel env pull .env.local --yes         # DATABASE_URL 수신
npm run db:push                          # 스키마 생성
# 서버 비밀키 설정 (값은 새로 생성: openssl rand -hex 32)
vercel env add INGEST_API_KEY production
vercel env add CRON_SECRET production
vercel env add ADMIN_PASSWORD production
vercel --prod                            # 재배포
# 실데이터 투입 (Mac .env.local의 SYNC_TARGET_URL을 프로덕션 URL로 설정 후)
npm run openclaw:sync
npx tsx scripts/publish-daily-briefing.ts --force   # 첫 발행
```

**완료 확인 방법**: 프로덕션 URL 접속 → 대시보드에 브리핑·뉴스 표시, `/api/status`가 `latestEditionDate` 반환.

**현재 상태의 프로덕션**: DATABASE_URL이 없으므로 데이터 화면은 "불러오지 못했습니다" 상태로 표시됩니다 (정적 페이지 /methodology, /watchlist UI는 정상). 이는 의도된 안전 동작입니다.

## 2. launchd 동기화 등록 (선택 — 자동화 완성용)

07:45 자동 동기화는 Mac 권한 특성상 사용자 셸에서 등록하는 것을 권장합니다:

```bash
cd ~/Projects/ai-market-intelligence && mkdir -p logs
cp ops/ai.aiden.market-intel-sync.plist ~/Library/LaunchAgents/
launchctl load ~/Library/LaunchAgents/ai.aiden.market-intel-sync.plist
```

등록 전까지는 아침에 `npm run openclaw:sync` 1회 수동 실행으로 동일 결과를 얻습니다.

## 3. (해결됨) 로컬 개발·테스트 DB

Neon 없이도 개발·테스트가 가능하도록 PGlite 임베디드 Postgres를 도입했습니다. 전체 파이프라인(변환→ingest→발행→화면)은 로컬에서 실데이터로 검증 완료.
