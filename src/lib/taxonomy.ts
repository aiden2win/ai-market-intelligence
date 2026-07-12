/** 카테고리·시그널·신뢰도 분류 체계 (Methodology 페이지와 동기화) */

export const CATEGORIES = [
  "AI 모델·연구",
  "제품 출시·업데이트",
  "Enterprise AI·도입 사례",
  "AI Agent",
  "투자·펀딩",
  "인수합병",
  "파트너십",
  "시장 진출·사업 확장",
  "정책·규제",
  "반도체·GPU·데이터센터",
  "클라우드·AI 인프라",
  "AI 스타트업",
  "리더십·조직 변화",
  "국내 AI 산업",
  "글로벌 AI 산업",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const SIGNALS = [
  "Product Launch",
  "Partnership",
  "Funding",
  "M&A",
  "Pricing Change",
  "Geographic Expansion",
  "Enterprise Adoption",
  "Policy Change",
  "Technology Breakthrough",
  "Leadership Change",
  "Competitive Response",
  "Infrastructure Expansion",
  "Customer Win",
  "Strategic Investment",
] as const;
export type Signal = (typeof SIGNALS)[number];

export const SOURCE_TYPES = ["official", "media", "sns", "research", "government"] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

export const REGIONS = ["global", "korea", "us", "europe", "asia", "other"] as const;
export type Region = (typeof REGIONS)[number];

export const CONFIDENCE_LEVELS = [
  "confirmed", // 공식 발표
  "cross_checked", // 복수 출처 확인
  "reported", // 단일 언론 보도
  "observation", // 업계 관측
  "unverified", // 미확인 정보
] as const;
export type ConfidenceLevel = (typeof CONFIDENCE_LEVELS)[number];

export const CONFIDENCE_LABELS: Record<ConfidenceLevel, string> = {
  confirmed: "공식 발표",
  cross_checked: "복수 출처 확인",
  reported: "단일 언론 보도",
  observation: "업계 관측",
  unverified: "미확인 정보",
};

export const EDITION_STATUSES = [
  "draft",
  "collecting",
  "processing",
  "validation",
  "ready",
  "published",
  "delayed",
  "failed",
] as const;
export type EditionStatus = (typeof EDITION_STATUSES)[number];

export const ITEM_STATUSES = ["draft", "processing", "ready", "published", "rejected"] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

/** 출처 유형별 기본 신뢰도 (0~100). Methodology에 공개 */
export const SOURCE_TYPE_RELIABILITY: Record<SourceType, number> = {
  official: 90,
  government: 90,
  research: 85,
  media: 70,
  sns: 45,
};

/** 알려진 출처별 신뢰도 보정 */
export const SOURCE_RELIABILITY_OVERRIDES: Record<string, number> = {
  "OpenAI News": 92,
  "Google AI Blog": 92,
  "Anthropic News": 92,
  "TechCrunch AI": 75,
  "The Verge AI": 75,
  Reuters: 85,
  Bloomberg: 85,
  "Hacker News AI": 50,
  "DEV Community AI": 40,
};
