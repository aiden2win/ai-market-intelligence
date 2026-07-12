"use client";

/**
 * 로그인 없는 v1의 사용자 상태 — localStorage 기반.
 * (향후 계정 기반으로 확장 시 이 모듈만 서버 저장소로 교체)
 */

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 저장 불가(시크릿 모드 등)여도 기능 자체는 동작
  }
}

const KEYS = {
  bookmarks: "ami-bookmarks",
  read: "ami-read",
  watchlist: "ami-watchlist",
  recent: "ami-recent",
} as const;

/** useSyncExternalStore용 구독 지점 — 상태 변경 시 컴포넌트 재조회 */
const listeners = new Set<() => void>();

export function subscribeClientState(callback: () => void): () => void {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

function notify(): void {
  for (const listener of listeners) listener();
}

export interface WatchlistState {
  companies: string[];
  keywords: string[];
}

export const clientState = {
  getBookmarks: (): number[] => read(KEYS.bookmarks, []),
  toggleBookmark(id: number): number[] {
    const current = new Set(read<number[]>(KEYS.bookmarks, []));
    if (current.has(id)) current.delete(id);
    else current.add(id);
    const next = [...current];
    write(KEYS.bookmarks, next);
    notify();
    return next;
  },
  getReadIds: (): number[] => read(KEYS.read, []),
  markRead(id: number): void {
    const current = new Set(read<number[]>(KEYS.read, []));
    if (!current.has(id)) {
      current.add(id);
      write(KEYS.read, [...current].slice(-500));
      notify();
    }
  },
  getWatchlist: (): WatchlistState => read(KEYS.watchlist, { companies: [], keywords: [] }),
  setWatchlist(state: WatchlistState): void {
    write(KEYS.watchlist, {
      companies: state.companies.slice(0, 30),
      keywords: state.keywords.slice(0, 30),
    });
    notify();
  },
  /** useSyncExternalStore 스냅샷용 — 문자열이라 참조 안정성 문제가 없다 */
  getWatchlistSnapshot(): string {
    if (typeof window === "undefined") return '{"companies":[],"keywords":[]}';
    return localStorage.getItem(KEYS.watchlist) ?? '{"companies":[],"keywords":[]}';
  },
  getRecent: (): Array<{ id: number; title: string; at: string }> => read(KEYS.recent, []),
  pushRecent(entry: { id: number; title: string }): void {
    const current = read<Array<{ id: number; title: string; at: string }>>(KEYS.recent, []);
    const next = [{ ...entry, at: new Date().toISOString() }, ...current.filter((e) => e.id !== entry.id)].slice(0, 20);
    write(KEYS.recent, next);
    notify();
  },
};
