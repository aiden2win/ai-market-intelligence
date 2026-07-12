"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function AdminLoginForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (response.ok) {
        router.refresh();
        return;
      }
      const body = await response.json().catch(() => ({}));
      setError(
        body.error === "too_many_attempts"
          ? "시도 횟수를 초과했습니다. 10분 후 다시 시도하세요."
          : "비밀번호가 올바르지 않습니다.",
      );
    } catch {
      setError("로그인 요청에 실패했습니다.");
    } finally {
      setLoading(false);
      setPassword("");
    }
  };

  return (
    <form onSubmit={submit} className="flex max-w-sm flex-col gap-2 rounded-xl border border-line bg-surface p-5">
      <label htmlFor="admin-password" className="text-sm font-medium text-ink">
        관리자 비밀번호
      </label>
      <input
        id="admin-password"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoComplete="current-password"
        required
        className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
      />
      {error && <p className="text-xs text-critical">{error}</p>}
      <button
        type="submit"
        disabled={loading || password.length === 0}
        className="mt-1 rounded-lg bg-accent px-3 py-2 text-sm font-medium text-white disabled:opacity-50 dark:text-ink"
      >
        {loading ? "확인 중..." : "로그인"}
      </button>
    </form>
  );
}
