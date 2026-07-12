/**
 * 서비스 전역 설정.
 * 시간값은 환경변수로 오버라이드할 수 있다 (하드코딩 금지 원칙).
 */
export const TIMEZONE = process.env.NEWS_TIMEZONE ?? "Asia/Seoul";

export const SCHEDULE = {
  collectionStart: process.env.NEWS_COLLECTION_START_TIME ?? "07:00",
  morningCutoff: process.env.MORNING_EDITION_CUTOFF_TIME ?? "07:40",
  readyTarget: process.env.MORNING_EDITION_READY_TIME ?? "07:55",
  publishTime: process.env.MORNING_EDITION_PUBLISH_TIME ?? "08:00",
} as const;

/** KST(또는 설정된 타임존) 기준 YYYY-MM-DD */
export function editionDateOf(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** 타임존 기준 HH:mm */
export function localTimeOf(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

/** 오늘 발행 목표 시각(타임존 기준)을 지났는지 */
export function isPastPublishTime(date: Date = new Date()): boolean {
  return localTimeOf(date) >= SCHEDULE.publishTime;
}

/** 표시용: YYYY-MM-DD → M월 D일 (요일) */
export function formatEditionDate(editionDate: string): string {
  const [y, m, d] = editionDate.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, 3)); // KST 정오 근처로 고정
  const weekday = new Intl.DateTimeFormat("ko-KR", {
    timeZone: TIMEZONE,
    weekday: "short",
  }).format(date);
  return `${y}년 ${m}월 ${d}일 (${weekday})`;
}

export function formatDateTime(iso: string | Date | null | undefined): string {
  if (!iso) return "-";
  const date = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: TIMEZONE,
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}
