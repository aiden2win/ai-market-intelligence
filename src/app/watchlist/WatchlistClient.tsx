"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Plus, X } from "lucide-react";
import NewsCard, { type NewsCardData } from "@/components/NewsCard";
import { clientState, subscribeClientState, type WatchlistState } from "@/lib/clientState";

type Tab = "watch" | "bookmarks" | "recent";

const EMPTY_WATCHLIST = '{"companies":[],"keywords":[]}';

export default function WatchlistClient() {
  const watchlistJson = useSyncExternalStore(
    subscribeClientState,
    () => clientState.getWatchlistSnapshot(),
    () => EMPTY_WATCHLIST,
  );
  const watchlist = useMemo<WatchlistState>(() => {
    try {
      const parsed = JSON.parse(watchlistJson) as Partial<WatchlistState>;
      return { companies: parsed.companies ?? [], keywords: parsed.keywords ?? [] };
    } catch {
      return { companies: [], keywords: [] };
    }
  }, [watchlistJson]);
  const [companyInput, setCompanyInput] = useState("");
  const [keywordInput, setKeywordInput] = useState("");
  const [tab, setTab] = useState<Tab>("watch");
  const [items, setItems] = useState<NewsCardData[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchMatches = useCallback(async (state: WatchlistState, activeTab: Tab) => {
    // 효과 내 동기 setState를 피하기 위해 마이크로태스크 이후 상태 갱신
    await Promise.resolve();
    setLoading(true);
    setError(null);
    try {
      if (activeTab === "watch") {
        if (state.companies.length === 0 && state.keywords.length === 0) {
          setItems([]);
          return;
        }
        // 기업별 조회 + 키워드 검색을 합쳐 중복 제거
        const requests: Promise<NewsCardData[]>[] = [
          ...state.companies.map((c) => fetchNews(`company=${encodeURIComponent(c)}`)),
          ...state.keywords.map((k) => fetchNews(`q=${encodeURIComponent(k)}`)),
        ];
        const results = await Promise.all(requests);
        const merged = new Map<number, NewsCardData>();
        for (const list of results) for (const item of list) merged.set(item.id, item);
        setItems([...merged.values()].sort((a, b) => b.importanceScore - a.importanceScore).slice(0, 60));
      } else if (activeTab === "bookmarks") {
        const ids = clientState.getBookmarks();
        if (ids.length === 0) {
          setItems([]);
          return;
        }
        const all = await fetchNews(`limit=200`);
        setItems(all.filter((i) => ids.includes(i.id)));
      } else {
        const recent = clientState.getRecent();
        if (recent.length === 0) {
          setItems([]);
          return;
        }
        const all = await fetchNews(`limit=200`);
        const order = new Map(recent.map((r, idx) => [r.id, idx]));
        setItems(
          all
            .filter((i) => order.has(i.id))
            .sort((a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99)),
        );
      }
    } catch {
      setError("뉴스를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // 데이터 페칭 효과 — 상태 갱신은 전부 비동기 연속에서만 발생한다 (fetchMatches 첫 줄에서 microtask 양보)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchMatches(watchlist, tab);
  }, [watchlist, tab, fetchMatches]);

  const addEntry = (type: "companies" | "keywords", raw: string) => {
    const value = raw.trim();
    if (!value) return;
    clientState.setWatchlist({
      ...watchlist,
      [type]: [...new Set([...watchlist[type], value])],
    });
  };

  const removeEntry = (type: "companies" | "keywords", value: string) => {
    clientState.setWatchlist({ ...watchlist, [type]: watchlist[type].filter((v) => v !== value) });
  };

  return (
    <div className="flex flex-col gap-4">
      <section className="grid gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2">
        <EntryEditor
          label="관심 기업"
          placeholder="예: OpenAI"
          input={companyInput}
          setInput={setCompanyInput}
          values={watchlist.companies}
          onAdd={(v) => {
            addEntry("companies", v);
            setCompanyInput("");
          }}
          onRemove={(v) => removeEntry("companies", v)}
        />
        <EntryEditor
          label="관심 키워드·기술"
          placeholder="예: RAG, 로보틱스"
          input={keywordInput}
          setInput={setKeywordInput}
          values={watchlist.keywords}
          onAdd={(v) => {
            addEntry("keywords", v);
            setKeywordInput("");
          }}
          onRemove={(v) => removeEntry("keywords", v)}
        />
      </section>

      <div role="tablist" aria-label="Watchlist 보기" className="flex gap-1 rounded-xl border border-line bg-surface p-1 text-sm">
        {(
          [
            ["watch", "관심 뉴스"],
            ["bookmarks", "북마크"],
            ["recent", "최근 본 뉴스"],
          ] as Array<[Tab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`flex-1 rounded-lg px-3 py-1.5 ${tab === key ? "bg-accent-soft font-semibold text-accent-ink" : "text-ink-secondary hover:bg-surface-2"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid gap-3 md:grid-cols-2" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-xl border border-line bg-surface" />
          ))}
        </div>
      ) : error ? (
        <p className="rounded-xl border border-critical/30 bg-critical-soft p-6 text-sm text-critical">{error}</p>
      ) : !items || items.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface px-6 py-16 text-center text-sm text-ink-muted">
          {tab === "watch" ? (
            watchlist.companies.length === 0 && watchlist.keywords.length === 0 ? (
              <p>위에서 관심 기업이나 키워드를 먼저 등록해 보세요.</p>
            ) : (
              <p>등록한 조건에 맞는 발행 뉴스가 아직 없습니다.</p>
            )
          ) : tab === "bookmarks" ? (
            <p>
              북마크한 뉴스가 없습니다. 뉴스 카드의 북마크 아이콘을 눌러 저장하세요.{" "}
              <Link href="/news" className="underline">
                전체 뉴스 보기
              </Link>
            </p>
          ) : (
            <p>최근 본 뉴스가 없습니다.</p>
          )}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {items.map((item) => (
            <NewsCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}

async function fetchNews(query: string): Promise<NewsCardData[]> {
  const response = await fetch(`/api/news?${query}`);
  if (!response.ok) throw new Error("fetch failed");
  const body = await response.json();
  return (body.items ?? []) as NewsCardData[];
}

function EntryEditor({
  label,
  placeholder,
  input,
  setInput,
  values,
  onAdd,
  onRemove,
}: {
  label: string;
  placeholder: string;
  input: string;
  setInput: (v: string) => void;
  values: string[];
  onAdd: (v: string) => void;
  onRemove: (v: string) => void;
}) {
  return (
    <div>
      <label className="text-xs font-semibold text-ink-muted">{label}</label>
      <form
        className="mt-1.5 flex gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          onAdd(input);
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={placeholder}
          aria-label={label}
          maxLength={60}
          className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm text-ink placeholder:text-ink-muted"
        />
        <button type="submit" aria-label={`${label} 추가`} className="rounded-lg bg-accent px-2.5 text-white dark:text-ink">
          <Plus size={14} />
        </button>
      </form>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {values.length === 0 && <span className="text-xs text-ink-muted">등록된 항목이 없습니다.</span>}
        {values.map((value) => (
          <span key={value} className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-2 py-1 text-xs text-ink-secondary">
            {value}
            <button aria-label={`${value} 삭제`} onClick={() => onRemove(value)} className="text-ink-muted hover:text-critical">
              <X size={11} />
            </button>
          </span>
        ))}
      </div>
    </div>
  );
}
