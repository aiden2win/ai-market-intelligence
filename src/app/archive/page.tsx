import Link from "next/link";
import { formatDateTime, formatEditionDate } from "@/lib/config";
import { listPublishedEditions } from "@/db/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "브리핑 아카이브" };

interface BriefingShape {
  headline?: string;
}

export default async function ArchivePage() {
  let editions: Awaited<ReturnType<typeof listPublishedEditions>> = [];
  let loadError = false;
  try {
    editions = await listPublishedEditions(90);
  } catch {
    loadError = true;
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight">브리핑 아카이브</h1>
        <p className="mt-1 text-sm text-ink-muted">지난 일자별 브리핑과 해당 날짜의 뉴스 배치를 조회합니다.</p>
      </div>

      {loadError ? (
        <p className="rounded-xl border border-critical/30 bg-critical-soft p-6 text-sm text-critical">
          아카이브를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.
        </p>
      ) : editions.length === 0 ? (
        <p className="rounded-xl border border-line bg-surface px-6 py-16 text-center text-sm text-ink-muted">
          아직 발행된 브리핑이 없습니다.
        </p>
      ) : (
        <ol className="flex flex-col gap-2">
          {editions.map((edition) => {
            const briefing = (edition.briefing ?? {}) as BriefingShape;
            const stats = (edition.stats ?? {}) as { totalItems?: number };
            return (
              <li key={edition.editionDate}>
                <Link
                  href={`/archive/${edition.editionDate}`}
                  className="flex flex-col gap-1 rounded-xl border border-line bg-surface px-4 py-3 hover:border-accent/50"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold text-ink">{formatEditionDate(edition.editionDate)}</span>
                    <span className="text-xs text-ink-muted">
                      뉴스 {stats.totalItems ?? "-"}건 · 발행 {formatDateTime(edition.publishedAt)}
                    </span>
                  </div>
                  {briefing.headline && <p className="line-clamp-1 text-sm text-ink-secondary">{briefing.headline}</p>}
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
