import { describe, expect, it } from "vitest";
import { addDays, nightsBetween } from "@/lib/stayDates";

describe("stay dates", () => {
  it("adds days across month and year ends", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
  });

  it("counts nights between check-in and check-out", () => {
    expect(nightsBetween("2027-01-05", "2027-01-08")).toBe(3);
    expect(nightsBetween("2027-01-08", "2027-01-05")).toBe(-3);
    expect(nightsBetween("", "2027-01-05")).toBe(0);
  });
});
