import { describe, expect, it } from "vitest";
import { clampInt, parseDateParam, parseSort } from "@/lib/params";

describe("clampInt", () => {
  it("falls back on NaN and empty", () => {
    expect(clampInt("abc", 1, 200, 60)).toBe(60);
    expect(clampInt("", 1, 200, 60)).toBe(60);
    expect(clampInt(null, 1, 200, 60)).toBe(60);
  });
  it("clamps out-of-range values", () => {
    expect(clampInt("-999", 0, 100000, 0)).toBe(0);
    expect(clampInt("99999999", 1, 200, 60)).toBe(200);
  });
  it("truncates floats and accepts valid ints", () => {
    expect(clampInt("42.9", 1, 200, 60)).toBe(42);
    expect(clampInt("120", 1, 200, 60)).toBe(120);
  });
});

describe("parseSort", () => {
  it("whitelists sort values", () => {
    expect(parseSort("importance")).toBe("importance");
    expect(parseSort("reliability")).toBe("reliability");
    expect(parseSort("evil'); DROP TABLE--")).toBe("latest");
    expect(parseSort(null)).toBe("latest");
  });
});

describe("parseDateParam", () => {
  it("accepts only YYYY-MM-DD", () => {
    expect(parseDateParam("2026-07-13")).toBe("2026-07-13");
    expect(parseDateParam("not-a-date")).toBeUndefined();
    expect(parseDateParam("2026-7-1")).toBeUndefined();
  });
});
