import { canonicalizeUrl, titleSimilarity } from "./normalize";
import { sourceReliabilityOf } from "./scoring";
import type { SourceType } from "./taxonomy";

/**
 * 중복 제거·사건 그룹화.
 * 기준: canonical URL 일치 → 확정 중복.
 * 제목 유사도 + 기업 겹침 + 게시 시점(72h) 조합 → 동일 사건 그룹.
 * 그룹 대표는 공식 발표 > 출처 신뢰도 > 원문 충실도(요약 길이) > 최초 보도 순으로 선정.
 */

export interface DedupeCandidate {
  externalId: string;
  title: string;
  summary: string;
  sourceUrl: string;
  sourceName: string;
  sourceType: SourceType;
  companies: string[];
  publishedAt?: string | null;
}

export interface DedupeResultItem<T> {
  item: T;
  canonicalUrl: string;
  dupGroupId: string;
  isRepresentative: boolean;
  groupSize: number;
  relatedUrls: Array<{ sourceName: string; url: string }>;
}

const SIMILARITY_THRESHOLD = 0.55;
const TIME_WINDOW_MS = 72 * 36e5;
const TIGHT_WINDOW_MS = 48 * 36e5;

function withinWindow(a: DedupeCandidate, b: DedupeCandidate, windowMs: number): boolean {
  const ta = a.publishedAt ? new Date(a.publishedAt).getTime() : null;
  const tb = b.publishedAt ? new Date(b.publishedAt).getTime() : null;
  if (ta == null || tb == null) return true;
  return Math.abs(ta - tb) <= windowMs;
}

function sharedCompanyCount(a: DedupeCandidate, b: DedupeCandidate): number {
  const companiesA = new Set(a.companies.map((c) => c.toLowerCase()));
  return b.companies.filter((c) => companiesA.has(c.toLowerCase())).length;
}

function sameEvent(a: DedupeCandidate, b: DedupeCandidate): boolean {
  const sim = titleSimilarity(a.title, b.title);
  if (sim >= 0.8) return true;
  const shared = sharedCompanyCount(a, b);
  // 표현이 달라도 같은 사건인 경우: 핵심 기업 2곳 이상 겹치고 48시간 이내 + 최소 유사도
  if (sim >= 0.3 && shared >= 2 && withinWindow(a, b, TIGHT_WINDOW_MS)) return true;
  if (sim < SIMILARITY_THRESHOLD) return false;
  if (shared < 1) return false;
  return withinWindow(a, b, TIME_WINDOW_MS);
}

function representativeRank(c: DedupeCandidate): number {
  const official = c.sourceType === "official" || c.sourceType === "government" ? 1000 : 0;
  const reliability = sourceReliabilityOf(c.sourceName, c.sourceType);
  const richness = Math.min(100, c.summary.length / 4);
  // 최초 보도 보너스: 게시 시각이 빠를수록 소폭 가산
  const firstBonus = c.publishedAt ? Math.max(0, 50 - new Date(c.publishedAt).getTime() / 1e13) : 0;
  return official + reliability * 2 + richness + firstBonus;
}

export function dedupeAndGroup<T extends DedupeCandidate>(items: T[]): DedupeResultItem<T>[] {
  // 1) canonical URL 기준 확정 중복 제거 (가장 정보가 충실한 것 유지)
  const byCanonical = new Map<string, T>();
  for (const item of items) {
    const canonical = canonicalizeUrl(item.sourceUrl);
    const existing = byCanonical.get(canonical);
    if (!existing || representativeRank(item) > representativeRank(existing)) {
      byCanonical.set(canonical, item);
    }
  }

  // 2) 동일 사건 그룹화 (그리디 클러스터링)
  const entries = [...byCanonical.entries()].map(([canonicalUrl, item]) => ({ canonicalUrl, item }));
  const groups: Array<Array<{ canonicalUrl: string; item: T }>> = [];
  for (const entry of entries) {
    const group = groups.find((g) => g.some((m) => sameEvent(m.item, entry.item)));
    if (group) group.push(entry);
    else groups.push([entry]);
  }

  // 3) 그룹 대표 선정 + 관련 출처 연결
  const results: DedupeResultItem<T>[] = [];
  for (const group of groups) {
    const sorted = [...group].sort((a, b) => representativeRank(b.item) - representativeRank(a.item));
    const rep = sorted[0];
    const groupId = `evt-${hashString(rep.canonicalUrl)}`;
    for (const member of sorted) {
      results.push({
        item: member.item,
        canonicalUrl: member.canonicalUrl,
        dupGroupId: groupId,
        isRepresentative: member === rep,
        groupSize: group.length,
        relatedUrls: sorted
          .filter((m) => m !== member)
          .map((m) => ({ sourceName: m.item.sourceName, url: m.item.sourceUrl })),
      });
    }
  }
  return results;
}

export function hashString(input: string): string {
  let hash = 5381;
  for (let i = 0; i < input.length; i += 1) {
    hash = ((hash << 5) + hash + input.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36);
}
