/**
 * Lifecycle tests for the RECOVERY_FLAG sessionStorage key.
 *
 * These assertions guarantee the contract between `/reset-password` and
 * `/dashboard?focus=password`:
 *
 *   1. ResetPasswordPage's pass-through redirect MUST leave the flag set.
 *   2. The dashboard (and PasswordChangeCard) MUST be able to read the flag
 *      when it mounts — proving the flag survives the navigation.
 *   3. The flag MUST be cleared ONLY after `supabase.auth.updateUser` resolves
 *      successfully. A failed update must NOT clear it.
 *   4. If the user navigates away mid-recovery, the flag is dropped (via
 *      unmount cleanup) so a stranded recovery session can't be reused.
 */
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PasswordChangeCard from "@/components/dashboard/PasswordChangeCard";
import { RECOVERY_FLAG } from "@/lib/recoveryLockout";

// ---- Mocks ----------------------------------------------------------------

const updateUserMock = vi.fn();
const signOutMock = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      updateUser: (...args: unknown[]) => updateUserMock(...args),
      signOut: (...args: unknown[]) => signOutMock(...args),
    },
  },
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { id: "u1", email: "user@example.com" } }),
}));

vi.mock("@/hooks/use-toast", () => ({
  toast: vi.fn(),
}));

// `clearRecoveryLockout` only allowlists "/reset-password"; PasswordChangeCard
// passes that exact path so no further mocking is needed here.

const renderCard = (autoFocus = true) =>
  render(
    <MemoryRouter>
      <PasswordChangeCard autoFocus={autoFocus} />
    </MemoryRouter>
  );

// ---- Tests ----------------------------------------------------------------

