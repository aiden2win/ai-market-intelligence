import { z } from "zod";
import { deriveRegion, deriveSignals, mapCategory, mapSourceType } from "./classify";
import { editionDateOf } from "./config";
import { dedupeAndGroup } from "./dedupe";
import { canonicalizeUrl, decodeHtmlEntities } from "./normalize";
import { computeImportance, deriveConfidenceLevel, sourceReliabilityOf, summaryConfidenceOf } from "./scoring";
import { briefingInputSchema, ingestPayloadSchema, type IngestPayload, type NewsItemInput } from "./schemas";

/**
 * OpenClaw AI 뉴스 에이전트 출력(live-intelligence.json) → 표준 ingest payload 변환.
 *
 * 원칙:
 * - 원문에 없는 사실·수치를 만들지 않는다. (분류·점수화는 규칙 기반 가공이며 근거를 Methodology에 공개)
 * - OpenClaw 원본 파일은 읽기만 하고 손대지 않는다.
 * - 누락 필드는 보완 규칙으로 채우되, 채울 수 없으면 비워 둔다 (UI에서 숨김).
 */

/** OpenClaw 출력 스키마 (관찰된 실제 형식 기준, 관대한 파싱) */
export const openclawStorySchema = z.object({
  id: z.string(),
  title: z.string().min(3),
  summary: z.string().default(""),
  url: z.string().url(),
  publisher: z.string().default("Unknown"),
  sourceType: z.string().default("news"),
  sourceUrl: z.string().optional().nullable(),
  publishedAt: z.string().optional().nullable(),
  category: z.string().optional().nullable(),
  topics: z.array(z.string()).default([]),
  entities: z.array(z.string()).default([]),
  importanceScore: z.number().optional().nullable(),
  importance: z.string().optional().nullable(),
  whyItMatters: z.string().optional().nullable(),
  watchlist: z.string().optional().nullable(),
  imageUrl: z.string().optional().nullable(),
});

export const openclawOutputSchema = z.object({
  generatedAt: z.string(),
  automation: z
    .object({
      mode: z.string().optional().nullable(),
      llmApplied: z.boolean().optional().nullable(),
    })
    .partial()
    .optional(),
  brief: z
    .object({
      headline: z.string().default(""),
      summary: z.string().default(""),
      topThemes: z.array(z.string()).default([]),
      mustWatch: z.array(z.string()).default([]),
      editorNote: z.string().optional().nullable(),
    })
    .optional(),
  stats: z.record(z.string(), z.unknown()).optional(),
  sources: z.array(z.record(z.string(), z.unknown())).default([]),
  stories: z.array(openclawStorySchema).min(1),
});
export type OpenclawOutput = z.infer<typeof openclawOutputSchema>;

/** 잘 알려진 기업명 (entities → companies 분류용, 보수적으로 유지) */
const KNOWN_COMPANIES = new Set(
  [
    "openai", "anthropic", "google", "google deepmind", "deepmind", "microsoft", "meta", "apple",
    "nvidia", "amazon", "aws", "xai", "mistral", "cohere", "hugging face", "github", "perplexity",
    "midjourney", "stability ai", "runway", "naver", "kakao", "samsung", "sk hynix", "lg",
    "tsmc", "intel", "amd", "qualcomm", "arm", "oracle", "salesforce", "ibm", "tesla", "deepseek",
    "alibaba", "baidu", "tencent", "bytedance", "softbank", "coreweave", "databricks", "snowflake",
    "scale ai", "figure", "waymo", "cursor", "replit", "vercel", "notion", "zoom", "adobe", "shopify",
  ].map((s) => s.toLowerCase()),
);

const KNOWN_TECHNOLOGIES = new Set(
  [
    "gpt-4", "gpt-5", "chatgpt", "claude", "gemini", "llama", "grok", "copilot", "rag", "llm",
    "agent", "agents", "mcp", "transformer", "diffusion", "sora", "dall-e", "stable diffusion",
    "cuda", "gpu", "tpu", "hbm", "kubernetes", "react", "deepseek-r1", "o1", "o3",
  ].map((s) => s.toLowerCase()),
);

