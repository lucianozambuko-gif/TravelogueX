import { describe, expect, it, vi } from "vitest";
import { clearSessionAndSignOut } from "@/companion/lib/partnerships/auth-session";

describe("Sign-out hygiene", () => {
  it("cancels pending requests before clearing private cache and signing out", async () => {
    const order: string[] = [];
    await clearSessionAndSignOut(
      {
        cancelQueries: async () => {
          order.push("cancel");
        },
        clear: () => {
          order.push("clear");
        },
      },
      async () => {
        order.push("signOut");
        return { error: null };
      },
      async () => {
        order.push("navigate");
      },
    );
    expect(order).toEqual(["cancel", "clear", "signOut", "navigate"]);
  });
  it("does not report success or navigate when sign-out fails", async () => {
    const navigate = vi.fn();
    await expect(
      clearSessionAndSignOut(
        { cancelQueries: async () => {}, clear: () => {} },
        async () => ({ error: new Error("Sign-out failed") }),
        navigate,
      ),
    ).rejects.toThrow("Sign-out failed");
    expect(navigate).not.toHaveBeenCalled();
  });
});
