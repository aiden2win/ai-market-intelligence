import { z } from "zod";
import { CATEGORIES, CONFIDENCE_LEVELS, REGIONS, SIGNALS, SOURCE_TYPES } from "./taxonomy";

/** ingest로 들어오는 표준 뉴스 아이템 (동기화 스크립트가 생성) */
export const newsItemInputSchema = z.object({
  externalId: z.string().min(1).max(200),
  title: z.string().min(3).max(500),
  titleKo: z.string().max(500).optional().nullable(),
  summary: z.string().min(10).max(4000),
  keyPoints: z.array(z.string().min(1).max(500)).max(3).default([]),
  businessImpact: z.string().max(4000).optional().nullable(),
  affectedMarkets: z.array(z.string().max(120)).max(12).default([]),
  watchPoints: z.string().max(4000).optional().nullable(),
  sourceUrl: z.string().url().max(2000),
  canonicalUrl: z.string().url().max(2000),
  sourceName: z.string().min(1).max(200),
  sourceFeedUrl: z.string().url().max(2000).optional().nullable(),
  author: z.string().max(200).optional().nullable(),
  sourceType: z.enum(SOURCE_TYPES),
  region: z.enum(REGIONS).default("global"),
  category: z.enum(CATEGORIES),
  signals: z.array(z.enum(SIGNALS)).max(6).default([]),
  companies: z.array(z.string().max(120)).max(20).default([]),
  people: z.array(z.string().max(120)).max(20).default([]),
  technologies: z.array(z.string().max(120)).max(20).default([]),
  keywords: z.array(z.string().max(80)).max(30).default([]),
  publishedAt: z.string().datetime({ offset: true }).optional().nullable(),
  collectedAt: z.string().datetime({ offset: true }),
  importanceScore: z.number().int().min(0).max(100),
  sourceReliability: z.number().int().min(0).max(100),
  summaryConfidence: z.number().int().min(0).max(100),
  confidenceLevel: z.enum(CONFIDENCE_LEVELS),
  imageUrl: z.string().url().max(2000).optional().nullable(),
  dupGroupId: z.string().max(200),
  isRepresentative: z.boolean().default(true),
  relatedUrls: z
    .array(z.object({ sourceName: z.string().max(200), url: z.string().url().max(2000) }))
    .max(20)
    .default([]),
});
export type NewsItemInput = z.infer<typeof newsItemInputSchema>;

export const briefingInputSchema = z.object({
  headline: z.string().min(3).max(500),
  summary: z.string().min(10).max(6000),
  topThemes: z.array(z.string().max(120)).max(10).default([]),
  mustWatch: z
    .array(
      z.object({
        label: z.string().max(500),
        externalId: z.string().max(200).optional().nullable(),
      }),
    )
    .max(10)
    .default([]),
  keyTakeaways: z.array(z.string().max(1000)).max(5).default([]),
  editorNote: z.string().max(2000).optional().nullable(),
});
export type BriefingInput = z.infer<typeof briefingInputSchema>;

/** POST /api/ingest 요청 본문 */
export const ingestPayloadSchema = z.object({
  runId: z.string().min(8).max(200),
  editionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  generatedAt: z.string().datetime({ offset: true }),
  collectionWindow: z
    .object({
      start: z.string().datetime({ offset: true }).optional().nullable(),
      end: z.string().datetime({ offset: true }).optional().nullable(),
    })
    .optional(),
  agent: z
    .object({
      name: z.string().max(200).default("openclaw-news-agent"),
      mode: z.string().max(200).optional().nullable(),
      llmApplied: z.boolean().optional().nullable(),
    })
    .optional(),
  briefing: briefingInputSchema,
  items: z.array(newsItemInputSchema).min(1).max(500),
  sourceStats: z
    .array(
      z.object({
        sourceName: z.string().max(200),
        fetched: z.number().int().min(0),
        errors: z.number().int().min(0).default(0),
      }),
    )
    .default([]),
  timings: z.record(z.string(), z.string().datetime({ offset: true })).optional(),
});
export type IngestPayload = z.infer<typeof ingestPayloadSchema>;

/** 요청 크기 제한 (bytes) — 라우트에서 검사 */
export const MAX_INGEST_BYTES = 4 * 1024 * 1024;
