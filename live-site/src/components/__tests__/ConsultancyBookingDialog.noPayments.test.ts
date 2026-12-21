import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * TravelogueX takes no payments between members (18 Dec 2026). Asking a member
 * for advice sends a request to their Messages; the two agree the session and
 * payment directly. This guards against the old PayFast booking coming back.
 */
const codeOnly = (file: string) =>
  readFileSync(resolve(__dirname, file), "utf-8")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");

describe("asking a member for advice takes no payment", () => {
  const dialog = codeOnly("../ConsultancyBookingDialog.tsx");

  it("sends a request instead of booking a paid session", () => {
    expect(dialog).toMatch(/useSendConsultancyRequest/);
    expect(dialog).not.toMatch(/consultancy_sessions/);
    expect(dialog).not.toMatch(/payfast/i);
    expect(dialog).not.toMatch(/getPlatformFee|getPayout/);
  });

  it("tells the member that TravelogueX takes no payment or fee", () => {
    expect(dialog).toMatch(/TravelogueX takes no payment and no fee/);
  });

  it("uses the send_consultancy_request database function", () => {
    expect(codeOnly("../../hooks/useConsultancyRequest.ts")).toMatch(/send_consultancy_request/);
  });
});
