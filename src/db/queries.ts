import { and, desc, eq, gte, ilike, inArray, lte, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { editions, ingestRuns, newsItems } from "@/db/schema";

/** 페이지에서 사용하는 조회 계층. 발행된(published) 데이터만 일반 사용자에게 노출한다. */

export type NewsItemRow = typeof newsItems.$inferSelect;
export type EditionRow = typeof editions.$inferSelect;
export type IngestRunRow = typeof ingestRuns.$inferSelect;

export async function getLatestPublishedEdition(): Promise<EditionRow | null> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(editions)
    .where(eq(editions.status, "published"))
    .orderBy(desc(editions.editionDate))
    .limit(1);
  return rows[0] ?? null;
}

export async function getEditionByDate(date: string): Promise<EditionRow | null> {
  const db = await getDb();
  const rows = await db.select().from(editions).where(eq(editions.editionDate, date)).limit(1);
  return rows[0] ?? null;
}

export async function getTodayEditionStatus(today: string): Promise<{ edition: EditionRow | null; latestPublished: EditionRow | null }> {
  const [edition, latestPublished] = await Promise.all([getEditionByDate(today), getLatestPublishedEdition()]);
  return { edition, latestPublished };
}

export async function listPublishedEditions(limit = 60): Promise<EditionRow[]> {
  const db = await getDb();
  return db
    .select()
    .from(editions)
    .where(eq(editions.status, "published"))
    .orderBy(desc(editions.editionDate))
    .limit(limit);
}

export interface NewsFilter {
  q?: string;
  category?: string;
  signal?: string;
  company?: string;
  sourceType?: string;
  region?: string;
  confidence?: string;
  editionDate?: string;
  dateFrom?: string;
  dateTo?: string;
  representativeOnly?: boolean;
  sort?: "latest" | "importance" | "reliability";
  limit?: number;
  offset?: number;
}

export async function listPublishedNews(filter: NewsFilter = {}): Promise<NewsItemRow[]> {
  const db = await getDb();
  const conditions: SQL[] = [eq(newsItems.status, "published")];

  if (filter.editionDate) conditions.push(eq(newsItems.editionDate, filter.editionDate));
  if (filter.dateFrom) conditions.push(gte(newsItems.editionDate, filter.dateFrom));
  if (filter.dateTo) conditions.push(lte(newsItems.editionDate, filter.dateTo));
  if (filter.category) conditions.push(eq(newsItems.category, filter.category));
  if (filter.sourceType) conditions.push(eq(newsItems.sourceType, filter.sourceType));
  if (filter.region) conditions.push(eq(newsItems.region, filter.region));
  if (filter.confidence) conditions.push(eq(newsItems.confidenceLevel, filter.confidence));
  if (filter.representativeOnly !== false) conditions.push(eq(newsItems.isRepresentative, true));
  if (filter.signal) conditions.push(sql`${newsItems.signals} @> ${JSON.stringify([filter.signal])}::jsonb`);
  if (filter.company) conditions.push(sql`${newsItems.companies} @> ${JSON.stringify([filter.company])}::jsonb`);
  if (filter.q) {
    const like = `%${filter.q}%`;
    const qCond = or(
      ilike(newsItems.title, like),
      ilike(newsItems.titleKo, like),
      ilike(newsItems.summary, like),
      sql`${newsItems.companies}::text ILIKE ${like}`,
      sql`${newsItems.keywords}::text ILIKE ${like}`,
      sql`${newsItems.technologies}::text ILIKE ${like}`,
      sql`${newsItems.people}::text ILIKE ${like}`,
    );
    if (qCond) conditions.push(qCond);
  }

  const orderBy =
    filter.sort === "importance"
      ? [desc(newsItems.importanceScore), desc(newsItems.publishedAt)]
      : filter.sort === "reliability"
        ? [desc(newsItems.sourceReliability), desc(newsItems.importanceScore)]
        : [desc(newsItems.publishedAt), desc(newsItems.importanceScore)];

  // 호출자가 검증하지 않았어도 NaN·음수가 SQL까지 가지 않도록 이중 방어
  const rawLimit = filter.limit ?? 60;
  const limit = Number.isFinite(rawLimit) ? Math.min(200, Math.max(1, Math.trunc(rawLimit))) : 60;
  const rawOffset = filter.offset ?? 0;
  const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.trunc(rawOffset)) : 0;

  return db
    .select()
    .from(newsItems)
    .where(and(...conditions))
    .orderBy(...orderBy)
    .limit(limit)
    .offset(offset);
}

