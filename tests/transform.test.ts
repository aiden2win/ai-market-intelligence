import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { transformOpenclawOutput } from "@/lib/transform";
import { ingestPayloadSchema } from "@/lib/schemas";

/** 실제 OpenClaw 출력 형식의 고정 샘플 (tests/fixtures) 기반 변환 검증 */
const fixture = JSON.parse(readFileSync(resolve(__dirname, "fixtures/openclaw-sample.json"), "utf-8"));

describe("transformOpenclawOutput", () => {
  it("produces a valid ingest payload from real-shaped output", () => {
    const { payload, report } = transformOpenclawOutput(fixture, { runId: "test-run-12345678" });
    expect(() => ingestPayloadSchema.parse(payload)).not.toThrow();
    expect(payload.items.length).toBeGreaterThan(0);
    expect(report.kept).toBe(payload.items.length);
    expect(payload.editionDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("maps Korean business impact and watch points from agent fields", () => {
    const { payload } = transformOpenclawOutput(fixture, { runId: "test-run-12345678" });
    const item = payload.items.find((i) => i.externalId === "techcrunch-ai-1");
    expect(item?.businessImpact).toContain("경쟁사");
    expect(item?.watchPoints).toBeTruthy();
  });

  it("does not invent Korean titles (no machine translation)", () => {
    const { payload } = transformOpenclawOutput(fixture, { runId: "test-run-12345678" });
    for (const item of payload.items) expect(item.titleKo).toBeNull();
  });

  it("canonicalizes URLs and assigns dup groups", () => {
    const { payload } = transformOpenclawOutput(fixture, { runId: "test-run-12345678" });
    for (const item of payload.items) {
      expect(item.canonicalUrl.startsWith("http")).toBe(true);
      expect(item.dupGroupId).toMatch(/^evt-/);
    }
  });

  it("drops stories with too-short summaries and reports them", () => {
    const broken = structuredClone(fixture);
    broken.stories[0].summary = "short";
    const { report } = transformOpenclawOutput(broken, { runId: "test-run-12345678" });
    expect(report.droppedInvalid).toBe(1);
    expect(report.issues[0]?.reason).toBe("summary_too_short");
  });

  it("classifies categories into the standard taxonomy", () => {
    const { payload } = transformOpenclawOutput(fixture, { runId: "test-run-12345678" });
    const categories = new Set(payload.items.map((i) => i.category));
    for (const c of categories) expect(typeof c).toBe("string");
  });
});
