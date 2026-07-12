import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * ingest → publish 파이프라인 통합 테스트.
 * PGlite(임베디드 Postgres)로 실제 SQL 경로를 실행한다.
 */

beforeEach(async () => {
  const { resetDbForTests } = await import("@/db");
  resetDbForTests();
  delete process.env.DATABASE_URL;
});

async function makePayload(editionDate: string, runId: string) {
  const { transformOpenclawOutput } = await import("@/lib/transform");
  const fixture = JSON.parse(readFileSync(resolve(__dirname, "fixtures/openclaw-sample.json"), "utf-8"));
  const { payload } = transformOpenclawOutput(fixture, { editionDate, runId });
  return payload;
}

describe("ingest → publish", () => {
  it("stores a batch as ready without exposing it, then publishes atomically", async () => {
    const { ingestBatch, publishDue } = await import("@/lib/pipeline");
    const { getLatestPublishedEdition, listPublishedNews, listAllEditions } = await import("@/db/queries");

    const payload = await makePayload("2026-07-10", "run-a-00000001");
    const result = await ingestBatch(payload);
    expect(result.inserted).toBeGreaterThan(0);
    expect(result.editionStatus).toBe("ready");

    // 발행 전에는 published 데이터가 없어야 한다
    expect(await getLatestPublishedEdition()).toBeNull();
    expect(await listPublishedNews({ editionDate: "2026-07-10" })).toHaveLength(0);

    // 과거 edition은 publish 시각과 무관하게 발행된다
    const publish = await publishDue();
    expect(publish.published).toBe(true);
    expect(publish.editionDate).toBe("2026-07-10");

    const edition = await getLatestPublishedEdition();
    expect(edition?.status).toBe("published");
    // 기본 조회는 사건 그룹의 대표 뉴스만 반환한다
    const representatives = await listPublishedNews({ editionDate: "2026-07-10", limit: 200 });
    const expectedGroups = new Set(payload.items.map((i) => i.dupGroupId)).size;
    expect(representatives.length).toBe(expectedGroups);
    // 전체 조회는 그룹 구성원 포함
    const all = await listPublishedNews({ editionDate: "2026-07-10", limit: 200, representativeOnly: false });
    expect(all.length).toBe(payload.items.length);

    const editions = await listAllEditions();
    expect(editions).toHaveLength(1);
  });

  it("is idempotent per runId and per canonical URL", async () => {
    const { ingestBatch } = await import("@/lib/pipeline");
    const payload = await makePayload("2026-07-10", "run-b-00000001");

    const first = await ingestBatch(payload);
    expect(first.inserted).toBeGreaterThan(0);

    // 같은 runId 재전송 → 아무것도 저장하지 않음
    const replay = await ingestBatch(payload);
    expect(replay.inserted).toBe(0);

    // 다른 runId, 같은 데이터 → canonical URL 중복으로 전부 걸러짐
    const second = await ingestBatch({ ...payload, runId: "run-b-00000002" });
    expect(second.inserted).toBe(0);
    expect(second.duplicates).toBe(payload.items.length);
  });

  it("marks today as delayed when nothing is ready after publish time", async () => {
    const { publishDue } = await import("@/lib/pipeline");
    const { listAllEditions } = await import("@/db/queries");

    // 발행 시각 이후로 강제 (Asia/Seoul 21시)
    const now = new Date();
    now.setUTCHours(12, 30, 0, 0); // 21:30 KST
    const result = await publishDue({ now });
    expect(result.published).toBe(false);
    expect(result.reason).toBe("not_ready_marked_delayed");

    const editions = await listAllEditions();
    expect(editions[0]?.status).toBe("delayed");
  });

  it("keeps previous published edition when today is not ready", async () => {
    const { ingestBatch, publishDue } = await import("@/lib/pipeline");
    const { getLatestPublishedEdition } = await import("@/db/queries");

    const payload = await makePayload("2026-07-10", "run-c-00000001");
    await ingestBatch(payload);
    await publishDue();

    const now = new Date();
    now.setUTCHours(12, 30, 0, 0);
    await publishDue({ now }); // 오늘 데이터 없음 → 지연 기록

    const latest = await getLatestPublishedEdition();
    expect(latest?.editionDate).toBe("2026-07-10"); // 이전 발행본 유지
  });
});
