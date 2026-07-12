import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadEnv } from "./lib/env";

loadEnv();

/**
 * 1단계: OpenClaw 결과 파일 → 표준 ingest payload 변환.
 *
 * - OpenClaw 결과 파일은 읽기 전용으로만 접근한다.
 * - 변환 결과는 이 저장소의 out/ 폴더에 저장한다 (원본 비손상).
 *
 * 사용법:
 *   npx tsx scripts/process-openclaw-output.ts [--input <path>] [--edition-date YYYY-MM-DD]
 *
 * 기본 입력: $OPENCLAW_OUTPUT_FILE 또는 ~/Projects/ai-news-stand/src/data/live-intelligence.json
 */

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const home = process.env.HOME ?? "";
  const inputPath = resolve(
    args.input ?? process.env.OPENCLAW_OUTPUT_FILE ?? `${home}/Projects/ai-news-stand/src/data/live-intelligence.json`,
  );

  if (!existsSync(inputPath)) {
    fail(`OpenClaw 결과 파일이 없습니다: ${inputPath}`);
  }

  // 파일 생성 완료 확인: 최근 5초 내에 수정 중이면 대기 (부분 파일 방지)
  const stat = statSync(inputPath);
  const ageMs = Date.now() - stat.mtimeMs;
  if (ageMs < 5_000) {
    console.log(`[process] 파일이 방금 수정되었습니다 (${Math.round(ageMs)}ms 전). 5초 대기 후 재확인...`);
    await new Promise((r) => setTimeout(r, 5_000));
    const stat2 = statSync(inputPath);
    if (stat2.mtimeMs !== stat.mtimeMs) {
      fail("파일이 아직 생성 중입니다. 잠시 후 다시 실행하세요.");
    }
  }

  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(inputPath, "utf-8"));
  } catch (error) {
    fail(`JSON 파싱 실패: ${error instanceof Error ? error.message : "unknown"}`);
    return;
  }

  const { transformOpenclawOutput } = await import("../src/lib/transform");
  const { payload, report } = transformOpenclawOutput(raw, {
    editionDate: args["edition-date"],
  });

  const outDir = resolve(process.cwd(), "out");
  mkdirSync(outDir, { recursive: true });
  const outPath = resolve(outDir, `batch-${payload.editionDate}.json`);
  writeFileSync(outPath, JSON.stringify(payload, null, 2));

  console.log("[process] 변환 완료");
  console.log(`  입력: ${inputPath}`);
  console.log(`  출력: ${outPath}`);
  console.log(`  edition: ${payload.editionDate} / runId: ${payload.runId}`);
  console.log(
    `  스토리 ${report.totalInput}건 → 유지 ${report.kept}건 (무효 ${report.droppedInvalid}, URL 중복 제거 ${report.duplicatesRemoved}, 사건 그룹 ${report.groups})`,
  );
  if (report.issues.length > 0) {
    console.log(`  제외 사유: ${report.issues.map((i) => `${i.id}(${i.reason})`).join(", ")}`);
  }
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
  console.error(`[process] 실패: ${message}`);
  process.exit(1);
}

main().catch((error) => {
  console.error("[process] 예기치 못한 오류:", error instanceof Error ? error.message : error);
  process.exit(1);
});
