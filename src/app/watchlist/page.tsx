import WatchlistClient from "./WatchlistClient";

export const metadata = { title: "Watchlist" };

export default function WatchlistPage() {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Watchlist</h1>
        <p className="mt-1 text-sm text-ink-muted">
          관심 기업·키워드를 등록하면 관련 뉴스만 모아 볼 수 있습니다. 북마크한 뉴스와 최근 본 뉴스도 여기에 모입니다.
          (이 브라우저에만 저장됩니다 — 로그인 없이 사용)
        </p>
      </div>
      <WatchlistClient />
    </div>
  );
}
