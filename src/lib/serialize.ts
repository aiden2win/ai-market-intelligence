import type { NewsCardData } from "@/components/NewsCard";
import type { NewsItemRow } from "@/db/queries";

/** DB row → 클라이언트 컴포넌트 직렬화 데이터 */
export function toCardData(row: NewsItemRow, highlight = false): NewsCardData {
  return {
    id: row.id,
    title: row.title,
    titleKo: row.titleKo,
    summary: row.summary,
    businessImpact: row.businessImpact,
    sourceName: row.sourceName,
    sourceUrl: row.sourceUrl,
    sourceType: row.sourceType,
    category: row.category,
    signals: row.signals ?? [],
    companies: row.companies ?? [],
    importanceScore: row.importanceScore,
    confidenceLevel: row.confidenceLevel,
    publishedAt: row.publishedAt ? new Date(row.publishedAt).toISOString() : null,
    relatedUrls: row.relatedUrls ?? [],
    highlight,
  };
}
