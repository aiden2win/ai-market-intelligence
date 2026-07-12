"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Bookmark, ExternalLink } from "lucide-react";
import { ConfidenceBadge, ImportanceBadge, SourceTypeBadge, Tag } from "./Badges";
import { clientState, subscribeClientState } from "@/lib/clientState";
import { formatDateTime } from "@/lib/config";

export interface NewsCardData {
  id: number;
  title: string;
  titleKo?: string | null;
  summary: string;
  businessImpact?: string | null;
  sourceName: string;
  sourceUrl: string;
  sourceType: string;
  category: string;
  signals: string[];
  companies: string[];
  importanceScore: number;
  confidenceLevel: string;
  publishedAt?: string | Date | null;
  relatedUrls?: Array<{ sourceName: string; url: string }>;
  highlight?: boolean;
}

export default function NewsCard({ item }: { item: NewsCardData }) {
  const bookmarked = useSyncExternalStore(
    subscribeClientState,
    () => clientState.getBookmarks().includes(item.id),
    () => false,
  );
  const isRead = useSyncExternalStore(
    subscribeClientState,
    () => clientState.getReadIds().includes(item.id),
    () => false,
  );

  const displayTitle = item.titleKo?.trim() || item.title;

  return (
    <article
      className={`group relative rounded-xl border bg-surface p-4 transition-colors hover:border-accent/50 ${
        item.highlight ? "border-accent/40 shadow-sm" : "border-line"
      } ${isRead ? "opacity-80" : ""}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <ImportanceBadge score={item.importanceScore} />
          <ConfidenceBadge level={item.confidenceLevel} />
          <SourceTypeBadge type={item.sourceType} />
          {isRead && <span className="text-[11px] text-ink-muted">읽음</span>}
        </div>
        <button
          aria-label={bookmarked ? "북마크 해제" : "북마크"}
          aria-pressed={bookmarked}
          onClick={() => clientState.toggleBookmark(item.id)}
          className={`rounded-md p-1 ${bookmarked ? "text-accent" : "text-ink-muted hover:text-ink-secondary"}`}
        >
          <Bookmark size={15} fill={bookmarked ? "currentColor" : "none"} />
        </button>
      </div>

      <h3 className="mt-2 text-[15px] font-semibold leading-snug text-ink">
        <Link
          href={`/news/${item.id}`}
          onClick={() => {
            clientState.markRead(item.id);
            clientState.pushRecent({ id: item.id, title: displayTitle });
          }}
          className="hover:text-accent-ink hover:underline"
        >
          {displayTitle}
        </Link>
      </h3>
      {item.titleKo?.trim() && <p className="mt-0.5 line-clamp-1 text-xs text-ink-muted">{item.title}</p>}

      <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-ink-secondary">{item.summary}</p>

      {item.businessImpact && (
        <p className="mt-2 line-clamp-2 rounded-lg bg-surface-2 px-2.5 py-1.5 text-[13px] leading-relaxed text-ink-secondary">
          <span className="font-semibold text-ink">시사점</span> {item.businessImpact}
        </p>
      )}

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <Tag>{item.category}</Tag>
        {item.companies.slice(0, 3).map((c) => (
          <Tag key={c}>{c}</Tag>
        ))}
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-ink-muted">
        <span className="truncate">
          {item.sourceName} · {formatDateTime(item.publishedAt)}
          {item.relatedUrls && item.relatedUrls.length > 0 && ` · 관련 출처 ${item.relatedUrls.length}건`}
        </span>
        <a
          href={item.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1 text-ink-muted hover:text-accent-ink"
        >
          원문 <ExternalLink size={11} aria-hidden />
        </a>
      </div>
    </article>
  );
}
