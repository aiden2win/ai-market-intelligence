import { editionDateOf, formatDateTime, SCHEDULE } from "@/lib/config";
import { isAdminConfigured, isAdminRequest } from "@/lib/adminAuth";
import { listAllEditions, listEditionItemsAdmin, listRecentRuns } from "@/db/queries";
import { EditionStatusBadge } from "@/components/Badges";
import AdminLoginForm from "./AdminLoginForm";
import AdminActions, { ItemRow } from "./AdminActions";

export const dynamic = "force-dynamic";
export const metadata = { title: "관리자" };

export default async function AdminPage() {
  if (!isAdminConfigured()) {
    return (
      <Shell>
        <p className="rounded-xl border border-warning/40 bg-warning-soft p-4 text-sm text-warning">
          관리자 기능이 설정되지 않았습니다. 환경변수 <code>ADMIN_PASSWORD</code>를 설정한 뒤 다시 배포하세요.
        </p>
      </Shell>
    );
  }

  const authed = await isAdminRequest();
  if (!authed) {
    return (
      <Shell>
        <AdminLoginForm />
      </Shell>
    );
  }

  const today = editionDateOf();
  const [editions, runs] = await Promise.all([
    listAllEditions(14).catch(() => []),
    listRecentRuns(20).catch(() => []),
  ]);
  const todayEdition = editions.find((e) => e.editionDate === today) ?? null;
  const todayItems = todayEdition ? await listEditionItemsAdmin(today).catch(() => []) : [];
  const latestItems = !todayEdition && editions[0] ? await listEditionItemsAdmin(editions[0].editionDate).catch(() => []) : todayItems;
  const itemsEditionDate = todayEdition ? today : editions[0]?.editionDate;

  return (
    <Shell>
      {/* 오늘 상태 */}
      <section className="rounded-xl border border-line bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold">오늘 작업 상태 — {today}</h2>
          <EditionStatusBadge status={todayEdition?.status ?? "collecting"} />
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <Meta label="발행 예정" value={`${SCHEDULE.publishTime} (KST)`} />
          <Meta label="실제 발행" value={formatDateTime(todayEdition?.publishedAt)} />
          <Meta label="수집 뉴스" value={todayEdition ? `${(todayEdition.stats as { totalItems?: number })?.totalItems ?? "-"}건` : "-"} />
          <Meta label="마지막 갱신" value={formatDateTime(todayEdition?.updatedAt)} />
        </dl>
        <p className="mt-2 text-xs text-ink-muted">
          수집은 로컬 Mac의 OpenClaw 크론({SCHEDULE.collectionStart})이 시작합니다. 이 화면에서는 발행·비공개 처리만
          수행할 수 있고, 수동 수집·동기화는 로컬 스크립트로 실행합니다 (OPENCLAW_OPERATIONS.md 참고).
        </p>
      </section>

      <AdminActions />

      {/* 최근 실행 기록 */}
      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="text-sm font-bold">최근 실행 기록</h2>
        {runs.length === 0 ? (
          <p className="mt-2 text-sm text-ink-muted">기록이 없습니다.</p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-xs">
              <thead>
                <tr className="border-b border-line text-left text-ink-muted">
                  <th className="py-1.5 pr-3 font-medium">시작</th>
                  <th className="py-1.5 pr-3 font-medium">종류</th>
                  <th className="py-1.5 pr-3 font-medium">Edition</th>
                  <th className="py-1.5 pr-3 font-medium">수신</th>
                  <th className="py-1.5 pr-3 font-medium">저장</th>
                  <th className="py-1.5 pr-3 font-medium">중복</th>
                  <th className="py-1.5 pr-3 font-medium">발행 시각</th>
                  <th className="py-1.5 font-medium">상태</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run.id} className="border-b border-line text-ink-secondary">
                    <td className="py-1.5 pr-3 tabular-nums">{formatDateTime(run.startedAt)}</td>
                    <td className="py-1.5 pr-3">{run.kind}</td>
                    <td className="py-1.5 pr-3">{run.editionDate}</td>
                    <td className="py-1.5 pr-3 tabular-nums">{run.itemsReceived}</td>
                    <td className="py-1.5 pr-3 tabular-nums">{run.itemsInserted}</td>
                    <td className="py-1.5 pr-3 tabular-nums">{run.itemsDuplicate}</td>
                    <td className="py-1.5 pr-3 tabular-nums">{formatDateTime(run.publishedAt)}</td>
                    <td className="py-1.5">
                      <span className={run.status === "ok" ? "text-good" : run.status === "failed" ? "text-critical" : "text-warning"}>
                        {run.status}
                      </span>
                      {(run.errors?.length ?? 0) > 0 && (
                        <span className="ml-1 text-critical">({run.errors!.map((e) => e.stage).join(",")})</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Edition 목록 */}
      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="text-sm font-bold">Edition 목록</h2>
        <ul className="mt-2 flex flex-col gap-1.5 text-sm">
          {editions.map((edition) => (
            <li key={edition.editionDate} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-2 px-3 py-2">
              <span className="font-medium text-ink-secondary">{edition.editionDate}</span>
              <span className="flex items-center gap-2 text-xs text-ink-muted">
                예정 {formatDateTime(edition.scheduledPublishAt)} · 실제 {formatDateTime(edition.publishedAt)}
                <EditionStatusBadge status={edition.status} />
              </span>
            </li>
          ))}
          {editions.length === 0 && <li className="text-ink-muted">Edition이 없습니다.</li>}
        </ul>
      </section>

      {/* 아이템 관리 */}
      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="text-sm font-bold">뉴스 관리 {itemsEditionDate ? `— ${itemsEditionDate}` : ""}</h2>
        {latestItems.length === 0 ? (
          <p className="mt-2 text-sm text-ink-muted">아이템이 없습니다.</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-1.5">
            {latestItems.map((item) => (
              <ItemRow
                key={item.id}
                id={item.id}
                title={item.titleKo?.trim() || item.title}
                status={item.status}
                score={item.importanceScore}
                source={item.sourceName}
              />
            ))}
          </ul>
        )}
      </section>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight">관리자</h1>
        <p className="mt-1 text-sm text-ink-muted">일일 수집·발행 상태 확인과 수동 운영 작업.</p>
      </div>
      {children}
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="mt-0.5 font-medium text-ink-secondary">{value}</dd>
    </div>
  );
}
