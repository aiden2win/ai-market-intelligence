import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { SignalTag } from "@/components/Badges";
import NewsCard from "@/components/NewsCard";
import { formatDateTime, formatEditionDate } from "@/lib/config";
import { toCardData } from "@/lib/serialize";
import { getEditionByDate, listPublishedNews } from "@/db/queries";

export const dynamic = "force-dynamic";

interface BriefingShape {
  headline?: string;
  summary?: string;
  topThemes?: string[];
  editorNote?: string | null;
}

export default async function ArchiveDatePage({ params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) notFound();

  const edition = await getEditionByDate(date).catch(() => null);
  if (!edition || edition.status !== "published") notFound();

  const items = await listPublishedNews({ editionDate: date, sort: "importance", limit: 200 }).catch(() => []);
  const briefing = (edition.briefing ?? {}) as BriefingShape;

  return (
    <div className="flex flex-col gap-5">
      <Link href="/archive" className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink-secondary">
        <ArrowLeft size={14} aria-hidden /> 아카이브
      </Link>

      <div>
        <h1 className="text-xl font-bold tracking-tight">{formatEditionDate(date)} 브리핑</h1>
        <p className="mt-1 text-xs text-ink-muted">
          발행 {formatDateTime(edition.publishedAt)} · 배치 {edition.batchId}
        </p>
      </div>

      <section className="rounded-2xl border border-line bg-surface p-5">
        <p className="text-lg font-bold leading-snug text-ink">{briefing.headline}</p>
        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-secondary">{briefing.summary}</p>
        {(briefing.topThemes?.length ?? 0) > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {briefing.topThemes!.map((t) => (
              <SignalTag key={t} signal={t} />
            ))}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-bold text-ink">이 날의 뉴스 {items.length}건</h2>
        {items.length === 0 ? (
          <p className="rounded-xl border border-line bg-surface p-6 text-sm text-ink-muted">뉴스가 없습니다.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {items.map((item) => (
              <NewsCard key={item.id} item={toCardData(item)} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
