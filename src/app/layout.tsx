import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import ThemeToggle from "@/components/ThemeToggle";

export const metadata: Metadata = {
  title: {
    default: "AI Market Intelligence — 매일 아침 8시 AI 산업 브리핑",
    template: "%s | AI Market Intelligence",
  },
  description:
    "전략기획·사업개발·투자 담당자를 위한 AI 산업 마켓 인텔리전스. 매일 아침 8시, 주요 뉴스의 비즈니스 시사점과 모니터링 포인트를 제공합니다.",
};

const NAV = [
  { href: "/", label: "대시보드" },
  { href: "/news", label: "전체 뉴스" },
  { href: "/archive", label: "아카이브" },
  { href: "/watchlist", label: "Watchlist" },
  { href: "/methodology", label: "방법론" },
];

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko" suppressHydrationWarning className="h-full antialiased">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('ami-theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark');}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="flex min-h-full flex-col">
        <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur">
          <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-3 px-4">
            <Link href="/" className="flex items-baseline gap-2 whitespace-nowrap">
              <span className="text-[15px] font-bold tracking-tight text-ink">AI Market Intelligence</span>
              <span className="hidden text-xs text-ink-muted sm:inline">매일 아침 8시 발행</span>
            </Link>
            <nav aria-label="주요 메뉴" className="flex items-center gap-1 overflow-x-auto text-sm">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="whitespace-nowrap rounded-lg px-2.5 py-1.5 text-ink-secondary hover:bg-surface-2 hover:text-ink"
                >
                  {item.label}
                </Link>
              ))}
              <ThemeToggle />
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-6">{children}</main>
        <footer className="border-t border-line bg-surface">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-4 py-6 text-xs text-ink-muted">
            <p>
              AI Market & Competitor Intelligence — 로컬 OpenClaw 뉴스 에이전트가 조사한 결과를 검증·분류해 매일 아침
              발행합니다. 모든 뉴스는 원문 링크와 출처를 함께 표시합니다.
            </p>
            <p>
              요약·시사점에는 자동 생성 내용이 포함되며 사실 확인이 필요할 수 있습니다.{" "}
              <Link href="/methodology" className="underline hover:text-ink-secondary">
                데이터 출처와 방법론
              </Link>
              에서 산정 기준과 한계를 확인하세요.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
