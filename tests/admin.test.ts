import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/** 관리자 비공개/복구가 원자적 발행 원칙을 지키는지 검증 (PGlite) */

beforeEach(async () => {
  const { resetDbForTests } = await import("@/db");
  resetDbForTests();
  delete process.env.DATABASE_URL;
});

async function ingestFixture(editionDate: string, runId: string) {
  const { transformOpenclawOutput } = await import("@/lib/transform");
  const { ingestBatch } = await import("@/lib/pipeline");
  const fixture = JSON.parse(readFileSync(resolve(__dirname, "fixtures/openclaw-sample.json"), "utf-8"));
  const { payload } = transformOpenclawOutput(fixture, { editionDate, runId });
  await ingestBatch(payload);
  return payload;
}

describe("reject/restore와 발행 상태", () => {
  it("발행 전 복구는 ready로 되돌린다 (단독 공개 방지)", async () => {
    const { rejectItem, restoreItem, listEditionItemsAdmin, listPublishedNews } = await import("@/db/queries");
    await ingestFixture("2026-07-11", "run-admin-0000001");

    const items = await listEditionItemsAdmin("2026-07-11");
    const target = items[0];
    expect(target.status).toBe("ready");

    await rejectItem(target.id);
    const restoredTo = await restoreItem(target.id);
    expect(restoredTo).toBe("ready"); // published가 아니라 ready

    // 공개 조회에는 여전히 노출되지 않아야 한다
    const publicRows = await listPublishedNews({ editionDate: "2026-07-11", limit: 200, representativeOnly: false });
    expect(publicRows).toHaveLength(0);
  });

  it("발행 후 복구는 published로 되돌린다", async () => {
    const { publishDue } = await import("@/lib/pipeline");
    const { rejectItem, restoreItem, listEditionItemsAdmin } = await import("@/db/queries");
    await ingestFixture("2026-07-11", "run-admin-0000002");
    const publish = await publishDue();
    expect(publish.published).toBe(true);

    const items = await listEditionItemsAdmin("2026-07-11");
    const target = items[0];
    await rejectItem(target.id);
    const restoredTo = await restoreItem(target.id);
    expect(restoredTo).toBe("published");
  });

  it("rejected가 아닌 아이템은 복구 대상이 아니다", async () => {
    const { restoreItem, listEditionItemsAdmin } = await import("@/db/queries");
    await ingestFixture("2026-07-11", "run-admin-0000003");
    const items = await listEditionItemsAdmin("2026-07-11");
    expect(await restoreItem(items[0].id)).toBeNull(); // ready 상태 → 복구 불가
    expect(await restoreItem(999999)).toBeNull(); // 존재하지 않음
  });
});

describe("조회 계층의 limit/offset 방어", () => {
  it("NaN·음수 limit/offset이 들어와도 쿼리가 실패하지 않는다", async () => {
    const { publishDue } = await import("@/lib/pipeline");
    const { listPublishedNews } = await import("@/db/queries");
    await ingestFixture("2026-07-11", "run-admin-0000004");
    await publishDue();

    const withNaN = await listPublishedNews({ editionDate: "2026-07-11", limit: Number("abc"), offset: Number.NaN });
    expect(withNaN.length).toBeGreaterThan(0);
    const withNegative = await listPublishedNews({ editionDate: "2026-07-11", limit: -5, offset: -999 });
    expect(withNegative.length).toBeGreaterThan(0); // limit -5 → 1로 클램프
  });
});
