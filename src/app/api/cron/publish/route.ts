import { NextRequest, NextResponse } from "next/server";
import { publishDue } from "@/lib/pipeline";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/cron/publish — 매일 발행 시각(기본 08:00 KST)에 Vercel Cron이 호출.
 * ready 상태의 당일 배치를 원자적으로 발행한다.
 * 준비되지 않았으면 발행하지 않고 지연 상태만 기록한다 (기존 브리핑 유지).
 *
 * 인증: Vercel Cron이 보내는 Authorization: Bearer ${CRON_SECRET}
 *       또는 수동 호출 시 ?key=${INGEST_API_KEY} (동기화 스크립트의 지연 발행용)
 */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const ingestKey = process.env.INGEST_API_KEY;
  const auth = request.headers.get("authorization") ?? "";
  const keyParam = request.nextUrl.searchParams.get("key") ?? "";

  const isCron = Boolean(cronSecret) && auth === `Bearer ${cronSecret}`;
  const isManual = Boolean(ingestKey) && keyParam === ingestKey;
  if (!isCron && !isManual) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const force = request.nextUrl.searchParams.get("force") === "1" && isManual;

  try {
    const result = await publishDue({ force });
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    console.error("[publish] failed:", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ ok: false, error: "publish_failed" }, { status: 500 });
  }
}
