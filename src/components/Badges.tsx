import { AlertTriangle, CheckCircle2, CircleAlert, Clock } from "lucide-react";
import { CONFIDENCE_LABELS, type ConfidenceLevel } from "@/lib/taxonomy";

/** 중요도: 순서형 스케일 — 단일 색조 강도 + 텍스트 라벨 (색상만으로 구분하지 않음) */
export function ImportanceBadge({ score }: { score: number }) {
  const level = score >= 80 ? "Critical" : score >= 65 ? "High" : score >= 45 ? "Medium" : "Low";
  const cls =
    level === "Critical"
      ? "bg-critical-soft text-critical"
      : level === "High"
        ? "bg-accent-soft text-accent-ink"
        : "bg-surface-2 text-ink-secondary";
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${cls}`}>
      {level === "Critical" && <AlertTriangle size={11} aria-hidden />}
      {level} · {score}
    </span>
  );
}

/** 신뢰도 구분: 공식 발표/복수 출처/단일 보도/관측/미확인 — 아이콘+라벨 */
export function ConfidenceBadge({ level }: { level: string }) {
  const l = level as ConfidenceLevel;
  const label = CONFIDENCE_LABELS[l] ?? level;
  const style =
    l === "confirmed"
      ? { cls: "bg-good-soft text-good", Icon: CheckCircle2 }
      : l === "cross_checked"
        ? { cls: "bg-good-soft text-good", Icon: CheckCircle2 }
        : l === "unverified" || l === "observation"
          ? { cls: "bg-warning-soft text-warning", Icon: CircleAlert }
          : { cls: "bg-surface-2 text-ink-secondary", Icon: Clock };
  const Icon = style.Icon;
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium ${style.cls}`}>
      <Icon size={11} aria-hidden />
      {label}
    </span>
  );
}

export function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-md border border-line bg-surface px-1.5 py-0.5 text-[11px] text-ink-secondary">
      {children}
    </span>
  );
}

export function SignalTag({ signal }: { signal: string }) {
  return (
    <span className="inline-flex items-center rounded-md bg-accent-soft px-1.5 py-0.5 text-[11px] font-medium text-accent-ink">
      {signal}
    </span>
  );
}

const SOURCE_TYPE_LABELS: Record<string, string> = {
  official: "공식 발표",
  media: "언론 보도",
  sns: "SNS·커뮤니티",
  research: "연구·논문",
  government: "정부·규제기관",
};

export function SourceTypeBadge({ type }: { type: string }) {
  return <Tag>{SOURCE_TYPE_LABELS[type] ?? type}</Tag>;
}

const EDITION_STATUS_LABELS: Record<string, { label: string; tone: "good" | "warning" | "critical" | "muted" }> = {
  published: { label: "발행 완료", tone: "good" },
  ready: { label: "발행 대기", tone: "warning" },
  processing: { label: "처리 중", tone: "warning" },
  validation: { label: "검증 중", tone: "warning" },
  collecting: { label: "수집 중", tone: "warning" },
  delayed: { label: "지연", tone: "critical" },
  failed: { label: "실패", tone: "critical" },
  draft: { label: "초안", tone: "muted" },
};

export function EditionStatusBadge({ status }: { status: string }) {
  const info = EDITION_STATUS_LABELS[status] ?? { label: status, tone: "muted" as const };
  const cls =
    info.tone === "good"
      ? "bg-good-soft text-good"
      : info.tone === "warning"
        ? "bg-warning-soft text-warning"
        : info.tone === "critical"
          ? "bg-critical-soft text-critical"
          : "bg-surface-2 text-ink-secondary";
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold ${cls}`}>{info.label}</span>
  );
}
