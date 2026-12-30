import { describe, expect, it } from "vitest";
import {
  daysBetween,
  duplicateEmails,
  groupFromRow,
  memberFromRow,
  parseCsv,
  splitList,
  tripFromRow,
} from "../oldMembersImport";

describe("parseCsv", () => {
  it("reads quoted fields with commas, quotes and line breaks", () => {
    const rows = parseCsv('\uFEFFa,b,c\r\n1,"two, 2","say ""hi""\nagain"\n\n');
    expect(rows).toEqual([{ a: "1", b: "two, 2", c: 'say "hi"\nagain' }]);
  });

  it("returns nothing for an empty file", () => {
    expect(parseCsv("")).toEqual([]);
  });
});

describe("members.csv", () => {
  const good = { email: " Thandi@Example.com ", full_name: "Thandi Example", account_type: "Traveller", countries_visited: "South Africa; Lesotho" };

  it("normalises the email, account type and lists", () => {
    const { value, problems } = memberFromRow(good, 2);
    expect(problems).toEqual([]);
    expect(value?.email).toBe("thandi@example.com");
    expect(value?.member.profile_category).toBe("traveler");
    expect(value?.member.countries_visited).toEqual(["South Africa", "Lesotho"]);
  });

  it("keeps consultancy off but remembers it was on", () => {
    const { value } = memberFromRow({ ...good, consultancy: "yes", consultancy_rate: "$50" }, 2);
    expect(value?.member.consultancy_available).toBe(false);
    expect(value?.member.consultancy_rate).toBe(50);
    expect(value?.hadConsultancy).toBe(true);
  });

  it("reports bad emails, unknown account types and bad dates with the line", () => {
    const { value, problems } = memberFromRow({ email: "nope", full_name: "", account_type: "pilot", joined_on: "30/11/2026" }, 7);
    expect(value).toBeUndefined();
    expect(problems.map((p) => p.line)).toEqual([7, 7, 7, 7]);
  });

  it("finds the same email twice", () => {
    const a = memberFromRow(good, 2).value!;
    const b = memberFromRow({ ...good, email: "thandi@example.com" }, 3).value!;
    expect(duplicateEmails([a, b])).toEqual(["thandi@example.com"]);
  });
});

describe("trips.csv and groups.csv", () => {
  const emails = new Set(["a@example.com", "b@example.com"]);

  it("links trips to a member and works out the days", () => {
    const { value } = tripFromRow({ author_email: "A@example.com", title: "Sa Dec", start_date: "2026-03-01", end_date: "2026-03-02" }, 2, emails);
    expect(value?.authorEmail).toBe("a@example.com");
    expect(value?.trip.total_days).toBe(2);
    expect(value?.trip.status).toBe("published");
    expect(value?.trip.is_organised).toBe(false);
  });

  it("refuses a trip whose author is not in members.csv", () => {
    expect(tripFromRow({ author_email: "x@example.com", title: "Trip" }, 4, emails).problems[0].line).toBe(4);
  });

  it("keeps the owner out of the plain member list", () => {
    const { value } = groupFromRow({ name: "Travels in South Africa", owner_email: "a@example.com", member_emails: "a@example.com; b@example.com" }, 2, emails);
    expect(value?.memberEmails).toEqual(["b@example.com"]);
  });

  it("counts days and splits lists safely", () => {
    expect(daysBetween("2026-01-02", "2026-01-01")).toBe(0);
    expect(daysBetween(null, "2026-01-01")).toBe(0);
    expect(splitList(" a | b ;; c ")).toEqual(["a", "b", "c"]);
  });
});
