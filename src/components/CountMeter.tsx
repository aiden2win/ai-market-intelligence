/**
 * 단일 색조 수평 카운트 미터 (동일 지표의 크기 비교 — sequential 역할).
 * dataviz 규칙: 얇은 마크, 둥근 데이터 끝, 텍스트는 텍스트 토큰.
 */
export default function CountMeter({
  data,
  max,
  linkPrefix,
}: {
  data: Array<{ value: string; count: number }>;
  max?: number;
  linkPrefix?: string;
}) {
  if (data.length === 0) return <p className="text-sm text-ink-muted">데이터가 없습니다.</p>;
  const top = max ?? Math.max(...data.map((d) => d.count));
  return (
    <ul className="flex flex-col gap-1.5">
      {data.map((d) => (
        <li key={d.value} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-[13px]">
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2">
              {linkPrefix ? (
                <a href={`${linkPrefix}${encodeURIComponent(d.value)}`} className="truncate text-ink-secondary hover:text-accent-ink hover:underline">
                  {d.value}
                </a>
              ) : (
                <span className="truncate text-ink-secondary">{d.value}</span>
              )}
            </div>
            <div className="mt-1 h-1.5 w-full rounded-full bg-surface-2">
              <div
                className="h-1.5 rounded-full bg-accent"
                style={{ width: `${Math.max(4, Math.round((d.count / top) * 100))}%` }}
              />
            </div>
          </div>
          <span className="w-7 text-right text-xs tabular-nums text-ink-muted">{d.count}</span>
        </li>
      ))}
    </ul>
  );
}
