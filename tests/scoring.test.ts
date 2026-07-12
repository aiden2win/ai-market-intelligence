import { describe, expect, it } from "vitest";
import { computeImportance, deriveConfidenceLevel } from "@/lib/scoring";

describe("computeImportance", () => {
  const nowIso = new Date().toISOString();

  it("scores official M&A with major company higher than SNS chatter", () => {
    const high = computeImportance({
      agentScore: 80,
      sourceType: "official",
      sourceName: "OpenAI News",
      signals: ["M&A"],
      companies: ["OpenAI"],
      publishedAt: nowIso,
      collectedAt: nowIso,
      crossSourceCount: 3,
    });
    const low = computeImportance({
      agentScore: 30,
      sourceType: "sns",
      sourceName: "DEV Community AI",
      signals: [],
      companies: [],
      publishedAt: new Date(Date.now() - 10 * 24 * 36e5).toISOString(),
      collectedAt: nowIso,
      crossSourceCount: 1,
    });
    expect(high).toBeGreaterThan(low + 30);
    expect(high).toBeLessThanOrEqual(100);
    expect(low).toBeGreaterThanOrEqual(0);
  });

  it("gives cross-checked stories a bonus", () => {
    const single = computeImportance({
      sourceType: "media",
      sourceName: "TechCrunch AI",
      signals: ["Product Launch"],
      companies: ["OpenAI"],
      publishedAt: nowIso,
      collectedAt: nowIso,
      crossSourceCount: 1,
    });
    const cross = computeImportance({
      sourceType: "media",
      sourceName: "TechCrunch AI",
      signals: ["Product Launch"],
      companies: ["OpenAI"],
      publishedAt: nowIso,
      collectedAt: nowIso,
      crossSourceCount: 3,
    });
    expect(cross).toBeGreaterThan(single);
  });
});

describe("deriveConfidenceLevel", () => {
  it("marks official sources as confirmed", () => {
    expect(deriveConfidenceLevel("official", 1)).toBe("confirmed");
  });
  it("marks multi-source media as cross_checked", () => {
    expect(deriveConfidenceLevel("media", 2)).toBe("cross_checked");
  });
  it("marks single media as reported and sns as observation", () => {
    expect(deriveConfidenceLevel("media", 1)).toBe("reported");
    expect(deriveConfidenceLevel("sns", 1)).toBe("observation");
  });
});
