/** URL·텍스트 정규화 유틸 */

const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "utm_id",
  "fbclid",
  "gclid",
  "igshid",
  "mc_cid",
  "mc_eid",
  "ref",
  "cmpid",
  "smid",
  "sref",
  "guccounter",
]);

/** 추적 파라미터·프래그먼트 제거, 호스트 소문자화, 트레일링 슬래시 정리 */
export function canonicalizeUrl(rawUrl: string): string {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    return rawUrl.trim();
  }
  url.hash = "";
  url.hostname = url.hostname.toLowerCase().replace(/^www\./, "");
  const params = [...url.searchParams.keys()];
  for (const key of params) {
    if (TRACKING_PARAMS.has(key.toLowerCase())) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  let out = url.toString();
  if (url.pathname !== "/" && out.endsWith("/") && !url.search) out = out.slice(0, -1);
  return out;
}

/** 제목 정규화: 소문자, 공백 압축, 구두점 제거 — 중복 비교용 */
export function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[“”"'‘’`|–—\-:;,.!?()[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const STOPWORDS = new Set([
  "the", "for", "and", "with", "that", "this", "its", "into", "over", "after", "about",
  "because", "still", "will", "has", "have", "are", "was", "were", "been", "from", "than",
  "how", "why", "what", "when", "who", "says", "said", "new", "you", "your", "our",
]);

function significantTokens(title: string): Set<string> {
  return new Set(
    normalizeTitle(title)
      .split(" ")
      .filter((w) => w.length > 2 && !STOPWORDS.has(w)),
  );
}

/** 토큰 집합 Jaccard 유사도 (0~1, 불용어 제외) */
export function titleSimilarity(a: string, b: string): number {
  const ta = significantTokens(a);
  const tb = significantTokens(b);
  if (ta.size === 0 || tb.size === 0) return 0;
  let inter = 0;
  for (const w of ta) if (tb.has(w)) inter += 1;
  return inter / (ta.size + tb.size - inter);
}

/** 외부 데이터 표시 전 최소한의 정리 (제어문자 제거, 길이 제한) */
export function sanitizeText(text: string, maxLen = 4000): string {
  return text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .slice(0, maxLen)
    .trim();
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  hellip: "…",
  mdash: "—",
  ndash: "–",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
};

/** RSS 제목 등에 남아 있는 HTML 엔티티 디코딩 (&#8216; &amp; 등) — 태그는 다루지 않는다 */
export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => safeFromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => safeFromCodePoint(parseInt(dec, 10)))
    .replace(/&([a-zA-Z]+);/g, (match, name: string) => NAMED_ENTITIES[name] ?? match);
}

function safeFromCodePoint(code: number): string {
  if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return "";
  try {
    return String.fromCodePoint(code);
  } catch {
    return "";
  }
}
