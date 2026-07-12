import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/** 일일 발행 배치 (edition) — 브리핑과 뉴스가 같은 배치 ID로 묶인다 */
export const editions = pgTable(
  "editions",
  {
    id: serial("id").primaryKey(),
    editionDate: text("edition_date").notNull(), // YYYY-MM-DD (Asia/Seoul)
    batchId: text("batch_id").notNull(),
    status: text("status").notNull().default("processing"), // draft|collecting|processing|validation|ready|published|delayed|failed
    briefing: jsonb("briefing"), // BriefingInput + 링크 매핑
    stats: jsonb("stats"), // { totalItems, bySources, byCategory, dedupedCount, rejectedCount }
    generatedAt: timestamp("generated_at", { withTimezone: true }),
    scheduledPublishAt: timestamp("scheduled_publish_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("editions_date_unique").on(t.editionDate)],
);

export const newsItems = pgTable(
  "news_items",
  {
    id: serial("id").primaryKey(),
    externalId: text("external_id").notNull(),
    editionDate: text("edition_date").notNull(),
    batchId: text("batch_id").notNull(),
    title: text("title").notNull(),
    titleKo: text("title_ko"),
    summary: text("summary").notNull(),
    keyPoints: jsonb("key_points").$type<string[]>().notNull().default([]),
    businessImpact: text("business_impact"),
    affectedMarkets: jsonb("affected_markets").$type<string[]>().notNull().default([]),
    watchPoints: text("watch_points"),
    sourceUrl: text("source_url").notNull(),
    canonicalUrl: text("canonical_url").notNull(),
    sourceName: text("source_name").notNull(),
    sourceFeedUrl: text("source_feed_url"),
    author: text("author"),
    sourceType: text("source_type").notNull(),
    region: text("region").notNull().default("global"),
    category: text("category").notNull(),
    signals: jsonb("signals").$type<string[]>().notNull().default([]),
    companies: jsonb("companies").$type<string[]>().notNull().default([]),
    people: jsonb("people").$type<string[]>().notNull().default([]),
    technologies: jsonb("technologies").$type<string[]>().notNull().default([]),
    keywords: jsonb("keywords").$type<string[]>().notNull().default([]),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    collectedAt: timestamp("collected_at", { withTimezone: true }).notNull(),
    importanceScore: integer("importance_score").notNull().default(0),
    sourceReliability: integer("source_reliability").notNull().default(50),
    summaryConfidence: integer("summary_confidence").notNull().default(50),
    confidenceLevel: text("confidence_level").notNull().default("reported"),
    imageUrl: text("image_url"),
    dupGroupId: text("dup_group_id").notNull(),
    isRepresentative: boolean("is_representative").notNull().default(true),
    relatedUrls: jsonb("related_urls")
      .$type<Array<{ sourceName: string; url: string }>>()
      .notNull()
      .default([]),
    status: text("status").notNull().default("ready"), // draft|processing|ready|published|rejected
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("news_canonical_edition_unique").on(t.canonicalUrl, t.editionDate),
    index("news_edition_idx").on(t.editionDate),
    index("news_status_idx").on(t.status),
    index("news_category_idx").on(t.category),
    index("news_importance_idx").on(t.importanceScore),
  ],
);

/** 동기화·발행 실행 로그 */
export const ingestRuns = pgTable(
  "ingest_runs",
  {
    id: serial("id").primaryKey(),
    runId: text("run_id").notNull(),
    editionDate: text("edition_date").notNull(),
    kind: text("kind").notNull().default("ingest"), // ingest|publish
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    itemsReceived: integer("items_received").notNull().default(0),
    itemsInserted: integer("items_inserted").notNull().default(0),
    itemsDuplicate: integer("items_duplicate").notNull().default(0),
    itemsRejected: integer("items_rejected").notNull().default(0),
    scheduledPublishAt: timestamp("scheduled_publish_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    timings: jsonb("timings").$type<Record<string, string>>().notNull().default({}),
    errors: jsonb("errors").$type<Array<{ stage: string; message: string }>>().notNull().default([]),
    status: text("status").notNull().default("running"), // running|ok|failed
  },
  (t) => [uniqueIndex("ingest_runs_run_id_unique").on(t.runId), index("ingest_runs_edition_idx").on(t.editionDate)],
);
