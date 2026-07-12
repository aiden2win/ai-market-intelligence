import type { Category, Region, Signal, SourceType } from "./taxonomy";

/**
 * 규칙 기반 분류기.
 * OpenClaw 출력의 category/topics/제목을 표준 카테고리·시그널로 매핑한다.
 * (원문에 없는 사실을 만들지 않는다 — 어디까지나 분류·태깅이다)
 */

const CATEGORY_MAP: Array<[RegExp, Category]> = [
  [/funding|raise[sd]?|투자|펀딩|series [a-e]|valuation/i, "투자·펀딩"],
  [/acqui(re|sition)|merger|인수|합병|m&a/i, "인수합병"],
  [/partner(ship)?|제휴|협력|jv|joint venture/i, "파트너십"],
  [/regulat|policy|법안|규제|정부|백악관|eu ai act|행정명령|soberan/i, "정책·규제"],
  [/gpu|chip|semiconductor|반도체|data ?center|데이터센터|tsmc|nvidia|foundry|hbm/i, "반도체·GPU·데이터센터"],
  [/cloud|클라우드|infra(structure)?|인프라|aws|azure|gcp/i, "클라우드·AI 인프라"],
  [/agent(ic)?|에이전트/i, "AI Agent"],
  [/enterprise|도입|adoption|deploy(ment)?|고객사/i, "Enterprise AI·도입 사례"],
  [/model|research|논문|paper|benchmark|모델|연구|weights|오픈소스 모델/i, "AI 모델·연구"],
  [/launch|release|출시|업데이트|update|announc|공개|introduc/i, "제품 출시·업데이트"],
  [/startup|스타트업/i, "AI 스타트업"],
  [/ceo|cto|경영진|리더십|사임|임명|hire[sd]?|resign/i, "리더십·조직 변화"],
  [/expan(d|sion)|진출|글로벌 확장|시장 확대/i, "시장 진출·사업 확장"],
];

/** OpenClaw 카테고리 문자열 → 표준 카테고리 */
const OPENCLAW_CATEGORY_MAP: Record<string, Category> = {
  "Model Release": "AI 모델·연구",
  "Product Update": "제품 출시·업데이트",
  Research: "AI 모델·연구",
  Funding: "투자·펀딩",
  Policy: "정책·규제",
  Infra: "클라우드·AI 인프라",
  Community: "글로벌 AI 산업",
  Business: "글로벌 AI 산업",
};

export function mapCategory(openclawCategory: string | undefined, title: string, summary: string): Category {
  if (openclawCategory && OPENCLAW_CATEGORY_MAP[openclawCategory]) {
    // 제목 기반 규칙이 더 구체적인 경우 우선한다 (예: 카테고리는 Product Update지만 실제로는 M&A)
    const specific = matchByRules(`${title} ${summary}`);
    if (specific && ["투자·펀딩", "인수합병", "파트너십", "정책·규제"].includes(specific)) {
      return specific;
    }
    return OPENCLAW_CATEGORY_MAP[openclawCategory];
  }
  return matchByRules(`${title} ${summary}`) ?? "글로벌 AI 산업";
}

function matchByRules(text: string): Category | null {
  for (const [pattern, category] of CATEGORY_MAP) {
    if (pattern.test(text)) return category;
  }
  return null;
}

const SIGNAL_RULES: Array<[RegExp, Signal]> = [
  [/launch|release|출시|unveil|introduc|공개/i, "Product Launch"],
  [/partner|제휴|협력|team[s]? up|collaborat/i, "Partnership"],
  [/funding|raise[sd]?|투자 유치|series [a-e]|펀딩/i, "Funding"],
  [/acqui(re|sition)|merger|인수|합병/i, "M&A"],
  [/pric(e|ing)|가격|요금|subscription cost/i, "Pricing Change"],
  [/expan(d|sion)|진출|새 시장|글로벌 출시/i, "Geographic Expansion"],
  [/enterprise|기업 도입|adoption|rollout/i, "Enterprise Adoption"],
  [/regulat|policy|법|규제|행정명령|law/i, "Policy Change"],
  [/breakthrough|state[- ]of[- ]the[- ]art|신기록|최초|novel/i, "Technology Breakthrough"],
  [/ceo|cto|리더십|사임|임명|resign|appoint/i, "Leadership Change"],
  [/rival|경쟁|counter|맞대응|respond/i, "Competitive Response"],
  [/data ?center|gpu|인프라 (투자|확장)|capacity/i, "Infrastructure Expansion"],
  [/customer|고객사|수주|계약 체결|deal with/i, "Customer Win"],
  [/strategic investment|전략적 투자|지분 투자|stake/i, "Strategic Investment"],
];

export function deriveSignals(title: string, summary: string, category: Category): Signal[] {
  const text = `${title} ${summary}`;
  const found = new Set<Signal>();
  for (const [pattern, signal] of SIGNAL_RULES) {
    if (pattern.test(text)) found.add(signal);
  }
  // 카테고리와 일관성 보정
  if (category === "투자·펀딩") found.add("Funding");
  if (category === "인수합병") found.add("M&A");
  if (category === "파트너십") found.add("Partnership");
  if (category === "제품 출시·업데이트") found.add("Product Launch");
  if (category === "정책·규제") found.add("Policy Change");
  return [...found].slice(0, 6);
}

const KOREA_PATTERN = /korea|korean|한국|네이버|naver|카카오|kakao|삼성|samsung|sk하이닉스|sk hynix|lg|hyundai|현대/i;

export function deriveRegion(title: string, summary: string, sourceName: string): Region {
  const text = `${title} ${summary} ${sourceName}`;
  if (KOREA_PATTERN.test(text)) return "korea";
  return "global";
}

/** OpenClaw sourceType(news|social|official 등) → 표준 sourceType */
export function mapSourceType(raw: string | undefined): SourceType {
  switch ((raw ?? "").toLowerCase()) {
    case "official":
    case "blog":
      return "official";
    case "social":
    case "community":
    case "sns":
      return "sns";
    case "research":
    case "paper":
      return "research";
    case "government":
      return "government";
    default:
      return "media";
  }
}
