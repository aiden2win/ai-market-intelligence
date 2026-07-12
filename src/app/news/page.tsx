import { Suspense } from "react";
import FiltersBar from "@/components/FiltersBar";
import NewsCard from "@/components/NewsCard";
import { toCardData } from "@/lib/serialize";
import { computeFacets, listPublishedNews, type NewsFilter } from "@/db/queries";

export const dynamic = "force-dynamic";

export const metadata = { title: "전체 뉴스" };

const PAGE_SIZE = 30;

export default async function NewsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const page = Math.max(1, Number(first(sp.page) ?? 1) || 1);

  const filter: NewsFilter = {
    q: first(sp.q),
    category: first(sp.category),
    signal: first(sp.signal),
    company: first(sp.company),
    sourceType: first(sp.sourceType),
    region: first(sp.region),
    confidence: first(sp.confidence),
    editionDate: first(sp.date),
    dateFrom: first(sp.from),
    dateTo: first(sp.to),
    sort: (first(sp.sort) as NewsFilter["sort"]) ?? "latest",
    limit: PAGE_SIZE + 1,
    offset: (page - 1) * PAGE_SIZE,
  };

  let items: Awaited<ReturnType<typeof listPublishedNews>> = [];
  let companies: string[] = [];
  let loadError = false;
  try {
    const [rows, facets] = await Promise.all([listPublishedNews(filter), computeFacets()]);
    items = rows;
    companies = facets.companies.map((c) => c.value);
  } catch {
    loadError = true;
  }

  const hasNext = items.length > PAGE_SIZE;
  const visible = items.slice(0, PAGE_SIZE);

  const nextParams = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    const v = first(value);
    if (v && key !== "page") nextParams.set(key, v);
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight">전체 뉴스</h1>
        <p className="mt-1 text-sm text-ink-muted">발행된 모든 AI 산업 뉴스를 검색·필터·정렬할 수 있습니다.</p>
      </div>

      <Suspense fallback={<div className="h-24 animate-pulse rounded-xl border border-line bg-surface" />}>
        <FiltersBar companies={companies} />
      </Suspense>

      {loadError ? (
        <p className="rounded-xl border border-critical/30 bg-critical-soft p-6 text-sm text-critical">
          뉴스를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.
        </p>
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface px-6 py-16 text-center">
          <p className="text-sm font-medium text-ink">조건에 맞는 뉴스가 없습니다.</p>
          <p className="mt-1 text-xs text-ink-muted">필터를 초기화하거나 다른 검색어를 시도해 보세요.</p>
        </div>
      ) : (
        <>
          <p className="text-xs text-ink-muted">
            {visible.length}건 표시{hasNext ? " (더 있음)" : ""} · {page}페이지
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            {visible.map((item) => (
              <NewsCard key={item.id} item={toCardData(item)} />
            ))}
          </div>
          <div className="flex items-center justify-center gap-2">
            {page > 1 && (
              <a
                href={`/news?${new URLSearchParams({ ...Object.fromEntries(nextParams), page: String(page - 1) })}`}
                className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm text-ink-secondary hover:bg-surface-2"
              >
                이전
              </a>
            )}
            {hasNext && (
              <a
                href={`/news?${new URLSearchParams({ ...Object.fromEntries(nextParams), page: String(page + 1) })}`}
                className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm text-ink-secondary hover:bg-surface-2"
              >
                다음
              </a>
            )}
          </div>
        </>
      )}
    </div>
  );
}