function splitEntities(entities: string[], topics: string[]): {
  companies: string[];
  technologies: string[];
  keywords: string[];
} {
  const companies: string[] = [];
  const technologies: string[] = [];
  const keywords: string[] = [];
  const seen = new Set<string>();
  for (const raw of [...entities, ...topics]) {
    const value = raw.trim();
    const key = value.toLowerCase();
    if (!value || seen.has(key)) continue;
    seen.add(key);
    if (KNOWN_COMPANIES.has(key)) companies.push(value);
    else if (KNOWN_TECHNOLOGIES.has(key)) technologies.push(value);
    else keywords.push(value);
  }
  return { companies, technologies, keywords };
}

export interface TransformOptions {
  editionDate?: string; // 미지정 시 generatedAt의 TIMEZONE 날짜
  runId?: string;
  collectedAt?: string;
}

export interface TransformReport {
  totalInput: number;
  kept: number;
  droppedInvalid: number;
  duplicatesRemoved: number;
  groups: number;
  issues: Array<{ id: string; reason: string }>;
}

export function transformOpenclawOutput(
  raw: unknown,
  options: TransformOptions = {},
): { payload: IngestPayload; report: TransformReport } {
  const parsed = openclawOutputSchema.parse(raw);
  const generatedAt = new Date(parsed.generatedAt);
  if (Number.isNaN(generatedAt.getTime())) {
    throw new Error("generatedAt is not a valid datetime");
  }
  const editionDate = options.editionDate ?? editionDateOf(generatedAt);
  const collectedAt = options.collectedAt ?? generatedAt.toISOString();
  const issues: TransformReport["issues"] = [];

  // 1) 스토리 정리 + 파생 필드
  const prepared = parsed.stories.flatMap((rawStory) => {
    const story = {
      ...rawStory,
      title: decodeHtmlEntities(rawStory.title).trim(),
      summary: decodeHtmlEntities(rawStory.summary || "").trim(),
    };
    const summary = story.summary;
    if (summary.length < 10) {
      issues.push({ id: story.id, reason: "summary_too_short" });
      return [];
    }
    const sourceType = mapSourceType(story.sourceType);
    const category = mapCategory(story.category ?? undefined, story.title, summary);
    const signals = deriveSignals(story.title, summary, category);
    const { companies, technologies, keywords } = splitEntities(story.entities, story.topics);
    const publishedAt = story.publishedAt && !Number.isNaN(new Date(story.publishedAt).getTime())
      ? new Date(story.publishedAt).toISOString()
      : null;
    return [{
      externalId: story.id,
      title: story.title.trim(),
      summary,
      sourceUrl: story.url,
      sourceName: story.publisher,
      sourceFeedUrl: story.sourceUrl && /^https?:/.test(story.sourceUrl) ? story.sourceUrl : null,
      sourceType,
      category,
      signals,
      companies,
      technologies,
      keywords,
      publishedAt,
      agentScore: story.importanceScore ?? null,
      businessImpact: story.whyItMatters?.trim() || null,
      watchPoints: story.watchlist?.trim() || null,
      imageUrl: story.imageUrl && /^https?:/.test(story.imageUrl) ? story.imageUrl : null,
    }];
  });

  // 2) 중복 제거·사건 그룹화
  const deduped = dedupeAndGroup(prepared);
  const duplicatesRemoved = prepared.length - new Set(deduped.map((d) => d.canonicalUrl)).size;

  // 3) 표준 아이템 생성 (점수·신뢰도 계산)
  const items: NewsItemInput[] = deduped.map((entry) => {
    const s = entry.item;
    const crossSourceCount = entry.groupSize;
    const importanceScore = computeImportance({
      agentScore: s.agentScore,
      sourceType: s.sourceType,
      sourceName: s.sourceName,
      signals: s.signals,
      companies: s.companies,
      publishedAt: s.publishedAt,
      collectedAt,
      crossSourceCount,
    });
    return {
      externalId: s.externalId,
      title: s.title,
      titleKo: null, // 한국어 제목은 에이전트가 제공할 때만 사용 (기계 번역으로 만들지 않는다)
      summary: s.summary,
      keyPoints: [],
      businessImpact: s.businessImpact,
      affectedMarkets: [],
      watchPoints: s.watchPoints,
      sourceUrl: s.sourceUrl,
      canonicalUrl: canonicalizeUrl(s.sourceUrl),
      sourceName: s.sourceName,
      sourceFeedUrl: s.sourceFeedUrl,
      author: null,
      sourceType: s.sourceType,
      region: deriveRegion(s.title, s.summary, s.sourceName),
      category: s.category,
      signals: s.signals,
      companies: s.companies,
      people: [],
      technologies: s.technologies,
      keywords: s.keywords,
      publishedAt: s.publishedAt,
      collectedAt,
      importanceScore,
      sourceReliability: sourceReliabilityOf(s.sourceName, s.sourceType),
      summaryConfidence: summaryConfidenceOf({ summary: s.summary, publishedAt: s.publishedAt, businessImpact: s.businessImpact }),
      confidenceLevel: deriveConfidenceLevel(s.sourceType, crossSourceCount),
      imageUrl: s.imageUrl,
      dupGroupId: entry.dupGroupId,
      isRepresentative: entry.isRepresentative,
      relatedUrls: entry.relatedUrls,
    };
  });

  // 4) 브리핑 변환 (mustWatch 문자열 → 대표 아이템 externalId 매핑 시도)
  const brief = parsed.brief
    ? {
        ...parsed.brief,
        headline: decodeHtmlEntities(parsed.brief.headline ?? ""),
        summary: decodeHtmlEntities(parsed.brief.summary ?? ""),
        mustWatch: (parsed.brief.mustWatch ?? []).map(decodeHtmlEntities),
        editorNote: parsed.brief.editorNote ? decodeHtmlEntities(parsed.brief.editorNote) : parsed.brief.editorNote,
      }
    : parsed.brief;
  const mustWatch = (brief?.mustWatch ?? []).map((label) => {
    const match = items.find(
      (item) => item.isRepresentative && label.toLowerCase().includes(item.title.slice(0, 40).toLowerCase()),
    ) ?? items.find((item) => label.toLowerCase().includes(item.sourceName.toLowerCase()) && label.toLowerCase().includes(item.title.split(" ").slice(0, 4).join(" ").toLowerCase()));
    return { label, externalId: match?.externalId ?? null };
  });

  const briefing = briefingInputSchema.parse({
    headline: brief?.headline || `${editionDate} AI 산업 브리핑`,
    summary: brief?.summary || "요약이 제공되지 않았습니다.",
    topThemes: brief?.topThemes ?? [],
    mustWatch,
    keyTakeaways: [],
    editorNote: brief?.editorNote ?? null,
  });

  const payload = ingestPayloadSchema.parse({
    runId: options.runId ?? `openclaw-${editionDate}-${generatedAt.getTime()}`,
    editionDate,
    generatedAt: generatedAt.toISOString(),
    agent: {
      name: "openclaw-news-agent",
      mode: parsed.automation?.mode ?? null,
      llmApplied: parsed.automation?.llmApplied ?? null,
    },
    briefing,
    items,
    sourceStats: (parsed.sources ?? []).map((s) => ({
      sourceName: String(s.name ?? s.publisher ?? "unknown"),
      fetched: Number(s.count ?? s.fetched ?? 0) || 0,
      errors: Number(s.errors ?? 0) || 0,
    })),
  });

  return {
    payload,
    report: {
      totalInput: parsed.stories.length,
      kept: items.length,
      droppedInvalid: parsed.stories.length - prepared.length,
      duplicatesRemoved,
      groups: new Set(items.map((i) => i.dupGroupId)).size,
      issues,
    },
  };
}
