import Link from "next/link";
import { CONFIDENCE_LABELS, SOURCE_RELIABILITY_OVERRIDES, SOURCE_TYPE_RELIABILITY } from "@/lib/taxonomy";
import { SCHEDULE, TIMEZONE } from "@/lib/config";

export const metadata = { title: "데이터 출처와 방법론" };

export default function MethodologyPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
      <div>
        <h1 className="text-xl font-bold tracking-tight">데이터 출처와 방법론</h1>
        <p className="mt-1 text-sm text-ink-muted">
          이 서비스가 뉴스를 수집·평가·발행하는 방식과 한계를 투명하게 공개합니다.
        </p>
      </div>

      <Section title="시스템 구조와 역할 분담">
        <p>
          뉴스 조사는 사용자의 Mac에서 실행되는 <strong>OpenClaw AI 뉴스 에이전트</strong>가 담당합니다. 에이전트는 매일
          오전 {SCHEDULE.collectionStart}({TIMEZONE})에 공개 RSS/Atom 피드를 수집하고, 기사별 요약·비즈니스 시사점
          초안·중요도 판단을 로컬 결과 파일로 생성합니다.
        </p>
        <p>
          웹서비스는 그 결과 파일을 <strong>검증·정규화·중복 제거·재평가</strong>한 뒤 데이터베이스에 저장하고, 오전{" "}
          {SCHEDULE.publishTime}에 당일 배치를 한 번에 발행합니다. 검증을 통과하지 못한 데이터는 발행되지 않습니다.
        </p>
      </Section>

      <Section title="수집 출처">
        <ul className="list-disc pl-5">
          <li>공식 채널: OpenAI News, Google AI Blog 등 기업 공식 블로그·뉴스룸</li>
          <li>언론·산업 매체: TechCrunch AI, The Verge AI 등 기술 전문 매체</li>
          <li>커뮤니티: Hacker News AI, DEV Community AI 등 공개 피드</li>
        </ul>
        <p>
          모든 출처는 공개 RSS/Atom 피드 또는 공식적으로 허용된 인터페이스만 사용합니다. 유료 기사 전문을 저장하지
          않으며, 기사에 대해서는 제목·메타데이터·요약·원문 링크만 보관합니다. 전체 목록은 저장소의 DATA_SOURCES
          문서에서 관리합니다.
        </p>
      </Section>

      <Section title="업데이트 주기">
        <ul className="list-disc pl-5">
          <li>수집 시작: 매일 {SCHEDULE.collectionStart} ({TIMEZONE})</li>
          <li>오전 브리핑 수집 마감: {SCHEDULE.morningCutoff}</li>
          <li>발행 준비 목표: {SCHEDULE.readyTarget}</li>
          <li>공식 발행: {SCHEDULE.publishTime} — 검증된 당일 배치를 한 번에 공개(원자적 발행)</li>
        </ul>
        <p>
          수집 지연 시 이전 브리핑이 유지되고, 메인 화면에 업데이트 중임이 표시됩니다. 마감 이후 발견된 중요 뉴스는
          발행 후 수시 업데이트로 추가될 수 있습니다.
        </p>
      </Section>

      <Section title="중요도 산정 기준 (0~100)">
        <p>단일 AI 판단이 아니라 아래 요소의 가중 합산으로 계산합니다.</p>
        <ul className="list-disc pl-5">
          <li>출처 신뢰도 (최대 20점)</li>
          <li>비즈니스 시그널의 시장 영향력 — M&A·펀딩·규제·기술 돌파는 상위 가중 (최대 30점)</li>
          <li>관련 기업의 산업 영향력 (최대 20점)</li>
          <li>최신성 — 48시간 이내 최고점, 이후 감쇠 (최대 15점)</li>
          <li>복수 출처 교차 확인 (최대 10점)</li>
          <li>수집 에이전트의 중요도 판단 참고 (최대 5점)</li>
        </ul>
      </Section>

      <Section title="출처 신뢰도 기준">
        <p>출처 유형별 기본값에 개별 출처 보정을 더해 사용합니다.</p>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-ink-muted">
                <th className="py-1.5 pr-4 font-medium">출처 유형</th>
                <th className="py-1.5 font-medium">기본 신뢰도</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(SOURCE_TYPE_RELIABILITY).map(([type, score]) => (
                <tr key={type} className="border-b border-line">
                  <td className="py-1.5 pr-4 text-ink-secondary">{type}</td>
                  <td className="py-1.5 tabular-nums text-ink-secondary">{score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-ink-muted">
          개별 보정 예: {Object.entries(SOURCE_RELIABILITY_OVERRIDES).slice(0, 4).map(([name, score]) => `${name} ${score}`).join(", ")} 등
        </p>
      </Section>

      <Section title="신뢰도 구분">
        <p>확인되지 않은 정보를 사실처럼 표시하지 않기 위해 모든 뉴스에 다음 구분을 부여합니다.</p>
        <ul className="list-disc pl-5">
          {Object.entries(CONFIDENCE_LABELS).map(([key, label]) => (
            <li key={key}>
              <strong>{label}</strong> — {CONFIDENCE_DESCRIPTIONS[key]}
            </li>
          ))}
        </ul>
        <p>중요도가 높아도 신뢰도가 낮은 뉴스는 별도 배지로 표시됩니다.</p>
      </Section>

      <Section title="중복 제거 방식">
        <ul className="list-disc pl-5">
          <li>URL 정규화(추적 파라미터 제거) 후 동일 URL 제거</li>
          <li>제목 토큰 유사도 + 관련 기업 겹침 + 게시 시점(48~72시간)으로 동일 사건 그룹화</li>
          <li>대표 뉴스는 공식 발표 &gt; 출처 신뢰도 &gt; 정보 충실도 &gt; 최초 보도 순으로 선정</li>
          <li>독자적 분석·새 사실이 있는 기사는 삭제하지 않고 그룹 안에 함께 표시</li>
        </ul>
      </Section>

      <Section title="AI 요약·검증 방식">
        <p>
          요약과 비즈니스 시사점 초안은 OpenClaw 에이전트가 생성합니다. 웹서비스는 스키마 검증(필수 필드·URL·길이),
          중복 제거, 규칙 기반 재평가를 수행하지만 <strong>내용의 사실 여부를 완전히 검증하지는 못합니다</strong>. 모든
          카드에 원문 링크를 제공하는 이유입니다. 원문에 없는 수치나 사실을 생성하지 않는 것을 원칙으로 하며, 추론이
          포함된 문장은 “가능성이 있다”, “추가 확인이 필요하다”와 같은 표현을 사용합니다.
        </p>
      </Section>

      <Section title="SNS 정보 처리 원칙">
        <ul className="list-disc pl-5">
          <li>공식 API·RSS·공개 피드만 사용하고, 로그인 우회나 약관 위반 수집을 하지 않습니다</li>
          <li>SNS·커뮤니티발 정보는 신뢰도 기본값을 낮게 두고 “업계 관측” 이하로 구분합니다</li>
          <li>출처 없는 게시물은 사실로 확정하지 않습니다</li>
        </ul>
      </Section>

      <Section title="서비스의 한계">
        <ul className="list-disc pl-5">
          <li>수집은 로컬 Mac 환경에 의존합니다 — Mac이 꺼져 있거나 ChatGPT 세션이 만료되면 그날 수집이 지연될 수 있습니다</li>
          <li>현재 수집 소스는 영어권 공개 피드 중심이며 국내 매체 커버리지가 제한적입니다</li>
          <li>요약·시사점은 자동 생성으로 오류·누락이 있을 수 있습니다 — 의사결정 전 원문 확인을 권장합니다</li>
          <li>중요도 점수는 참고 지표이며 투자 조언이 아닙니다</li>
        </ul>
      </Section>

      <p className="text-xs text-ink-muted">
        문의: <Link href="https://github.com/aiden2win" className="underline">github.com/aiden2win</Link>
      </p>
    </div>
  );
}

const CONFIDENCE_DESCRIPTIONS: Record<string, string> = {
  confirmed: "기업·기관의 공식 채널에서 직접 발표된 내용",
  cross_checked: "서로 다른 출처 2곳 이상에서 동일 사건 확인",
  reported: "단일 언론 매체의 보도",
  observation: "커뮤니티·SNS 등에서 관찰된 업계 동향",
  unverified: "출처가 불분명하거나 확인되지 않은 정보",
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2 text-sm leading-relaxed text-ink-secondary">
      <h2 className="text-base font-bold text-ink">{title}</h2>
      {children}
    </section>
  );
}
