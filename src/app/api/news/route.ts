import { NextRequest, NextResponse } from "next/server";
import { listPublishedNews } from "@/db/queries";
import { clampInt, parseDateParam, parseSort } from "@/lib/params";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/news — 발행된 뉴스 조회 (Watchlist 클라이언트 매칭용) */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  try {
    const rows = await listPublishedNews({
      q: sp.get("q")?.slice(0, 200) ?? undefined,
      category: sp.get("category") ?? undefined,
      signal: sp.get("signal") ?? undefined,
      company: sp.get("company") ?? undefined,
      sourceType: sp.get("sourceType") ?? undefined,
      region: sp.get("region") ?? undefined,
      confidence: sp.get("confidence") ?? undefined,
      editionDate: parseDateParam(sp.get("date")),
      dateFrom: parseDateParam(sp.get("from")),
      dateTo: parseDateParam(sp.get("to")),
      sort: parseSort(sp.get("sort")),
      limit: clampInt(sp.get("limit"), 1, 200, 60),
      offset: clampInt(sp.get("offset"), 0, 100_000, 0),
    });
    return NextResponse.json({ ok: true, items: rows });
  } catch {
    return NextResponse.json({ ok: false, error: "query_failed" }, { status: 500 });
  }
}
