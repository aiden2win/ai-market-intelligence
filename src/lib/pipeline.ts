import { and, desc, eq, inArray, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { editions, ingestRuns, newsItems } from "@/db/schema";
import { editionDateOf, isPastPublishTime, SCHEDULE, TIMEZONE } from "./config";
import type { IngestPayload } from "./schemas";
import { sanitizeText } from "./normalize";

/**
 * 수집(ingest) → 발행(publish) 파이프라인 코어.
 * - ingest: 검증된 배치를 저장하고 edition을 ready로 만든다 (사용자에게는 아직 비공개)
 * - publish: ready 상태의 edition을 원자적으로 published로 전환한다
 */

export interface IngestResult {
  runId: string;
  editionDate: string;
  batchId: string;
  received: number;
  inserted: number;
  duplicates: number;
  editionStatus: string;
}

export async function ingestBatch(payload: IngestPayload): Promise<IngestResult> {
  const db = await getDb();

  // 실행 ID 기반 중복 요청 방지 (재실행 시 이미 처리된 run이면 그대로 반환)
  const existingRun = await db.select().from(ingestRuns).where(eq(ingestRuns.runId, payload.runId)).limit(1);
  if (existingRun.length > 0 && existingRun[0].status === "ok") {
    return {
      runId: payload.runId,
      editionDate: payload.editionDate,
      batchId: `batch-${payload.editionDate}`,
      received: payload.items.length,
      inserted: 0,
      duplicates: payload.items.length,
      editionStatus: "unchanged",
    };
  }

  const batchId = `batch-${payload.editionDate}-${payload.runId.slice(0, 8)}`;
  const startedAt = new Date();

  if (existingRun.length === 0) {
    await db.insert(ingestRuns).values({
      runId: payload.runId,
      editionDate: payload.editionDate,
      kind: "ingest",
      itemsReceived: payload.items.length,
      timings: payload.timings ?? {},
      status: "running",
    });
  }

  let inserted = 0;
  let duplicates = 0;

  for (const item of payload.items) {
    const existing = await db
      .select({ id: newsItems.id })
      .from(newsItems)
      .where(and(eq(newsItems.canonicalUrl, item.canonicalUrl), eq(newsItems.editionDate, payload.editionDate)))
      .limit(1);
    if (existing.length > 0) {
      duplicates += 1;
      continue;
    }
    await db.insert(newsItems).values({
      externalId: item.externalId,
      editionDate: payload.editionDate,
      batchId,
      title: sanitizeText(item.title, 500),
      titleKo: item.titleKo ? sanitizeText(item.titleKo, 500) : null,
      summary: sanitizeText(item.summary),
      keyPoints: item.keyPoints.map((k) => sanitizeText(k, 500)),
      businessImpact: item.businessImpact ? sanitizeText(item.businessImpact) : null,
      affectedMarkets: item.affectedMarkets,
      watchPoints: item.watchPoints ? sanitizeText(item.watchPoints) : null,
      sourceUrl: item.sourceUrl,
      canonicalUrl: item.canonicalUrl,
      sourceName: sanitizeText(item.sourceName, 200),
      sourceFeedUrl: item.sourceFeedUrl ?? null,
      author: item.author ? sanitizeText(item.author, 200) : null,
      sourceType: item.sourceType,
      region: item.region,
      category: item.category,
      signals: item.signals,
      companies: item.companies,
      people: item.people,
      technologies: item.technologies,
      keywords: item.keywords,
      publishedAt: item.publishedAt ? new Date(item.publishedAt) : null,
      collectedAt: new Date(item.collectedAt),
      importanceScore: item.importanceScore,
      sourceReliability: item.sourceReliability,
      summaryConfidence: item.summaryConfidence,
      confidenceLevel: item.confidenceLevel,
      imageUrl: item.imageUrl ?? null,
      dupGroupId: item.dupGroupId,
      isRepresentative: item.isRepresentative,
      relatedUrls: item.relatedUrls,
      status: "ready",
    });
    inserted += 1;
  }

  // 발행 예정 시각 (오늘 TIMEZONE 기준 publishTime)
  const scheduledPublishAt = scheduledPublishAtFor(payload.editionDate);

  const stats = {
    totalItems: inserted + duplicates,
    inserted,
    duplicates,
    sourceStats: payload.sourceStats,
    agent: payload.agent ?? null,
  };

  const existingEdition = await db
    .select()
    .from(editions)
    .where(eq(editions.editionDate, payload.editionDate))
    .limit(1);

  if (existingEdition.length === 0) {
    await db.insert(editions).values({
      editionDate: payload.editionDate,
      batchId,
      status: "ready",
      briefing: payload.briefing,
      stats,
      generatedAt: new Date(payload.generatedAt),
      scheduledPublishAt,
    });
  } else {
    // 이미 발행된 edition에 추가 배치가 들어오면: 아이템은 저장되고(위), 발행 상태는 유지
    const keepPublished = existingEdition[0].status === "published";
    await db
      .update(editions)
      .set({
        briefing: payload.briefing,
        stats,
        generatedAt: new Date(payload.generatedAt),
        status: keepPublished ? "published" : "ready",
        updatedAt: new Date(),
      })
      .where(eq(editions.editionDate, payload.editionDate));
    if (keepPublished) {
      // 발행 이후 도착한 추가 뉴스는 즉시 published로 전환 (수시 업데이트)
      await db
        .update(newsItems)
        .set({ status: "published", updatedAt: new Date() })
        .where(and(eq(newsItems.editionDate, payload.editionDate), eq(newsItems.status, "ready")));
    }
  }

  await db
    .update(ingestRuns)
    .set({
      finishedAt: new Date(),
      itemsReceived: payload.items.length,
      itemsInserted: inserted,
      itemsDuplicate: duplicates,
      scheduledPublishAt,
      timings: { ...(payload.timings ?? {}), ingestStartedAt: startedAt.toISOString(), ingestFinishedAt: new Date().toISOString() },
      status: "ok",
    })
    .where(eq(ingestRuns.runId, payload.runId));

  const editionStatus = existingEdition.length > 0 && existingEdition[0].status === "published" ? "published" : "ready";
  return { runId: payload.runId, editionDate: payload.editionDate, batchId, received: payload.items.length, inserted, duplicates, editionStatus };
}

function scheduledPublishAtFor(editionDate: string): Date {
  // editionDate + publishTime을 TIMEZONE 기준으로 해석
  const [h, m] = SCHEDULE.publishTime.split(":").map(Number);
  // TIMEZONE 오프셋 계산 (KST 고정 +09:00이지만 일반화)
  const probe = new Date(`${editionDate}T12:00:00Z`);
  const offsetMin = tzOffsetMinutes(probe);
  const utcMillis = Date.UTC(
    Number(editionDate.slice(0, 4)),
    Number(editionDate.slice(5, 7)) - 1,
    Number(editionDate.slice(8, 10)),
    h,
    m,
  );
  return new Date(utcMillis - offsetMin * 60_000);
}

function tzOffsetMinutes(date: Date): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: TIMEZONE,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = Object.fromEntries(dtf.formatToParts(date).map((p) => [p.type, p.value]));
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour === "24" ? "0" : parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
  return Math.round((asUtc - date.getTime()) / 60_000);
}

