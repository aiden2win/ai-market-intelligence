# BLOCKERS — 사용자 액션이 필요한 항목

> 최종 갱신: 2026-07-13 오전 — **현재 차단 항목 없음. 서비스 정상 운영 중.**

## ✅ 전부 해소됨

| 항목 | 상태 |
|---|---|
| Neon 마켓플레이스 약관 동의 | 사용자 완료 (2026-07-13) |
| Neon DB 프로비저닝 (`neon-cinnabar-cable`) + 스키마 생성 | 완료 (`npm run db:push`) |
| 프로덕션 환경변수 (`DATABASE_URL`, `INGEST_API_KEY`, `CRON_SECRET`, `ADMIN_PASSWORD`) | 완료 |
| 프로덕션 배포 + 실데이터 발행 | 완료 — 2026-07-13 edition, 뉴스 34건, 08:49 KST 발행 |
| GitHub 업로드 | https://github.com/aiden2win/ai-market-intelligence |
| Vercel Cron (08:00 KST 발행) | 등록 확인 |
| launchd 동기화 (07:45) | 설치·로드 완료 (`ai.aiden.market-intel-sync`) |

프로덕션: **https://ai-market-intelligence-ebon.vercel.app**

## 운영 참고 사항

- **비밀키 조회 불가 주의**: Vercel의 sensitive 환경변수는 `vercel env pull`로 값을 받을 수 없습니다(빈 값 반환). 로컬 사본은 이 저장소 `.env.local`(git 미추적)에 있으며, 분실 시 새 값으로 회전(rotate)해야 합니다: `vercel env rm <KEY> production --yes` → `printf '%s' "<새값>" | vercel env add <KEY> production` → 재배포. (2026-07-13에 1회 회전 수행함)
- 관리자 비밀번호는 `.env.local`의 `ADMIN_PASSWORD_PROD` 항목.
- `ai-market-intelligence.vercel.app` 도메인은 별개 프로젝트가 선점 — 커스텀 도메인이 필요하면 Vercel 대시보드에서 연결.
- Mac이 07:00~08:00에 절전 상태면 그날 발행이 지연될 수 있음 — 대응·복구 절차는 [OPENCLAW_OPERATIONS.md](OPENCLAW_OPERATIONS.md).
