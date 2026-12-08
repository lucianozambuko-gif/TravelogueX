/**
 * End-to-end-ish test: user clicks reset-password email link → /reset-password
 * → auto-redirects to /dashboard?focus=password (PasswordChangeCard handles
 * the actual update on the dashboard).
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { PASSWORD_RESET_REDIRECT_URL } from "@/lib/authConfig";
import {
  enforceRecoveryLockout,
  RECOVERY_FLAG,
} from "@/lib/recoveryLockout";

const navigateMock = vi.fn();
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>(
    "react-router-dom"
  );
  return { ...actual, useNavigate: () => navigateMock };
});

const toastMock = vi.fn();
vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: toastMock }),
}));

vi.mock("@/components/SiteHeader", () => ({ default: () => <div /> }));
vi.mock("@/components/SiteFooter", () => ({ default: () => <div /> }));

type AuthEvent = "PASSWORD_RECOVERY" | "SIGNED_IN" | "SIGNED_OUT";
type Listener = (event: AuthEvent) => void;

const authState: {
  listeners: Listener[];
  session: { user: { id: string } } | null;
  lastResetEmail: { email: string; redirectTo: string } | null;
} = {
  listeners: [],
  session: null,
  lastResetEmail: null,
};

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      onAuthStateChange: (cb: Listener) => {
        authState.listeners.push(cb);
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
      getSession: async () => ({ data: { session: authState.session } }),
      updateUser: async () => ({ error: null }),
      resetPasswordForEmail: async (
        email: string,
        opts: { redirectTo: string }
      ) => {
        authState.lastResetEmail = { email, redirectTo: opts.redirectTo };
        return { error: null };
      },
      signOut: async () => {
        authState.session = null;
        return { error: null };
      },
    },
  },
}));

function emitAuthEvent(event: AuthEvent) {
  authState.listeners.forEach((l) => l(event));
}

function simulateEmailLinkClick(redirectTo: string, code = "fake-pkce-code") {
  const target = new URL(redirectTo);
  window.history.replaceState(
    {},
    "",
    `${target.pathname}?code=${encodeURIComponent(code)}`
  );
}

async function renderPage() {
  const { default: ResetPasswordPage } = await import("../ResetPasswordPage");
  return render(
    <MemoryRouter>
      <ResetPasswordPage />
    </MemoryRouter>
  );
}

let consoleInfoSpy: ReturnType<typeof vi.spyOn>;
let consoleWarnSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  navigateMock.mockReset();
  toastMock.mockReset();
  authState.listeners = [];
  authState.session = null;
  authState.lastResetEmail = null;
  sessionStorage.clear();
  localStorage.clear();
  window.history.replaceState({}, "", "/");
  consoleInfoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
  consoleWarnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  sessionStorage.clear();
  localStorage.clear();
  consoleInfoSpy?.mockRestore();
  consoleWarnSpy?.mockRestore();
});

describe("Reset email link → /reset-password integration", () => {
  it("legacy /reset-password links still auto-redirect to /dashboard?focus=password without triggering cold-start lockout", async () => {
    const { supabase } = await import("@/integrations/supabase/client");
    await supabase.auth.resetPasswordForEmail("user@example.com", {
      redirectTo: PASSWORD_RESET_REDIRECT_URL,
    });
    expect(authState.lastResetEmail!.redirectTo).toBe(PASSWORD_RESET_REDIRECT_URL);

    // Simulate legacy reset emails that still land on /reset-password (older
    // outstanding emails won't auto-update). New emails go straight to dashboard.
    simulateEmailLinkClick("https://traveloguex.com/reset-password");
    expect(window.location.pathname).toBe("/reset-password");

    const lockoutResult = enforceRecoveryLockout();
    expect(lockoutResult.outcome).toBe("kept-active");
    expect(lockoutResult.flagStillSet).toBe(true);
    expect(sessionStorage.getItem(RECOVERY_FLAG)).toBe("1");

    const { container } = await renderPage();
    // Invisible pass-through: no visible UI is rendered while verifying.
    // The reset page returns a blank placeholder div with aria-hidden.
    expect(screen.queryByText(/verifying reset link/i)).not.toBeInTheDocument();
    expect(container.querySelector('[aria-hidden="true"]')).toBeInTheDocument();

    authState.session = { user: { id: "user-pkce" } };
    act(() => emitAuthEvent("SIGNED_IN"));

    // Pass-through: page redirects directly to dashboard
    await waitFor(() => {
      expect(navigateMock).toHaveBeenCalledWith(
        "/dashboard?focus=password",
        expect.objectContaining({ replace: true })
      );
    });
    // Recovery flag stays set so dashboard enforces password change
    expect(sessionStorage.getItem(RECOVERY_FLAG)).toBe("1");
    // Session preserved (auto-login)
    expect(authState.session).not.toBeNull();
  });

  it("running the lockout guard after navigation away is a no-op once flag is cleared", async () => {
    const { supabase } = await import("@/integrations/supabase/client");
    await supabase.auth.resetPasswordForEmail("user@example.com", {
      redirectTo: PASSWORD_RESET_REDIRECT_URL,
    });
    simulateEmailLinkClick("https://traveloguex.com/reset-password");
    enforceRecoveryLockout();

    await renderPage();
    authState.session = { user: { id: "user-pkce" } };
    act(() => emitAuthEvent("SIGNED_IN"));
    await waitFor(() => {
      expect(navigateMock).toHaveBeenCalled();
    });

    // Simulate dashboard clearing the flag after successful password update
    sessionStorage.removeItem(RECOVERY_FLAG);
    window.history.replaceState({}, "", "/dashboard");
    const second = enforceRecoveryLockout();
    expect(second.outcome).toBe("no-flag");
    expect(second.flagStillSet).toBe(false);
  });
});
