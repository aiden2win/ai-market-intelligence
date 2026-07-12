"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** 관리자 수동 작업 버튼 + 아이템 행 */

function useAdminAction() {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const run = async (action: string, extra: Record<string, unknown> = {}, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setPending(action);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/actions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessage(`실패: ${body.error ?? response.status}`);
      } else if (body.result && body.result.published === false) {
        setMessage(`발행되지 않음: ${body.result.reason}`);
      } else {
        setMessage("완료");
        router.refresh();
      }
    } catch {
      setMessage("요청 실패");
    } finally {
      setPending(null);
    }
  };

  return { run, pending, message };
}

export default function AdminActions() {
  const { run, pending, message } = useAdminAction();
  const router = useRouter();

  return (
    <section className="rounded-xl border border-line bg-surface p-4">
      <h2 className="text-sm font-bold">수동 작업</h2>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          onClick={() =>
            run("publish_now", {}, "ready 상태의 배치를 지금 발행합니다. 검증을 통과한 배치만 발행됩니다. 계속할까요?")
          }
          disabled={pending !== null}
          className="rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50 dark:text-ink"
        >
          {pending === "publish_now" ? "발행 중..." : "지금 발행 (ready 배치)"}
        </button>
        <button
          onClick={() => router.refresh()}
          className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink-secondary hover:bg-surface-2"
        >
          상태 새로고침
        </button>
        <button
          onClick={async () => {
            await fetch("/api/admin/login", { method: "DELETE" });
            router.refresh();
          }}
          className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink-secondary hover:bg-surface-2"
        >
          로그아웃
        </button>
        {message && <span className="text-xs text-ink-muted">{message}</span>}
      </div>
      <p className="mt-2 text-xs text-ink-muted">
        수집 재실행·동기화 재실행은 데이터 원본이 로컬 Mac에 있으므로 로컬에서 실행합니다:{" "}
        <code className="rounded bg-surface-2 px-1">npm run openclaw:sync</code> (자세한 방법: OPENCLAW_OPERATIONS.md)
      </p>
    </section>
  );
}

export function ItemRow({
  id,
  title,
  status,
  score,
  source,
}: {
  id: number;
  title: string;
  status: string;
  score: number;
  source: string;
}) {
  const { run, pending, message } = useAdminAction();
  const isRejected = status === "rejected";

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-2 px-3 py-2 text-sm">
      <span className={`min-w-0 flex-1 truncate ${isRejected ? "text-ink-muted line-through" : "text-ink-secondary"}`}>
        [{score}] {title} <span className="text-xs text-ink-muted">— {source}</span>
      </span>
      <span className="flex items-center gap-1.5">
        {message && <span className="text-xs text-ink-muted">{message}</span>}
        <span className="text-xs text-ink-muted">{status}</span>
        {isRejected ? (
          <button
            onClick={() => run("restore_item", { itemId: id })}
            disabled={pending !== null}
            className="rounded-md border border-line px-2 py-1 text-xs text-ink-secondary hover:bg-surface disabled:opacity-50"
          >
            복구
          </button>
        ) : (
          <button
            onClick={() => run("reject_item", { itemId: id }, "이 뉴스를 비공개 처리할까요?")}
            disabled={pending !== null}
            className="rounded-md border border-critical/40 px-2 py-1 text-xs text-critical hover:bg-critical-soft disabled:opacity-50"
          >
            비공개
          </button>
        )}
      </span>
    </li>
  );
}
