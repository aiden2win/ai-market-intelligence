# OPENCLAW_OPERATIONS — 일일 운영 가이드

이 서비스의 뉴스 수집은 **Mac 로컬 환경**에 의존합니다. 이 문서는 운영자가 매일/문제 발생 시 수행하는 작업을 정리합니다.

## 정상 동작 시 매일 흐름 (자동)

| 시각 (KST) | 주체 | 작업 |
|---|---|---|
| 07:00 | OpenClaw 크론 `AI News Stand Daily` | 뉴스 수집·요약, `live-intelligence.json` 생성 |
| 07:45 | launchd `ai.aiden.market-intel-sync` | 변환·검증 → `/api/ingest` 전송 (ready 상태) |
| 08:00 | Vercel Cron | ready 배치를 원자적으로 발행 |

## OpenClaw 상태 확인

```bash
# 서비스 살아있는지
launchctl list | grep openclaw            # gateway / node 2개
openclaw cron list                        # "AI News Stand Daily" Next/Last/Status 확인

# 오늘 결과 파일이 생성됐는지
ls -la ~/Projects/ai-news-stand/src/data/live-intelligence.json   # mtime이 오늘 07시대인지
```

ChatGPT 로그인 상태는 OpenClaw 대시보드(세션 화면)에서 확인합니다. 세션이 만료되면 크론 잡의 Last Status가 실패로 표시되고 결과 파일이 갱신되지 않습니다 → OpenClaw 대시보드에서 재로그인 후 아래 "수동 수집"을 실행하세요.

## 수동 실행

```bash
# 1) 수집을 다시 돌리기 (OpenClaw 쪽, ai-news-stand 프로젝트)
cd ~/Projects/ai-news-stand && npm run agent:run

# 2) 웹서비스로 동기화 (이 저장소)
cd ~/Projects/ai-market-intelligence
npm run openclaw:sync        # 변환 + 전송 + (발행 시각 경과 시) 발행 트리거

# 3) 발행만 다시 트리거
npm run openclaw:publish             # 08:00 이후면 발행
npx tsx scripts/publish-daily-briefing.ts --force   # 시각 무관 강제 발행 (ready 배치 한정)
```

필요 환경변수 (이 저장소 `.env.local`): `SYNC_TARGET_URL`, `INGEST_API_KEY`, 선택 `OPENCLAW_OUTPUT_FILE`.

## 자동 동기화(launchd) 설치 — 07:45

```bash
cd ~/Projects/ai-market-intelligence
mkdir -p logs
cp ops/ai.aiden.market-intel-sync.plist ~/Library/LaunchAgents/
launchctl load ~/Library/LaunchAgents/ai.aiden.market-intel-sync.plist

# 확인
launchctl list | grep market-intel
# 즉시 1회 실행해보기
launchctl start ai.aiden.market-intel-sync && tail -f logs/sync.log
```

해제: `launchctl unload ~/Library/LaunchAgents/ai.aiden.market-intel-sync.plist`

## Mac 절전·재부팅 주의사항

- launchd `StartCalendarInterval`은 **절전 중이면 실행되지 않고, 깨어날 때 밀린 작업을 1회 실행**합니다. 07:00~08:00 사이 Mac이 깨어 있어야 정시 발행이 됩니다.
  - 권장: 시스템 설정 → 배터리/에너지 → "전원 어댑터 연결 시 잠자기 방지" 또는 `sudo pmset repeat wakeorpoweron MTWRFSU 06:55:00`
- 재부팅 후: OpenClaw gateway/node는 `RunAtLoad`로 자동 시작됩니다. `launchctl list | grep -E "openclaw|market-intel"`로 3개 항목을 확인하세요.
- Mac이 하루 종일 꺼져 있던 경우: 웹사이트는 마지막 발행본을 유지하고 "업데이트 중" 배너를 표시합니다. Mac을 켠 뒤 `npm run openclaw:sync` 한 번이면 그날 브리핑이 발행됩니다 (08:00 경과 시 자동 발행 트리거 포함).

## 장애 대응 요약

| 증상 | 원인 후보 | 조치 |
|---|---|---|
| 사이트가 "업데이트 중"에서 멈춤 | 수집 미실행 / 동기화 실패 | `openclaw cron list` Last 확인 → 수동 수집·동기화 |
| sync 401 오류 | INGEST_API_KEY 불일치 | Vercel 환경변수와 `.env.local` 대조 |
| sync 422 오류 | OpenClaw 출력 형식 변경 | `logs/sync.log`의 필드 경로 확인, `src/lib/transform.ts` 스키마 갱신 |
| 발행됐는데 뉴스 0건 | 아이템 검증 전부 실패 | 관리자 화면 실행 기록의 rejected 수 확인 |
| ChatGPT 세션 만료 | OpenClaw 로그인 필요 | OpenClaw 대시보드에서 재로그인 |

## 당일 브리핑 재생성

1. `~/Projects/ai-news-stand && npm run agent:run` (새 결과 파일 생성)
2. `~/Projects/ai-market-intelligence && npm run openclaw:sync`
   - 같은 URL 뉴스는 중복으로 스킵되고, 새 뉴스만 추가됩니다. 브리핑 텍스트는 최신 파일 기준으로 갱신됩니다.
3. 이미 발행된 edition이면 추가 뉴스는 즉시 공개(수시 업데이트)됩니다.
