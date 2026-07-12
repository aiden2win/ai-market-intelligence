import { NextResponse } from "next/server";
import { editionDateOf, SCHEDULE } from "@/lib/config";
import { getTodayEditionStatus } from "@/db/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/status — 오늘 발행 상태 (공개, 내부 오류는 노출하지 않음) */
export async function GET() {
  const today = editionDateOf();
  try {
    const { edition, latestPublished } = await getTodayEditionStatus(today);
    return NextResponse.json({
      ok: true,
      today,
      schedule: SCHEDULE,
      todayStatus: edition?.status ?? "collecting",
      todayPublishedAt: edition?.publishedAt ?? null,
      latestEditionDate: latestPublished?.editionDate ?? null,
      latestPublishedAt: latestPublished?.publishedAt ?? null,
    });
  } catch {
    return NextResponse.json({ ok: false, today, todayStatus: "unknown" }, { status: 500 });
  }
}
