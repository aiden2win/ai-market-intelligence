import {
  SOURCE_RELIABILITY_OVERRIDES,
  SOURCE_TYPE_RELIABILITY,
  type ConfidenceLevel,
  type Signal,
  type SourceType,
} from "./taxonomy";

/**
 * 중요도 산정 (0~100).
 * 단일 AI 판단에 의존하지 않고, 구성 요소별 가중 합산으로 계산한다.
 * 각 요소와 가중치는 Methodology 페이지에 공개한다.
 */

export interface ScoringInput {
  agentScore?: number | null; // OpenClaw가 부여한 점수 (0~100, 참고 요소)
  sourceType: SourceType;
  sourceName: string;
  signals: Signal[];
  companies: string[];
  publishedAt?: string | null;
  collectedAt: string;
  crossSourceCount: number; // 동일 사건을 보도한 출처 수
}

/** 산업 영향력이 큰 기업 (시장 구도에 직접 영향) */
const MAJOR_COMPANIES = new Set(
  [
    "openai",
    "anthropic",
    "google",
    "google deepmind",
    "deepmind",
    "microsoft",
    "meta",
    "apple",
    "nvidia",
    "amazon",
    "aws",
    "xai",
    "mistral",
    "naver",
    "kakao",
    "samsung",
    "sk hynix",
    "tsmc",
  ].map((c) => c.toLowerCase()),
);

const HIGH_IMPACT_SIGNALS: Signal[] = ["M&A", "Funding", "Policy Change", "Technology Breakthrough"];
const MID_IMPACT_SIGNALS: Signal[] = ["Product Launch", "Partnership", "Infrastructure Expansion", "Enterprise Adoption"];

export function sourceReliabilityOf(sourceName: string, sourceType: SourceType): number {
  return SOURCE_RELIABILITY_OVERRIDES[sourceName] ?? SOURCE_TYPE_RELIABILITY[sourceType];
}

export function computeImportance(input: ScoringInput): number {
  const reliability = sourceReliabilityOf(input.sourceName, input.sourceType);

  // 1) 출처 신뢰도 (0~20)
  const reliabilityPart = (reliability / 100) * 20;

  // 2) 시그널 기반 시장 영향력 (0~30)
  let signalPart = 8;
  if (input.signals.some((s) => HIGH_IMPACT_SIGNALS.includes(s))) signalPart = 30;
  else if (input.signals.some((s) => MID_IMPACT_SIGNALS.includes(s))) signalPart = 20;

  // 3) 관련 기업의 산업 영향력 (0~20)
  const hasMajor = input.companies.some((c) => MAJOR_COMPANIES.has(c.toLowerCase()));
  const companyPart = hasMajor ? 20 : input.companies.length > 0 ? 10 : 4;

  // 4) 최신성 (0~15): 48시간 이내 최고점, 이후 감쇠
  const published = input.publishedAt ? new Date(input.publishedAt).getTime() : new Date(input.collectedAt).getTime();
  const ageHours = Math.max(0, (Date.now() - published) / 36e5);
  const freshnessPart = ageHours <= 48 ? 15 : Math.max(0, 15 - (ageHours - 48) * 0.3);

  // 5) 복수 출처 교차 확인 (0~10)
  const crossPart = Math.min(10, (input.crossSourceCount - 1) * 5);

  // 6) 에이전트 판단 참고 (0~5)
  const agentPart = input.agentScore != null ? (Math.min(100, Math.max(0, input.agentScore)) / 100) * 5 : 2.5;

  const total = reliabilityPart + signalPart + companyPart + freshnessPart + crossPart + agentPart;
  return Math.round(Math.min(100, Math.max(0, total)));
}

/** 신뢰도 레벨: 출처 유형과 교차 확인 수로 결정 */
export function deriveConfidenceLevel(sourceType: SourceType, crossSourceCount: number): ConfidenceLevel {
  if (sourceType === "official" || sourceType === "government") return "confirmed";
  if (crossSourceCount >= 2) return "cross_checked";
  if (sourceType === "media" || sourceType === "research") return "reported";
  return "observation";
}

/** 요약 신뢰도: 원문 필드 충실도 기반 (내용 검증이 아니라 메타데이터 완결성 지표) */
export function summaryConfidenceOf(item: {
  summary: string;
  publishedAt?: string | null;
  businessImpact?: string | null;
}): number {
  let score = 50;
  if (item.summary.length > 80) score += 20;
  if (item.publishedAt) score += 15;
  if (item.businessImpact && item.businessImpact.length > 20) score += 15;
  return Math.min(100, score);
}
