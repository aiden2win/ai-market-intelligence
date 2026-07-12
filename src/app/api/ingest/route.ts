import { NextRequest, NextResponse } from "next/server";
import { ingestPayloadSchema, MAX_INGEST_BYTES } from "@/lib/schemas";
import { ingestBatch } from "@/lib/pipeline";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/ingest — 로컬 동기화 스크립트 전용 엔드포인트.
 * OpenClaw가 직접 호출하는 것이 아니라, OpenClaw 결과 파일을 읽은
 * 동기화 스크립트가 표준 스키마로 변환해 전달한다.
 * 인증: Authorization: Bearer ${INGEST_API_KEY}
 */

// 서버리스 인스턴스 단위 간이 rate limit (보조 수단 — 문서화된 한계)
const hits = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 30; // 분당
function rateLimited(key: string): boolean {
  const now = Date.now();
  const bucket = hits.get(key);
  if (!bucket || bucket.resetAt < now) {
    hits.set(key, { count: 1, resetAt: now + 60_000 });
    return false;
  }
  bucket.count += 1;
  return bucket.count > RATE_LIMIT;
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.INGEST_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ ok: false, error: "ingest_not_configured" }, { status: 503 });
  }

  const auth = request.headers.get("authorization") ?? "";
  if (auth !== `Bearer ${apiKey}`) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (rateLimited(`ingest:${ip}`)) {
    return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > MAX_INGEST_BYTES) {
    return NextResponse.json({ ok: false, error: "payload_too_large" }, { status: 413 });
  }

  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_INGEST_BYTES) {
      return NextResponse.json({ ok: false, error: "payload_too_large" }, { status: 413 });
    }
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const parsed = ingestPayloadSchema.safeParse(body);
  if (!parsed.success) {
    // 검증 실패 상세는 필드 경로만 반환 (원문 데이터를 로그로 흘리지 않는다)
    const issues = parsed.error.issues.slice(0, 20).map((i) => ({ path: i.path.join("."), code: i.code }));
    return NextResponse.json({ ok: false, error: "validation_failed", issues }, { status: 422 });
  }

  try {
    const result = await ingestBatch(parsed.data);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    console.error("[ingest] failed:", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ ok: false, error: "ingest_failed" }, { status: 500 });
  }
}
