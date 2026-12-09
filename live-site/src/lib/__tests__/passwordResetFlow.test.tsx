/**
 * Verifies the post-password-reset redirect URL contract:
 *
 *  1. `supabase.auth.resetPasswordForEmail` is called with
 *     `https://traveloguex.com/dashboard?focus=password` so the
 *     recovery email link drops the user onto the dashboard with the
 *     password card focused.
 *  2. After a successful `updateUser({ password })` in recovery mode,
 *     PasswordChangeCard navigates the browser to
 *     `https://traveloguex.com/dashboard`.
 */
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PasswordChangeCard from "@/components/dashboard/PasswordChangeCard";
import { RECOVERY_FLAG } from "@/lib/recoveryLockout";
import {
  PASSWORD_RESET_REDIRECT_URL,
  POST_PASSWORD_RESET_REDIRECT_URL,
} from "@/lib/authConfig";
import { supabase } from "@/integrations/supabase/client";

const updateUserMock = vi.fn();
const signOutMock = vi.fn();
const resetPasswordForEmailMock = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      updateUser: (...args: unknown[]) => updateUserMock(...args),
      signOut: (...args: unknown[]) => signOutMock(...args),
      resetPasswordForEmail: (...args: unknown[]) =>
        resetPasswordForEmailMock(...args),
    },
  },
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { id: "u1", email: "user@example.com" } }),
}));

vi.mock("@/hooks/use-toast", () => ({ toast: vi.fn() }));

const renderCard = () =>
  render(
    <MemoryRouter>
      <PasswordChangeCard autoFocus />
    </MemoryRouter>
  );

describe("password reset URL flow", () => {
  beforeEach(() => {
    sessionStorage.clear();
    updateUserMock.mockReset();
    signOutMock.mockReset();
    resetPasswordForEmailMock.mockReset();
  });

  it("uses the site dashboard URL when sending recovery emails", async () => {
    resetPasswordForEmailMock.mockResolvedValueOnce({ error: null });

    await supabase.auth.resetPasswordForEmail("user@example.com", {
      redirectTo: PASSWORD_RESET_REDIRECT_URL,
    });

    expect(resetPasswordForEmailMock).toHaveBeenCalledWith(
      "user@example.com",
      { redirectTo: "https://traveloguex.com/dashboard?focus=password" }
    );
  });

  it("redirects the browser to traveloguex.com/dashboard after a successful recovery-mode update", async () => {
    sessionStorage.setItem(RECOVERY_FLAG, "1");
    updateUserMock.mockResolvedValueOnce({ error: null });

    // Stub window.location.replace so we can assert without navigating jsdom.
    const replaceMock = vi.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, replace: replaceMock },
    });

    renderCard();

    fireEvent.change(screen.getByLabelText(/^new password$/i), {
      target: { value: "Sup3rSecret!" },
    });
    fireEvent.change(screen.getByLabelText(/confirm new password/i), {
      target: { value: "Sup3rSecret!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /update password/i }));

    await waitFor(() => expect(updateUserMock).toHaveBeenCalledTimes(1));
    // The card shows a 3-second success toast before redirecting.
    await waitFor(
      () => expect(replaceMock).toHaveBeenCalledWith(POST_PASSWORD_RESET_REDIRECT_URL),
      { timeout: 4500 },
    );
    expect(replaceMock).toHaveBeenCalledWith("https://traveloguex.com");

    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
  });

  it("does NOT redirect to traveloguex.com when updating outside recovery mode", async () => {
    // No RECOVERY_FLAG set → not a recovery flow, just a normal password
    // change from the dashboard.
    updateUserMock.mockResolvedValueOnce({ error: null });

    const replaceMock = vi.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, replace: replaceMock },
    });

    renderCard();

    fireEvent.change(screen.getByLabelText(/^new password$/i), {
      target: { value: "Sup3rSecret!" },
    });
    fireEvent.change(screen.getByLabelText(/confirm new password/i), {
      target: { value: "Sup3rSecret!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /update password/i }));

    await waitFor(() => expect(updateUserMock).toHaveBeenCalledTimes(1));
    expect(replaceMock).not.toHaveBeenCalled();

    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
  });
});
