import { describe, expect, it } from "vitest";
import {
  consentFromForm,
  deleteAccountSchema,
  privacyRequestOverdue,
  privacyRequestSchema,
} from "@/companion/lib/partnerships/privacy";

function form(values: Record<string, string>) {
  const data = new FormData();
  Object.entries(values).forEach(([key, value]) => data.set(key, value));
  return data;
}

describe("POPIA consent and privacy requests", () => {
  it("requires confirming age 18+ before joining", () => {
    expect(() => consentFromForm(form({ consent_privacy: "on" }))).toThrow();
  });
  it("requires accepting the privacy notice before joining", () => {
    expect(() => consentFromForm(form({ consent_adult: "on" }))).toThrow();
  });
  it("keeps newsletter consent off unless the member ticks it", () => {
    expect(consentFromForm(form({ consent_adult: "on", consent_privacy: "on" })).marketing).toBe(
      false,
    );
    expect(
      consentFromForm(form({ consent_adult: "on", consent_privacy: "on", consent_marketing: "on" }))
        .marketing,
    ).toBe(true);
  });
  it("accepts access, correction, deletion and objection requests", () => {
    for (const kind of ["access", "correction", "deletion", "objection"]) {
      expect(
        privacyRequestSchema.safeParse({ kind, details: "Please handle my information." }).success,
      ).toBe(true);
    }
  });
  it("marks open requests overdue after 30 days", () => {
    const now = new Date("2026-12-31T00:00:00Z");
    expect(privacyRequestOverdue("2026-11-30T00:00:00Z", "new", now)).toBe(true);
    expect(privacyRequestOverdue("2026-12-02T00:00:00Z", "new", now)).toBe(false);
    expect(privacyRequestOverdue("2026-11-01T00:00:00Z", "completed", now)).toBe(false);
  });
  it("only deletes an account after typing DELETE", () => {
    expect(deleteAccountSchema.safeParse({ confirm: "delete" }).success).toBe(false);
    expect(deleteAccountSchema.safeParse({ confirm: "DELETE" }).success).toBe(true);
  });
});