export interface PublishResult {
  published: boolean;
  editionDate: string | null;
  reason: string;
  publishedAt?: string;
}

/**
 * 원자적 발행: 오늘(또는 그 이전) ready 상태 edition을 published로 전환.
 * - 발행 시각 이전이면 force=true일 때만 발행
 * - ready edition이 없으면 지연 상태 기록 (기존 발행본은 유지)
 */
export async function publishDue(options: { force?: boolean; now?: Date } = {}): Promise<PublishResult> {
  const db = await getDb();
  const now = options.now ?? new Date();
  const today = editionDateOf(now);

  const candidates = await db
    .select()
    .from(editions)
    .where(and(eq(editions.status, "ready"), lte(editions.editionDate, today)))
    .orderBy(desc(editions.editionDate))
    .limit(1);

  if (candidates.length === 0) {
    // 오늘 edition이 아예 없거나 준비 안 됨 → 지연 표시 (이미 발행된 오늘 edition이 있으면 그대로)
    const todayEdition = await db.select().from(editions).where(eq(editions.editionDate, today)).limit(1);
    if (todayEdition.length > 0 && todayEdition[0].status === "published") {
      return { published: false, editionDate: today, reason: "already_published" };
    }
    if (isPastPublishTime(now)) {
      if (todayEdition.length === 0) {
        await db.insert(editions).values({
          editionDate: today,
          batchId: `pending-${today}`,
          status: "delayed",
          scheduledPublishAt: scheduledPublishAtFor(today),
        });
      } else if (todayEdition[0].status !== "published") {
        await db.update(editions).set({ status: "delayed", updatedAt: new Date() }).where(eq(editions.editionDate, today));
      }
      return { published: false, editionDate: today, reason: "not_ready_marked_delayed" };
    }
    return { published: false, editionDate: today, reason: "not_ready_before_publish_time" };
  }

  const edition = candidates[0];
  const isDue = edition.editionDate < today || isPastPublishTime(now);
  if (!isDue && !options.force) {
    return { published: false, editionDate: edition.editionDate, reason: "before_publish_time" };
  }

  const publishedAt = new Date();
  // 아이템·edition·실행기록을 하나의 원자적 단위로 전환 (부분 발행 방지)
  await runAtomic(db, (x) => [
    x
      .update(newsItems)
      .set({ status: "published", updatedAt: publishedAt })
      .where(and(eq(newsItems.editionDate, edition.editionDate), inArray(newsItems.status, ["ready"]))),
    x
      .update(editions)
      .set({ status: "published", publishedAt, updatedAt: publishedAt })
      .where(and(eq(editions.editionDate, edition.editionDate), eq(editions.status, "ready"))),
    x.insert(ingestRuns).values({
      runId: `publish-${edition.editionDate}-${publishedAt.getTime()}`,
      editionDate: edition.editionDate,
      kind: "publish",
      itemsReceived: 0,
      scheduledPublishAt: edition.scheduledPublishAt,
      publishedAt,
      finishedAt: publishedAt,
      status: "ok",
      timings: {
        scheduledPublishAt: edition.scheduledPublishAt?.toISOString?.() ?? "",
        actualPublishedAt: publishedAt.toISOString(),
      },
    }),
  ]);

  return { published: true, editionDate: edition.editionDate, reason: options.force ? "forced" : "scheduled", publishedAt: publishedAt.toISOString() };
}

/**
 * 여러 쿼리를 원자적으로 실행.
 * - neon-http 드라이버: 트랜잭션 미지원 → db.batch() (단일 요청, 암묵적 트랜잭션)
 * - PGlite(개발/테스트): db.transaction()
 * 쿼리는 지연 실행(thenable)이므로 build에서 await 없이 만들어 전달한다.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function runAtomic(db: any, build: (x: any) => any[]): Promise<void> {
  if (typeof db.batch === "function") {
    const queries = build(db);
    await db.batch(queries as [unknown, ...unknown[]]);
    return;
  }
  if (typeof db.transaction === "function") {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await db.transaction(async (tx: any) => {
      for (const query of build(tx)) await query;
    });
    return;
  }
  throw new Error("database driver supports neither batch nor transaction");
}

/** SQL count 헬퍼 */
export const countExpr = sql<number>`count(*)`;