export async function getNewsById(id: number): Promise<NewsItemRow | null> {
  const db = await getDb();
  const rows = await db.select().from(newsItems).where(eq(newsItems.id, id)).limit(1);
  const item = rows[0] ?? null;
  if (!item || item.status !== "published") return null;
  return item;
}

export async function getNewsByGroup(dupGroupId: string, excludeId?: number): Promise<NewsItemRow[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(newsItems)
    .where(and(eq(newsItems.dupGroupId, dupGroupId), eq(newsItems.status, "published")))
    .limit(10);
  return rows.filter((r: NewsItemRow) => r.id !== excludeId);
}

export async function getRelatedNews(item: NewsItemRow, limit = 5): Promise<NewsItemRow[]> {
  const db = await getDb();
  const companies = (item.companies ?? []).slice(0, 3);
  const conditions: SQL[] = [
    eq(newsItems.status, "published"),
    eq(newsItems.isRepresentative, true),
    sql`${newsItems.id} <> ${item.id}`,
    sql`${newsItems.dupGroupId} <> ${item.dupGroupId}`,
  ];
  const rel: SQL[] = [eq(newsItems.category, item.category)];
  for (const c of companies) rel.push(sql`${newsItems.companies} @> ${JSON.stringify([c])}::jsonb`);
  const relCond = or(...rel);
  if (relCond) conditions.push(relCond);
  return db
    .select()
    .from(newsItems)
    .where(and(...conditions))
    .orderBy(desc(newsItems.importanceScore))
    .limit(limit);
}

export interface FacetCount {
  value: string;
  count: number;
}

/** 발행된 뉴스에서 집계 (카테고리/기업/키워드/시그널) */
export async function computeFacets(editionDate?: string): Promise<{
  categories: FacetCount[];
  companies: FacetCount[];
  keywords: FacetCount[];
  signals: FacetCount[];
  totalCount: number;
  sourceCount: number;
}> {
  const rows = await listPublishedNews({ editionDate, limit: 200 });
  const count = (values: string[]): FacetCount[] => {
    const map = new Map<string, number>();
    for (const v of values) {
      if (!v) continue;
      map.set(v, (map.get(v) ?? 0) + 1);
    }
    return [...map.entries()]
      .map(([value, c]) => ({ value, count: c }))
      .sort((a, b) => b.count - a.count);
  };
  return {
    categories: count(rows.map((r) => r.category)),
    companies: count(rows.flatMap((r) => r.companies ?? [])),
    keywords: count(rows.flatMap((r) => r.keywords ?? [])),
    signals: count(rows.flatMap((r) => r.signals ?? [])),
    totalCount: rows.length,
    sourceCount: new Set(rows.map((r) => r.sourceName)).size,
  };
}

export async function listRecentRuns(limit = 20): Promise<IngestRunRow[]> {
  const db = await getDb();
  return db.select().from(ingestRuns).orderBy(desc(ingestRuns.startedAt)).limit(limit);
}

/** 관리자용: 상태 불문 edition 목록 */
export async function listAllEditions(limit = 30): Promise<EditionRow[]> {
  const db = await getDb();
  return db.select().from(editions).orderBy(desc(editions.editionDate)).limit(limit);
}

export async function rejectItem(id: number): Promise<void> {
  const db = await getDb();
  await db.update(newsItems).set({ status: "rejected", updatedAt: new Date() }).where(eq(newsItems.id, id));
}

/**
 * 비공개 처리된 뉴스 복구.
 * 원자적 일일 발행 원칙을 지키기 위해 edition이 발행된 경우에만 published로,
 * 발행 전이면 ready로 되돌린다 (발행 전 아이템이 단독 공개되는 것을 방지).
 */
export async function restoreItem(id: number): Promise<"published" | "ready" | null> {
  const db = await getDb();
  const rows = await db.select().from(newsItems).where(eq(newsItems.id, id)).limit(1);
  const item = rows[0];
  if (!item || item.status !== "rejected") return null;
  const edition = await getEditionByDate(item.editionDate);
  const target = edition?.status === "published" ? "published" : "ready";
  await db.update(newsItems).set({ status: target, updatedAt: new Date() }).where(eq(newsItems.id, id));
  return target;
}

export async function listEditionItemsAdmin(editionDate: string): Promise<NewsItemRow[]> {
  const db = await getDb();
  return db
    .select()
    .from(newsItems)
    .where(and(eq(newsItems.editionDate, editionDate), inArray(newsItems.status, ["ready", "published", "rejected"])))
    .orderBy(desc(newsItems.importanceScore));
}
