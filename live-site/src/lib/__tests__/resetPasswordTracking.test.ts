import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  generateSupportId,
  trackResetPasswordEvent,
  type ResetPasswordEvent,
} from "../resetPasswordTracking";

describe("generateSupportId", () => {
  it("returns IDs in the RP-XXXXXX format", () => {
    for (let i = 0; i < 20; i++) {
      const id = generateSupportId();
      expect(id).toMatch(/^RP-[0-9A-Z]{6}$/);
    }
  });

  it("produces unique IDs across calls (best-effort)", () => {
    const ids = new Set<string>();
    for (let i = 0; i < 100; i++) ids.add(generateSupportId());
    // Allow a tiny collision tolerance just in case, but practically it's ~0
    expect(ids.size).toBeGreaterThanOrEqual(99);
  });
});

describe("trackResetPasswordEvent", () => {
  let infoSpy: ReturnType<typeof vi.spyOn>;
  let received: ResetPasswordEvent[] = [];
  const listener = (e: Event) => {
    received.push((e as CustomEvent<ResetPasswordEvent>).detail);
  };

  beforeEach(() => {
    received = [];
    infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    window.addEventListener("reset-password:event", listener);
    return () => {
      window.removeEventListener("reset-password:event", listener);
      infoSpy.mockRestore();
    };
  });

  it("logs a structured line with the [reset-password] namespace", () => {
    trackResetPasswordEvent("verify_started", { context: { foo: "bar" } });
    expect(infoSpy).toHaveBeenCalledWith(
      "[reset-password]",
      expect.stringContaining('"outcome":"verify_started"')
    );
  });

  it("returns the event payload with timestamp and supportId", () => {
    const ev = trackResetPasswordEvent("verify_invalid_expired", {
      supportId: "RP-ABC123",
      context: { errorCode: "otp_expired" },
    });
    expect(ev.outcome).toBe("verify_invalid_expired");
    expect(ev.supportId).toBe("RP-ABC123");
    expect(ev.context).toEqual({ errorCode: "otp_expired" });
    expect(ev.at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it("dispatches a custom DOM event for external listeners", () => {
    trackResetPasswordEvent("resend_success", { supportId: "RP-ZZZZZZ" });
    expect(received).toHaveLength(1);
    expect(received[0]).toMatchObject({
      outcome: "resend_success",
      supportId: "RP-ZZZZZZ",
    });
  });

  it("never throws even when console.info throws", () => {
    infoSpy.mockImplementation(() => {
      throw new Error("boom");
    });
    expect(() => trackResetPasswordEvent("verify_ready")).not.toThrow();
  });
});
