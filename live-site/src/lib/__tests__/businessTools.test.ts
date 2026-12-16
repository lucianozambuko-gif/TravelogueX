import { describe, it, expect } from "vitest";
import { isTripPriority, type PrioritySlot } from "@/lib/priorityData";
import { sortSupportQueue } from "@/lib/supportQueue";
import { slotDraftError, toggleIn } from "@/lib/prioritySlots";

const slots: PrioritySlot[] = [
  { member_id: "biz", countries: ["South Africa", "Kenya"], classifications: ["community"] },
];

describe("priority slots in search", () => {
  it("lifts a trip whose author has a matching live slot", () => {
    expect(isTripPriority(slots, "biz", ["South Africa"], [], undefined, undefined)).toBe(true);
    expect(isTripPriority(slots, "biz", ["Peru"], ["community"], "all", "all")).toBe(true);
  });
  it("respects the search filters", () => {
    expect(isTripPriority(slots, "biz", ["South Africa"], [], "South Africa")).toBe(true);
    expect(isTripPriority(slots, "biz", ["South Africa"], [], "Peru", "eco")).toBe(false);
  });
  it("ignores other members, unrelated trips and missing data", () => {
    expect(isTripPriority(slots, "someone", ["South Africa"], [])).toBe(false);
    expect(isTripPriority(slots, "biz", ["Peru"], ["eco"])).toBe(false);
    expect(isTripPriority(undefined, "biz", ["South Africa"], [])).toBe(false);
  });
});

describe("admin support queue", () => {
  it("puts open requests first, Business first, then oldest", () => {
    const rows = [
      { id: "answered", status: "answered", priority: true, created_at: "2026-12-01" },
      { id: "open-new", status: "open", priority: false, created_at: "2026-12-10" },
      { id: "open-old", status: "open", priority: false, created_at: "2026-12-02" },
      { id: "open-biz", status: "open", priority: true, created_at: "2026-12-12" },
      { id: "closed", status: "closed", priority: false, created_at: "2026-11-01" },
    ];
    expect(sortSupportQueue(rows).map((r) => r.id)).toEqual(["open-biz", "open-old", "open-new", "answered", "closed"]);
  });
});

describe("slot form", () => {
  it("needs at least one country or trip type, and at most 6 of each", () => {
    expect(slotDraftError([], [])).toMatch(/at least one/);
    expect(slotDraftError(["Kenya"], [])).toBeNull();
    expect(slotDraftError(["a", "b", "c", "d", "e", "f", "g"], [])).toMatch(/up to 6/);
  });
  it("toggles values", () => {
    expect(toggleIn(["a"], "b")).toEqual(["a", "b"]);
    expect(toggleIn(["a", "b"], "a")).toEqual(["b"]);
  });
});
