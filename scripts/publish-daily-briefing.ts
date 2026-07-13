import { loadEnv } from "./lib/env";

loadEnv();

/**
 * 3단계(보조): 수동 발행 트리거.
 * 기본 발행은 Vercel Cron(매일 08:00 KST)이 수행한다.
 * 지연 복구·재발행이 필요할 때 로컬에서 실행한다.
 *
 * 사용법:
 *   npx tsx scripts/publish-daily-briefing.ts [--force]
 *   --force: 발행 시각 이전이라도 ready 배치를 즉시 발행 (검증 통과 배치만)
 */

async function main() {
  const force = process.argv.includes("--force");
  const target = requiredEnv("SYNC_TARGET_URL").replace(/\/$/, "");
  const apiKey = requiredEnv("INGEST_API_KEY");

  const url = `${target}/api/cron/publish${force ? "?force=1" : ""}`;
  const response = await fetch(url, { headers: { authorization: `Bearer ${apiKey}` } });
  const body = await response.json().catch(() => ({}));
  console.log(`[publish] HTTP ${response.status}:`, JSON.stringify(body, null, 2));
  if (!response.ok) process.exit(1);
}

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`[publish] 환경변수 ${name}이(가) 설정되지 않았습니다.`);
    process.exit(1);
  }
  return value;
}

main().catch((error) => {
  console.error("[publish] 실패:", error instanceof Error ? error.message : error);
  process.exit(1);
});
