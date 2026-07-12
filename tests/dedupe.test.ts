import { describe, expect, it } from "vitest";
import { dedupeAndGroup, type DedupeCandidate } from "@/lib/dedupe";

const base: Omit<DedupeCandidate, "externalId" | "title" | "sourceUrl"> = {
  summary: "OpenAI announced a new enterprise product with partners.",
  sourceName: "TechCrunch AI",
  sourceType: "media",
  companies: ["OpenAI"],
  publishedAt: "2026-07-12T09:00:00Z",
};

describe("dedupeAndGroup", () => {
  it("collapses exact canonical URL duplicates", () => {
    const items: DedupeCandidate[] = [
      { ...base, externalId: "a", title: "OpenAI launches product", sourceUrl: "https://ex.com/a?utm_source=x" },
      { ...base, externalId: "b", title: "OpenAI launches product", sourceUrl: "https://ex.com/a" },
    ];
    const result = dedupeAndGroup(items);
    expect(result).toHaveLength(1);
  });

  it("groups same event from different outlets and picks official as representative", () => {
    const items: DedupeCandidate[] = [
      {
        ...base,
        externalId: "media",
        title: "Apple sues OpenAI for allegedly stealing hardware secrets",
        sourceUrl: "https://verge.com/apple-openai",
        companies: ["Apple", "OpenAI"],
      },
      {
        ...base,
        externalId: "official",
        title: "Apple Is Suing OpenAI Because Hardware Is Still the Moat",
        sourceUrl: "https://apple.com/newsroom/lawsuit",
        sourceName: "Apple Newsroom",
        sourceType: "official",
        companies: ["Apple", "OpenAI"],
      },
    ];
    const result = dedupeAndGroup(items);
    expect(result).toHaveLength(2);
    const groupIds = new Set(result.map((r) => r.dupGroupId));
    expect(groupIds.size).toBe(1);
    const rep = result.find((r) => r.isRepresentative);
    expect(rep?.item.externalId).toBe("official");
    const nonRep = result.find((r) => !r.isRepresentative);
    expect(nonRep?.relatedUrls).toHaveLength(1);
  });

  it("keeps unrelated stories separate", () => {
    const items: DedupeCandidate[] = [
      { ...base, externalId: "a", title: "OpenAI launches new model", sourceUrl: "https://ex.com/1" },
      {
        ...base,
        externalId: "b",
        title: "Samsung reports record chip earnings",
        sourceUrl: "https://ex.com/2",
        companies: ["Samsung"],
      },
    ];
    const result = dedupeAndGroup(items);
    const groupIds = new Set(result.map((r) => r.dupGroupId));
    expect(groupIds.size).toBe(2);
  });
});
