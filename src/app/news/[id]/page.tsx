import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { ConfidenceBadge, ImportanceBadge, SignalTag, SourceTypeBadge, Tag } from "@/components/Badges";
import NewsCard from "@/components/NewsCard";
import { formatDateTime } from "@/lib/config";
import { toCardData } from "@/lib/serialize";
import { getNewsByGroup, getNewsById, getRelatedNews } from "@/db/queries";

export const dynamic = "force-dynamic";

export default async function NewsDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) notFound();

  const item = await getNewsById(numericId).catch(() => null);
  if (!item) notFound();

  const [sameEvent, related] = await Promise.all([
    getNewsByGroup(item.dupGroupId, item.id).catch(() => []),
    getRelatedNews(item).catch(() => []),
  ]);

  const displayTitle = item.titleKo?.trim() || item.title;

  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <Link href="/news" className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink-secondary">
        <ArrowLeft size={14} aria-hidden /> 전체 뉴스
      </Link>

      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <ImportanceBadge score={item.importanceScore} />
          <ConfidenceBadge level={item.confidenceLevel} />
          <SourceTypeBadge type={item.sourceType} />
          <Tag>{item.category}</Tag>
          {item.region === "korea" && <Tag>국내</Tag>}
        </div>
        <h1 className="text-2xl font-bold leading-snug tracking-tight">{displayTitle}</h1>
        {item.titleKo?.trim() && <p className="text-sm text-ink-muted">{item.title}</p>}
        <p className="text-xs text-ink-muted">
          {item.sourceName}
          {item.author ? ` · ${item.author}` : ""} · 게시 {formatDateTime(item.publishedAt)} · 수집{" "}
          {formatDateTime(item.collectedAt)}
        </p>
        <a
          href={item.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-white hover:opacity-90 dark:text-ink"
        >
          원문 보기 <ExternalLink size={13} aria-hidden />
        </a>
      </header>

      <Section title="무슨 일이 있었는가">
        <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink-secondary">{item.summary}</p>
      </Section>

      {(item.keyPoints?.length ?? 0) > 0 && (
        <Section title="핵심 내용">
          <ul className="flex list-disc flex-col gap-1 pl-5 text-[15px] leading-relaxed text-ink-secondary">
            {item.keyPoints!.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </Section>
      )}

      {item.businessImpact && (
        <Section title="비즈니스 관점에서 중요한 이유">
          <p className="whitespace-pre-line rounded-xl bg-surface-2 px-4 py-3 text-[15px] leading-relaxed text-ink-secondary">
            {item.businessImpact}
          </p>
        </Section>
      )}

      {(item.affectedMarkets?.length ?? 0) > 0 && (
        <Section title="영향을 받을 수 있는 기업·시장">
          <div className="flex flex-wrap gap-1.5">
            {item.affectedMarkets!.map((m) => (
              <Tag key={m}>{m}</Tag>
            ))}
          </div>
        </Section>
      )}

      {item.watchPoints && (
        <Section title="앞으로 확인할 사항">
          <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink-secondary">{item.watchPoints}</p>
        </Section>
      )}

      <Section title="분류·신뢰도">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-xl border border-line bg-surface p-4 text-sm sm:grid-cols-3">
          <MetaItem label="중요도" value={`${item.importanceScore} / 100`} />
          <MetaItem label="출처 신뢰도" value={`${item.sourceReliability} / 100`} />
          <MetaItem label="요약 충실도" value={`${item.summaryConfidence} / 100`} />
          <MetaItem label="사건 그룹" value={item.dupGroupId} />
          <MetaItem label="배치" value={item.editionDate} />
          <MetaItem label="상태" value={item.status === "published" ? "발행됨" : item.status} />
        </dl>
        <p className="mt-2 text-xs text-ink-muted">
          중요도·신뢰도는 규칙 기반으로 계산됩니다. 산정 기준은{" "}
          <Link href="/methodology" className="underline">
            방법론
          </Link>
          을 참고하세요. 요약·시사점은 자동 생성 내용으로 원문 확인이 필요할 수 있습니다.
        </p>
      </Section>

      {(item.signals?.length ?? 0) > 0 || (item.companies?.length ?? 0) > 0 ? (
        <Section title="시그널·엔티티">
          <div className="flex flex-wrap gap-1.5">
            {item.signals?.map((s) => <SignalTag key={s} signal={s} />)}
            {item.companies?.map((c) => (
              <Link key={c} href={`/news?company=${encodeURIComponent(c)}`}>
                <Tag>{c}</Tag>
              </Link>
            ))}
            {item.technologies?.map((t) => <Tag key={t}>{t}</Tag>)}
            {item.keywords?.slice(0, 8).map((k) => <Tag key={k}>{k}</Tag>)}
          </div>
        </Section>
      ) : null}

      {(sameEvent.length > 0 || (item.relatedUrls?.length ?? 0) > 0) && (
        <Section title="동일 사건을 보도한 다른 출처">
          <ul className="flex flex-col gap-1.5 text-sm">
            {sameEvent.map((other) => (
              <li key={other.id}>
                <Link href={`/news/${other.id}`} className="text-ink-secondary hover:text-accent-ink hover:underline">
                  {other.sourceName}: {other.title}
                </Link>
              </li>
            ))}
            {item.relatedUrls
              ?.filter((r) => !sameEvent.some((s) => s.sourceUrl === r.url))
              .map((r) => (
                <li key={r.url}>
                  <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-ink-secondary hover:text-accent-ink hover:underline">
                    {r.sourceName} <ExternalLink size={11} className="inline" aria-hidden />
                  </a>
                </li>
              ))}
          </ul>
        </Section>
      )}

      {related.length > 0 && (
        <Section title="관련 뉴스">
          <div className="grid gap-3 sm:grid-cols-2">
            {related.map((r) => (
              <NewsCard key={r.id} item={toCardData(r)} />
            ))}
          </div>
        </Section>
      )}
    </article>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-sm font-bold text-ink">{title}</h2>
      {children}
    </section>
  );
}

function MetaItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="mt-0.5 truncate font-medium text-ink-secondary">{value}</dd>
    </div>
  );
}
