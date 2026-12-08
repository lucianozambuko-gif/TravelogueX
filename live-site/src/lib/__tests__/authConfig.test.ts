import { describe, it, expect } from "vitest";
import {
  PASSWORD_RESET_REDIRECT_URL,
  POST_PASSWORD_RESET_REDIRECT_URL,
} from "@/lib/authConfig";

describe("authConfig URLs", () => {
  it("sends reset emails to the Lovable dashboard with focus=password", () => {
    expect(PASSWORD_RESET_REDIRECT_URL).toBe(
      "https://traveloguex.lovable.app/dashboard?focus=password",
    );
  });

  it("redirects to the custom domain root after a successful reset", () => {
    expect(POST_PASSWORD_RESET_REDIRECT_URL).toBe(
      "https://traveloguex.com",
    );
  });
});
