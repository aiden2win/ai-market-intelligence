import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import { EditionStatusBadge, SignalTag } from "@/components/Badges";
import CountMeter from "@/components/CountMeter";
import NewsCard from "@/components/NewsCard";
import { editionDateOf, formatDateTime, formatEditionDate, SCHEDULE } from "@/lib/config";
import { toCardData } from "@/lib/serialize";
import {
  computeFacets,
  getEditionByDate,
  getLatestPublishedEdition,
  listPublishedNews,
} from "@/db/queries";

export const dynamic = "force-dynamic";

interface BriefingShape {
  headline?: string;
  summary?: string;
  topThemes?: string[];
  mustWatch?: Array<{ label: string; externalId?: string | null }>;
  keyTakeaways?: string[];
  editorNote?: string | null;
}

export default async function DashboardPage() {
  const today = editionDateOf();

  let edition = null;
  let todayEdition = null;
  let loadError = false;
  try {
    [edition, todayEdition] = await Promise.all([getLatestPublishedEdition(), getEditionByDate(today)]);
  } catch {
    loadError = true;
  }

  if (loadError) {
    return (
      <EmptyState
        title="데이터를 불러오지 못했습니다"
        description="일시적인 오류일 수 있습니다. 잠시 후 새로고침해 주세요."
      />
    );
  }

  if (!edition) {
    return (
      <EmptyState
        title="아직 발행된 브리핑이 없습니다"
        description={`매일 오전 ${SCHEDULE.publishTime}(KST)에 첫 브리핑이 발행됩니다. 수집·검증이 완료되면 이 화면에 표시됩니다.`}
      />
    );
  }

  const isTodayPublished = edition.editionDate === today;
  const updating = !isTodayPublished && (todayEdition?.status === "delayed" || !todayEdition || ["processing", "validation", "ready", "collecting"].includes(todayEdition?.status ?? ""));

  const [items, facets, yesterdayFacets] = await Promise.all([
    listPublishedNews({ editionDate: edition.editionDate, sort: "importance", limit: 100 }),
    computeFacets(edition.editionDate),
    (async () => {
      const prev = await listPublishedNews({ dateTo: prevDateOf(edition.editionDate), sort: "latest", limit: 1 });
      const prevDate = prev[0]?.editionDate;
      return prevDate ? computeFacets(prevDate) : null;
    })(),
  ]);

  const briefing = (edition.briefing ?? {}) as BriefingShape;
  const topNews = items.slice(0, 5);
  const timeline = [...items]
    .sort((a, b) => new Date(b.publishedAt ?? 0).getTime() - new Date(a.publishedAt ?? 0).getTime())
    .slice(0, 10);
  const externalIdToId = new Map(items.map((i) => [i.externalId, i.id]));

  // 전일 대비 변화
  const prevCompanies = new Set((yesterdayFacets?.companies ?? []).map((c) => c.value));
  const newCompanies = facets.companies.filter((c) => !prevCompanies.has(c.value)).slice(0, 6);
  const prevKeywordCount = new Map((yesterdayFacets?.keywords ?? []).map((k) => [k.value, k.count]));
  const risingKeywords = facets.keywords
    .map((k) => ({ ...k, delta: k.count - (prevKeywordCount.get(k.value) ?? 0) }))
    .filter((k) => k.delta > 0)
    .sort((a, b) => b.delta - a.delta)
    .slice(0, 8);

  const stats = (edition.stats ?? {}) as { totalItems?: number };

  return (
    <div className="flex flex-col gap-6">
      {/* 상단: 날짜·상태 */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight">{formatEditionDate(edition.editionDate)} AI 브리핑</h1>
            <EditionStatusBadge status={updating ? "processing" : "published"} />
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1">
              <Clock size={12} aria-hidden /> 발행 {formatDateTime(edition.publishedAt)} (예정 {SCHEDULE.publishTime})
            </span>
            <span>뉴스 {facets.totalCount}건 · 출처 {facets.sourceCount}곳</span>
          </p>
        </div>
        <Link href="/news" className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm text-ink-secondary hover:bg-surface-2">
          전체 뉴스 <ArrowRight size={14} aria-hidden />
        </Link>
      </section>

      {updating && (
        <div className="rounded-xl border border-warning/40 bg-warning-soft px-4 py-3 text-sm text-warning">
          오늘({formatEditionDate(today)})의 브리핑을 업데이트하고 있습니다. 준비가 끝나는 대로 발행됩니다 — 아래는 최신
          발행본입니다.
        </div>
      )}

      {/* 오늘의 AI 브리핑 */}
      <section className="rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">오늘의 AI 브리핑</h2>
        <p className="mt-2 text-lg font-bold leading-snug text-ink">{briefing.headline ?? "브리핑"}</p>
        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-secondary">{briefing.summary}</p>

        {(briefing.topThemes?.length ?? 0) > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium text-ink-muted">핵심 테마</span>
            {briefing.topThemes!.map((t) => (
              <SignalTag key={t} signal={t} />
            ))}
          </div>
        )}

        {(briefing.mustWatch?.length ?? 0) > 0 && (
          <div className="mt-4">
            <h3 className="text-xs font-semibold text-ink-muted">오늘 꼭 볼 뉴스</h3>
            <ul className="mt-1.5 flex flex-col gap-1 text-sm">
              {briefing.mustWatch!.map((mw) => {
                const id = mw.externalId ? externalIdToId.get(mw.externalId) : undefined;
                return (
                  <li key={mw.label} className="flex items-start gap-1.5 text-ink-secondary">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" aria-hidden />
                    {id ? (
                      <Link href={`/news/${id}`} className="hover:text-accent-ink hover:underline">
                        {mw.label}
                      </Link>
                    ) : (
                      <span>{mw.label}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {briefing.editorNote && (
          <p className="mt-4 rounded-lg bg-surface-2 px-3 py-2 text-[13px] leading-relaxed text-ink-secondary">
            <span className="font-semibold text-ink">에이전트 노트</span> {briefing.editorNote}
          </p>
        )}
        <p className="mt-3 text-[11px] text-ink-muted">
          브리핑은 OpenClaw 뉴스 에이전트의 조사 결과를 기반으로 자동 구성됩니다. 개별 뉴스의 원문을 함께 확인하세요.
        </p>
      </section>

      {/* KPI 타일 */}
      <section aria-label="오늘의 지표" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="전체 뉴스" value={`${stats.totalItems ?? facets.totalCount}건`} />
        <StatTile label="주요 사건 그룹" value={`${facets.totalCount}건`} />
        <StatTile label="언급 기업" value={`${facets.companies.length}곳`} />
        <StatTile label="시그널 종류" value={`${facets.signals.length}종`} />
      </section>

      {/* 본문 그리드 */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="flex min-w-0 flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink">오늘의 핵심 뉴스</h2>
            <Link href={`/news?date=${edition.editionDate}&sort=importance`} className="text-xs text-ink-muted hover:text-accent-ink">
              중요도순 전체 보기
            </Link>
          </div>
          {topNews.length === 0 ? (
            <p className="rounded-xl border border-line bg-surface p-6 text-sm text-ink-muted">발행된 뉴스가 없습니다.</p>
          ) : (
            topNews.map((item, index) => <NewsCard key={item.id} item={toCardData(item, index === 0)} />)
          )}

          <h2 className="mt-4 text-sm font-bold text-ink">최신 타임라인</h2>
          <ol className="rounded-xl border border-line bg-surface">
            {timeline.map((item) => (
              <li key={item.id} className="flex items-baseline gap-3 border-b border-line px-4 py-2.5 text-sm last:border-b-0">
                <span className="w-14 shrink-0 text-xs tabular-nums text-ink-muted">{formatDateTime(item.publishedAt)}</span>
                <Link href={`/news/${item.id}`} className="min-w-0 flex-1 truncate text-ink-secondary hover:text-accent-ink hover:underline">
                  {item.titleKo?.trim() || item.title}
                </Link>
                <span className="hidden shrink-0 text-xs text-ink-muted sm:inline">{item.sourceName}</span>
              </li>
            ))}
          </ol>
        </section>

        <aside className="flex min-w-0 flex-col gap-5">
          <Panel title="주요 Market Signal">
            <CountMeter data={facets.signals.slice(0, 8)} linkPrefix={`/news?date=${edition.editionDate}&signal=`} />
          </Panel>
          <Panel title="카테고리별 뉴스">
            <CountMeter data={facets.categories.slice(0, 8)} linkPrefix={`/news?date=${edition.editionDate}&category=`} />
          </Panel>
          <Panel title="많이 언급된 기업">
            <CountMeter data={facets.companies.slice(0, 8)} linkPrefix={`/news?date=${edition.editionDate}&company=`} />
          </Panel>
          <Panel title="전일 대비 변화">
            {risingKeywords.length === 0 && newCompanies.length === 0 ? (
              <p className="text-sm text-ink-muted">비교할 전일 데이터가 없습니다.</p>
            ) : (
              <div className="flex flex-col gap-3 text-[13px]">
                {risingKeywords.length > 0 && (
                  <div>
                    <p className="mb-1 text-xs font-medium text-ink-muted">급상승 키워드</p>
                    <div className="flex flex-wrap gap-1.5">
                      {risingKeywords.map((k) => (
                        <span key={k.value} className="rounded-md bg-surface-2 px-1.5 py-0.5 text-ink-secondary">
                          {k.value} <span className="text-good">+{k.delta}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {newCompanies.length > 0 && (
                  <div>
                    <p className="mb-1 text-xs font-medium text-ink-muted">새로 등장한 기업</p>
                    <div className="flex flex-wrap gap-1.5">
                      {newCompanies.map((c) => (
                        <span key={c.value} className="rounded-md bg-accent-soft px-1.5 py-0.5 text-accent-ink">
                          {c.value}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </Panel>
        </aside>
      </div>
    </div>
  );
}

function prevDateOf(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-4 py-3">
      <p className="text-xs text-ink-muted">{label}</p>
      <p className="mt-1 text-xl font-bold tabular-nums tracking-tight text-ink">{value}</p>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <h2 className="mb-3 text-sm font-bold text-ink">{title}</h2>
      {children}
    </div>
  );
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-surface px-6 py-20 text-center">
      <h1 className="text-lg font-bold text-ink">{title}</h1>
      <p className="max-w-md text-sm text-ink-muted">{description}</p>
    </div>
  );
}
