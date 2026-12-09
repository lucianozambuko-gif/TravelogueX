/**
 * End-to-end test: simulated recovery email link click.
 *
 * Mounts BOTH /reset-password and /dashboard in a real router so we can assert
 * the full pass-through journey:
 *
 *   1. User clicks recovery link → lands on /reset-password?code=...
 *   2. Supabase exchanges the PKCE code → fires SIGNED_IN with a session
 *   3. ResetPasswordPage immediately navigates to /dashboard?focus=password
 *   4. DashboardPage detects the recovery flag and renders the lock view
 *      with the PasswordChangeCard
 *
 * The key assertion: at NO point between the email-link click and the
 * dashboard password view is any /reset-password UI ever visible to the user
 * — no "Verifying reset link" text, no card chrome, no error UI, nothing.
 * The verifying state must render an aria-hidden placeholder only.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { RECOVERY_FLAG } from "@/lib/recoveryLockout";

// ---- Mocks ---------------------------------------------------------------

const toastMock = vi.fn();
vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: toastMock }),
  toast: toastMock,
}));

vi.mock("@/components/SiteHeader", () => ({
  default: () => <div data-testid="site-header" />,
}));
vi.mock("@/components/SiteFooter", () => ({
  default: () => <div data-testid="site-footer" />,
}));

// Stateful Supabase mock — shared between auth + dashboard data fetches.
type AuthEvent = "PASSWORD_RECOVERY" | "SIGNED_IN" | "SIGNED_OUT";
type Listener = (event: AuthEvent) => void;
const authState: {
  listeners: Listener[];
  session: { user: { id: string; email?: string } } | null;
} = {
  listeners: [],
  session: null,
};

vi.mock("@/integrations/supabase/client", () => {
  // Dashboard fires several .from(...).select(...) chains. We don't care
  // about the data — just that they resolve without throwing — so we return
  // a thenable chain that yields empty arrays. The `members` table is
  // special: when DashboardPage looks up the current user's member row we
  // want to return one so the full (non-recovery) dashboard renders its
  // header instead of the "No member profile found" empty state.
  const memberRow = {
    id: "member-1",
    user_id: "user-recovery",
    full_name: "Recovery User",
    avatar_url: null,
    countries_visited: [],
    cities_visited: [],
    classifications: [],
    trip_count: 0,
    consultancy_available: false,
  };
  const emptyResult = { data: [], error: null };
  const makeChain = (table: string) => {
    const chain: any = {
      select: () => chain,
      eq: () => chain,
      gte: () => chain,
      order: () => chain,
      limit: () => chain,
      maybeSingle: async () =>
        table === "members"
          ? { data: memberRow, error: null }
          : { data: null, error: null },
      delete: () => chain,
      insert: () => chain,
      then: (resolve: (v: typeof emptyResult) => void) => resolve(emptyResult),
    };
    return chain;
  };
  return {
    supabase: {
      auth: {
        onAuthStateChange: (cb: Listener) => {
          authState.listeners.push(cb);
          return { data: { subscription: { unsubscribe: () => {} } } };
        },
        getSession: async () => ({ data: { session: authState.session } }),
        getUser: async () => ({
          data: { user: authState.session?.user ?? null },
          error: null,
        }),
        updateUser: async () => ({ error: null }),
        resetPasswordForEmail: async () => ({ error: null }),
        signOut: async () => {
          authState.session = null;
          return { error: null };
        },
      },
      from: (table: string) => makeChain(table),
      channel: () => {
        const ch: any = {
          on: () => ch,
          subscribe: () => ch,
          unsubscribe: () => {},
        };
        return ch;
      },
      removeChannel: () => {},
    },
  };
});

// AuthContext used by DashboardPage.
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    user: authState.session?.user ?? null,
    session: authState.session,
    isReady: true,
  }),
}));

// React Query provider — DashboardPage uses useMyTrips/useMyFavoriteTrips etc.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

function emitAuthEvent(event: AuthEvent) {
  authState.listeners.forEach((l) => l(event));
}

// ---- Setup / teardown ----------------------------------------------------

let consoleInfoSpy: ReturnType<typeof vi.spyOn>;
let consoleWarnSpy: ReturnType<typeof vi.spyOn>;
let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  toastMock.mockReset();
  authState.listeners = [];
  authState.session = null;
  sessionStorage.clear();
  localStorage.clear();
  consoleInfoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
  consoleWarnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  sessionStorage.clear();
  localStorage.clear();
  consoleInfoSpy?.mockRestore();
  consoleWarnSpy?.mockRestore();
  consoleErrorSpy?.mockRestore();
});

async function renderApp(initialEntries: string[]) {
  const { default: ResetPasswordPage } = await import("../ResetPasswordPage");
  const { default: DashboardPage } = await import("../DashboardPage");
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={initialEntries}>
        <Routes>
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

// ---- The end-to-end test -------------------------------------------------

describe("Recovery email link → dashboard (end-to-end, no flash)", () => {
  it("clicking a recovery link routes to dashboard password view with NO visible reset-page flash", async () => {
    // Pretend the email-link landed us on /reset-password?code=... and the
    // upstream lockout guard already set the recovery flag (matches what
    // enforceRecoveryLockout does in main.tsx before React mounts).
    sessionStorage.setItem(RECOVERY_FLAG, "1");

    const { container } = await renderApp([
      "/reset-password?code=fake-pkce-code",
    ]);

    // ----- Assertion #1: NO flash of reset-page UI during verification -----
    // The /reset-password page must render only an aria-hidden placeholder
    // until the redirect fires. None of the textual hints from the reset
    // page ("Verifying", "Reset link", "Send a new reset link", the form
    // card heading, etc.) may be present.
    expect(
      screen.queryByText(/verifying reset link/i)
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/reset link expired/i)).not.toBeInTheDocument();
    expect(
      screen.queryByText(/no reset link detected/i)
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /send a new reset link/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: /reset password/i, level: 1 })
    ).not.toBeInTheDocument();

    // The placeholder is the ONLY thing rendered for the reset route.
    const placeholder = container.querySelector('[aria-hidden="true"]');
    expect(placeholder).toBeInTheDocument();

    // ----- Step: Supabase finishes the PKCE exchange ----------------------
    authState.session = {
      user: { id: "user-recovery", email: "user@example.com" },
    };
    act(() => emitAuthEvent("SIGNED_IN"));

    // ----- Assertion #2: Dashboard recovery-lock view renders -------------
    // The dashboard short-circuits to the password-only view because the
    // recovery flag is set + ?focus=password is in the URL.
    expect(
      await screen.findByRole("heading", {
        name: /finish setting your new password/i,
      })
    ).toBeInTheDocument();

    // The PasswordChangeCard should be visible with its required-mode alert.
    await waitFor(() => {
      expect(
        screen.getByText(/password change required to continue/i)
      ).toBeInTheDocument();
    });

    // ----- Assertion #3: Recovery flag is still set (dashboard owns it) ---
    // The flag must persist so the dashboard keeps enforcing the lock until
    // the password is actually updated.
    expect(sessionStorage.getItem(RECOVERY_FLAG)).toBe("1");

    // ----- Assertion #4: No reset-page UI ever became visible ------------
    // After the redirect the reset page is unmounted; double-check none of
    // its text leaked into the dashboard render.
    expect(
      screen.queryByText(/verifying reset link/i)
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /send a new reset link/i })
    ).not.toBeInTheDocument();

    // ----- Assertion #5: Session preserved (auto-login) -------------------
    expect(authState.session).not.toBeNull();
  });

  it("submitting a new password from the recovery dashboard reveals the full (non-recovery) dashboard", async () => {
    // Arrange: same starting state as the flash test — recovery flag set
    // by the upstream guard, recovery PKCE code in the URL.
    sessionStorage.setItem(RECOVERY_FLAG, "1");
    const user = userEvent.setup();

    await renderApp(["/reset-password?code=fake-pkce-code"]);

    // Drive the auto-login: Supabase finishes the PKCE exchange, fires
    // SIGNED_IN, ResetPasswordPage redirects to /dashboard?focus=password,
    // DashboardPage detects the flag and shows the recovery-lock view.
    authState.session = {
      user: { id: "user-recovery", email: "user@example.com" },
    };
    act(() => emitAuthEvent("SIGNED_IN"));

    // Sanity: recovery-lock view is showing (not the full dashboard yet).
    expect(
      await screen.findByRole("heading", {
        name: /finish setting your new password/i,
      })
    ).toBeInTheDocument();
    // Full-dashboard markers must NOT be present yet.
    expect(
      screen.queryByRole("button", { name: /dark mode|light mode/i })
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/recovery user/i)).not.toBeInTheDocument();

    // Act: fill the new-password form inside PasswordChangeCard and submit.
    const newPasswordInput = await screen.findByLabelText(/^new password$/i);
    const confirmInput = await screen.findByLabelText(/confirm new password/i);
    await user.type(newPasswordInput, "Sup3rSecret!Pw");
    await user.type(confirmInput, "Sup3rSecret!Pw");

    const submitBtn = screen.getByRole("button", {
      name: /update password/i,
    });
    await user.click(submitBtn);

    // ----- Assertion #1: Recovery flag cleared on success -----------------
    await waitFor(() => {
      expect(sessionStorage.getItem(RECOVERY_FLAG)).toBeNull();
    });

    // ----- Assertion #2: Recovery-lock view is gone -----------------------
    await waitFor(() => {
      expect(
        screen.queryByRole("heading", {
          name: /finish setting your new password/i,
        })
      ).not.toBeInTheDocument();
    });
    expect(
      screen.queryByText(/password change required to continue/i)
    ).not.toBeInTheDocument();

    // ----- Assertion #3: Full (non-recovery) dashboard rendered ----------
    // The dark-mode toggle and the member name only render in the full
    // dashboard layout — they are absent from the recovery-lock view.
    expect(
      await screen.findByRole("button", { name: /dark mode|light mode/i })
    ).toBeInTheDocument();
    // The full dashboard has the side menu; the recovery-lock view does not.
    expect(
      (await screen.findAllByRole("navigation", { name: /dashboard menu/i })).length
    ).toBeGreaterThan(0);
    expect(
      await screen.findByRole("heading", { name: /welcome/i, level: 1 })
    ).toBeInTheDocument();

    // ----- Assertion #4: Session is still active (auto-login held) -------
    expect(authState.session).not.toBeNull();
  });
});
