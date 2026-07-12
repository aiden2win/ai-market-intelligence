"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Search } from "lucide-react";
import { CATEGORIES, CONFIDENCE_LABELS, SIGNALS } from "@/lib/taxonomy";

/** 전체 뉴스 필터·검색·정렬 바 — URL searchParams와 동기화 */
export default function FiltersBar({ companies }: { companies: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  const [q, setQ] = useState(searchParams.get("q") ?? "");

  useEffect(() => {
    setQ(searchParams.get("q") ?? "");
  }, [searchParams]);

  const setParam = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    startTransition(() => router.replace(`${pathname}?${params.toString()}`, { scroll: false }));
  };

  const select = (key: string, label: string, options: Array<{ value: string; label: string }>) => (
    <label className="flex items-center gap-1.5 text-xs text-ink-muted">
      {label}
      <select
        value={searchParams.get(key) ?? ""}
        onChange={(e) => setParam(key, e.target.value)}
        className="rounded-lg border border-line bg-surface px-2 py-1.5 text-xs text-ink"
      >
        <option value="">전체</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setParam("q", q.trim());
        }}
        className="flex items-center gap-2"
        role="search"
      >
        <div className="relative flex-1">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-muted" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="제목·기업·기술·키워드 검색"
            aria-label="뉴스 검색"
            className="w-full rounded-lg border border-line bg-surface py-1.5 pl-8 pr-2 text-sm text-ink placeholder:text-ink-muted"
          />
        </div>
        <button type="submit" className="rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-white dark:text-ink">
          검색
        </button>
      </form>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {select("sort", "정렬", [
          { value: "latest", label: "최신순" },
          { value: "importance", label: "중요도순" },
          { value: "reliability", label: "출처 신뢰도순" },
        ])}
        {select("category", "카테고리", CATEGORIES.map((c) => ({ value: c, label: c })))}
        {select("signal", "시그널", SIGNALS.map((s) => ({ value: s, label: s })))}
        {select("company", "기업", companies.slice(0, 40).map((c) => ({ value: c, label: c })))}
        {select("sourceType", "출처 유형", [
          { value: "official", label: "공식 발표" },
          { value: "media", label: "언론 보도" },
          { value: "sns", label: "SNS·커뮤니티" },
          { value: "research", label: "연구·논문" },
          { value: "government", label: "정부·규제기관" },
        ])}
        {select("region", "지역", [
          { value: "korea", label: "국내" },
          { value: "global", label: "글로벌" },
        ])}
        {select(
          "confidence",
          "신뢰도",
          Object.entries(CONFIDENCE_LABELS).map(([value, label]) => ({ value, label })),
        )}
        {(searchParams.get("q") || searchParams.get("category") || searchParams.get("signal") || searchParams.get("company") || searchParams.get("sourceType") || searchParams.get("region") || searchParams.get("confidence") || searchParams.get("date")) && (
          <button
            onClick={() => startTransition(() => router.replace(pathname, { scroll: false }))}
            className="text-xs text-ink-muted underline hover:text-ink-secondary"
          >
            필터 초기화
          </button>
        )}
      </div>
    </div>
  );
}
