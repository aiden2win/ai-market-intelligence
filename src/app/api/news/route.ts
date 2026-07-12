import { NextRequest, NextResponse } from "next/server";
import { listPublishedNews } from "@/db/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/news — 발행된 뉴스 조회 (Watchlist 클라이언트 매칭용) */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  try {
    const rows = await listPublishedNews({
      q: sp.get("q") ?? undefined,
      category: sp.get("category") ?? undefined,
      signal: sp.get("signal") ?? undefined,
      company: sp.get("company") ?? undefined,
      sourceType: sp.get("sourceType") ?? undefined,
      region: sp.get("region") ?? undefined,
      confidence: sp.get("confidence") ?? undefined,
      editionDate: sp.get("date") ?? undefined,
      dateFrom: sp.get("from") ?? undefined,
      dateTo: sp.get("to") ?? undefined,
      sort: (sp.get("sort") as "latest" | "importance" | "reliability") ?? "latest",
      limit: Number(sp.get("limit") ?? 60),
      offset: Number(sp.get("offset") ?? 0),
    });
    return NextResponse.json({ ok: true, items: rows });
  } catch {
    return NextResponse.json({ ok: false, error: "query_failed" }, { status: 500 });
  }
}
