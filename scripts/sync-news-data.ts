import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadEnv } from "./lib/env";

loadEnv();

/**
 * 2단계: 변환된 배치를 웹서비스 /api/ingest로 전송.
 * - 실행 ID + canonical URL 기준으로 서버가 중복 저장을 방지하므로 재실행해도 안전하다.
 * - 실패 시 지수 백오프로 재시도한다.
 * - 발행 시각(08:00 KST)이 지난 뒤 실행되면 --publish-if-due로 즉시 발행을 트리거할 수 있다.
 *
 * 사용법:
 *   npx tsx scripts/sync-news-data.ts [--file out/batch-YYYY-MM-DD.json] [--publish-if-due]
 *
 * 필요 환경변수: SYNC_TARGET_URL (예: https://<배포도메인>), INGEST_API_KEY
 */

const MAX_RETRIES = 3;

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const target = requiredEnv("SYNC_TARGET_URL").replace(/\/$/, "");
  const apiKey = requiredEnv("INGEST_API_KEY");

  const file = args.file ?? latestBatchFile();
  const path = resolve(process.cwd(), file);
  if (!existsSync(path)) fail(`배치 파일이 없습니다: ${path} — 먼저 process-openclaw-output.ts를 실행하세요.`);

  const payload = JSON.parse(readFileSync(path, "utf-8"));
  console.log(`[sync] ${path} → ${target}/api/ingest (edition ${payload.editionDate}, items ${payload.items?.length})`);

  const result = await withRetry(async (attempt) => {
    const response = await fetch(`${target}/api/ingest`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = JSON.stringify(body).slice(0, 500);
      const retryable = response.status >= 500 || response.status === 429;
      const error = new Error(`HTTP ${response.status} (attempt ${attempt}): ${detail}`);
      (error as Error & { retryable?: boolean }).retryable = retryable;
      throw error;
    }
    return body;
  });

  console.log("[sync] 성공:", JSON.stringify(result.result ?? result));

  if (args["publish-if-due"]) {
    console.log("[sync] 발행 시각 경과 여부 확인 후 발행 트리거...");
    const publishResponse = await fetch(`${target}/api/cron/publish`, {
      headers: { authorization: `Bearer ${apiKey}` },
    });
    const publishBody = await publishResponse.json().catch(() => ({}));
    console.log(`[sync] publish 응답 (${publishResponse.status}):`, JSON.stringify(publishBody));
  }
}

function latestBatchFile(): string {
  // out/에서 가장 최신 날짜의 배치 파일 선택 (수집이 전날 저녁에 돈 경우도 처리)
  const outDir = resolve(process.cwd(), "out");
  if (!existsSync(outDir)) fail("out/ 폴더가 없습니다 — 먼저 process-openclaw-output.ts를 실행하세요.");
  const files = readdirSync(outDir)
    .filter((f) => /^batch-\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .sort();
  if (files.length === 0) fail("out/에 배치 파일이 없습니다 — 먼저 process-openclaw-output.ts를 실행하세요.");
  return `out/${files[files.length - 1]}`;
}

async function withRetry<T>(fn: (attempt: number) => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      return await fn(attempt);
    } catch (error) {
      lastError = error;
      const retryable = (error as Error & { retryable?: boolean }).retryable !== false;
      console.error(`[sync] 시도 ${attempt} 실패:`, error instanceof Error ? error.message : error);
      if (!retryable || attempt === MAX_RETRIES) break;
      const delay = 2 ** attempt * 1_000;
      console.log(`[sync] ${delay / 1000}초 후 재시도...`);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastError;
}

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) fail(`환경변수 ${name}이(가) 설정되지 않았습니다. .env.local을 확인하세요.`);
  return value;
}

function parseArgs(argv: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i].startsWith("--")) {
      const key = argv[i].slice(2);
      const value = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : "true";
      out[key] = value;
      if (value !== "true") i += 1;
    }
  }
  return out;
}

function fail(message: string): never {
  console.error(`[sync] 실패: ${message}`);
  process.exit(1);
}

main().catch((error) => {
  console.error("[sync] 최종 실패:", error instanceof Error ? error.message : error);
  process.exit(1);
});
