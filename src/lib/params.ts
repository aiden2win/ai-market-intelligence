/** 외부 입력 파라미터를 안전한 값으로 정규화하는 소형 파서 */

/** 정수 파싱 + [min, max] 클램핑. NaN·비정수·범위 밖은 fallback/경계값으로 */
export function clampInt(raw: string | null | undefined, min: number, max: number, fallback: number): number {
  if (raw == null || raw.trim() === "") return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(parsed)));
}

const SORTS = ["latest", "importance", "reliability"] as const;
export type NewsSort = (typeof SORTS)[number];

export function parseSort(raw: string | null | undefined): NewsSort {
  return (SORTS as readonly string[]).includes(raw ?? "") ? (raw as NewsSort) : "latest";
}

/** YYYY-MM-DD 형식만 통과 */
export function parseDateParam(raw: string | null | undefined): string | undefined {
  return raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : undefined;
}