describe("RECOVERY_FLAG lifecycle (pass-through → dashboard)", () => {
  beforeEach(() => {
    sessionStorage.clear();
    updateUserMock.mockReset();
    signOutMock.mockReset();
  });

  it("simulates the post-redirect mount: flag is still present and triggers mustChange", () => {
    // Simulate ResetPasswordPage's pass-through: it redirects to
    // /dashboard?focus=password WITHOUT clearing the flag.
    sessionStorage.setItem(RECOVERY_FLAG, "1");

    const { unmount } = renderCard(true);

    // The card should render the recovery banner (mustChange === true), which
    // proves it READ the flag during mount.
    expect(
      screen.getByText(/password change required to continue/i)
    ).toBeInTheDocument();
    // Flag is still set — the dashboard's recovery-lock interval check would
    // also see "1" here.
    expect(sessionStorage.getItem(RECOVERY_FLAG)).toBe("1");

    unmount();
  });

  it("clears the flag ONLY after a successful updateUser call", async () => {
    sessionStorage.setItem(RECOVERY_FLAG, "1");
    updateUserMock.mockResolvedValueOnce({ error: null });

    renderCard(true);

    // Pre-submit: still set.
    expect(sessionStorage.getItem(RECOVERY_FLAG)).toBe("1");

    fireEvent.change(screen.getByLabelText(/^new password$/i), {
      target: { value: "Sup3rSecret!" },
    });
    fireEvent.change(screen.getByLabelText(/confirm new password/i), {
      target: { value: "Sup3rSecret!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /update password/i }));

    await waitFor(() => expect(updateUserMock).toHaveBeenCalledTimes(1));
    // Post-success: cleared via clearRecoveryLockout("/reset-password").
    await waitFor(() =>
      expect(sessionStorage.getItem(RECOVERY_FLAG)).toBeNull()
    );
    // No sign-out should have been triggered — the user stays signed in.
    expect(signOutMock).not.toHaveBeenCalled();
  });

  it("does NOT clear the flag when updateUser fails", async () => {
    sessionStorage.setItem(RECOVERY_FLAG, "1");
    updateUserMock.mockResolvedValueOnce({
      error: { message: "Password too weak" },
    });

    renderCard(true);

    fireEvent.change(screen.getByLabelText(/^new password$/i), {
      target: { value: "Sup3rSecret!" },
    });
    fireEvent.change(screen.getByLabelText(/confirm new password/i), {
      target: { value: "Sup3rSecret!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /update password/i }));

    await waitFor(() => expect(updateUserMock).toHaveBeenCalledTimes(1));
    // Flag MUST still be set so the recovery-lock stays armed and the user
    // is forced to retry.
    expect(sessionStorage.getItem(RECOVERY_FLAG)).toBe("1");
  });

  it("drops the flag and signs out if the user navigates away mid-recovery", async () => {
    sessionStorage.setItem(RECOVERY_FLAG, "1");
    signOutMock.mockResolvedValue({ error: null });

    const { unmount } = renderCard(true);
    // Sanity: mustChange engaged.
    expect(
      screen.getByText(/password change required to continue/i)
    ).toBeInTheDocument();

    // Navigate away without completing the update → unmount cleanup runs.
    unmount();

    expect(sessionStorage.getItem(RECOVERY_FLAG)).toBeNull();
    expect(signOutMock).toHaveBeenCalledTimes(1);
  });

  it("does NOT engage mustChange if the flag was never set (no recovery context)", () => {
    // No flag in sessionStorage → user is just visiting the password card
    // normally via the dashboard, not via the reset-link redirect.
    renderCard(true);

    expect(
      screen.queryByText(/password change required to continue/i)
    ).not.toBeInTheDocument();
    // Flag remains absent.
    expect(sessionStorage.getItem(RECOVERY_FLAG)).toBeNull();
  });

  // -- Concurrency / double-click guards ------------------------------------

  it("ignores a double-click while the first updateUser request is in flight", async () => {
    sessionStorage.setItem(RECOVERY_FLAG, "1");

    // Hold the first call open so we can fire a second click while it's
    // still pending. Resolve it manually after both clicks.
    let resolveFirst: (value: { error: null }) => void = () => {};
    const firstPromise = new Promise<{ error: null }>((resolve) => {
      resolveFirst = resolve;
    });
    updateUserMock.mockReturnValueOnce(firstPromise);

    renderCard(true);

    fireEvent.change(screen.getByLabelText(/^new password$/i), {
      target: { value: "Sup3rSecret!" },
    });
    fireEvent.change(screen.getByLabelText(/confirm new password/i), {
      target: { value: "Sup3rSecret!" },
    });

    const button = screen.getByRole("button", { name: /update password/i });

    // First click → kicks off the pending update.
    fireEvent.click(button);

    // While in flight, the button MUST be disabled (saving=true) which
    // prevents a real user from triggering a second submission.
    await waitFor(() => expect(button).toBeDisabled());

    // Attempt a second click anyway — disabled buttons don't fire submit.
    fireEvent.click(button);

    // Only ONE call was made to updateUser. Flag still set, lock still armed.
    expect(updateUserMock).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(RECOVERY_FLAG)).toBe("1");

    // Now resolve the in-flight call → flag cleared exactly once.
    resolveFirst({ error: null });
    await waitFor(() =>
      expect(sessionStorage.getItem(RECOVERY_FLAG)).toBeNull()
    );
    expect(updateUserMock).toHaveBeenCalledTimes(1);
  });

  it("clears RECOVERY_FLAG exactly once across rapid sequential successful submissions", async () => {
    sessionStorage.setItem(RECOVERY_FLAG, "1");
    // Spy on sessionStorage.removeItem so we can prove it's called for
    // RECOVERY_FLAG exactly once even if the user re-submits the form.
    const removeSpy = vi.spyOn(Storage.prototype, "removeItem");

    // Both calls succeed — simulates the user updating, then immediately
    // changing the password again from the same mounted card.
    updateUserMock
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: null });

    renderCard(true);

    const fillAndSubmit = async (pw: string) => {
      fireEvent.change(screen.getByLabelText(/^new password$/i), {
        target: { value: pw },
      });
      fireEvent.change(screen.getByLabelText(/confirm new password/i), {
        target: { value: pw },
      });
      fireEvent.click(
        screen.getByRole("button", { name: /update password/i })
      );
    };

    await fillAndSubmit("FirstPass1!");
    await waitFor(() => expect(updateUserMock).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(sessionStorage.getItem(RECOVERY_FLAG)).toBeNull()
    );

    // Second update — flag is already gone, mustChange released, so
    // clearRecoveryLockout should NOT remove RECOVERY_FLAG again.
    await fillAndSubmit("SecondPass2!");
    await waitFor(() => expect(updateUserMock).toHaveBeenCalledTimes(2));

    const recoveryRemovals = removeSpy.mock.calls.filter(
      ([key]) => key === RECOVERY_FLAG
    );
    expect(recoveryRemovals).toHaveLength(1);
    expect(sessionStorage.getItem(RECOVERY_FLAG)).toBeNull();

    removeSpy.mockRestore();
  });

  it("does not re-clear the flag if the second submission errors after a successful first one", async () => {
    sessionStorage.setItem(RECOVERY_FLAG, "1");
    const removeSpy = vi.spyOn(Storage.prototype, "removeItem");

    updateUserMock
      .mockResolvedValueOnce({ error: null }) // first succeeds → clears flag
      .mockResolvedValueOnce({ error: { message: "Network error" } }); // second fails

    renderCard(true);

    fireEvent.change(screen.getByLabelText(/^new password$/i), {
      target: { value: "GoodPass1!" },
    });
    fireEvent.change(screen.getByLabelText(/confirm new password/i), {
      target: { value: "GoodPass1!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /update password/i }));
    await waitFor(() => expect(updateUserMock).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(sessionStorage.getItem(RECOVERY_FLAG)).toBeNull()
    );

    fireEvent.change(screen.getByLabelText(/^new password$/i), {
      target: { value: "AnotherPass2!" },
    });
    fireEvent.change(screen.getByLabelText(/confirm new password/i), {
      target: { value: "AnotherPass2!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /update password/i }));
    await waitFor(() => expect(updateUserMock).toHaveBeenCalledTimes(2));

    // Flag was cleared exactly once (by the first successful update).
    const recoveryRemovals = removeSpy.mock.calls.filter(
      ([key]) => key === RECOVERY_FLAG
    );
    expect(recoveryRemovals).toHaveLength(1);
    expect(sessionStorage.getItem(RECOVERY_FLAG)).toBeNull();

    removeSpy.mockRestore();
  });
});
