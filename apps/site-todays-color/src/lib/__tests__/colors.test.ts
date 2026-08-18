import { describe, expect, it } from "vitest";
import { getColorForDate, getNextColor } from "../colors";

describe("daily colors", () => {
  it("returns deterministic colors for a date", () => {
    const date = new Date("2026-08-19T00:00:00.000Z");
    expect(getColorForDate(date)).toEqual(getColorForDate(date));
  });

  it("moves to a different color when requested", () => {
    expect(getNextColor("calm-mint").id).not.toBe("calm-mint");
  });
});
