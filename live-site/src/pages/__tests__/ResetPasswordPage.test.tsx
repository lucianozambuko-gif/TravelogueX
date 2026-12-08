import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// ---- Mocks ---------------------------------------------------------------

const navigateMock = vi.fn();
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...actual, useNavigate: () => navigateMock };
});

const toastMock = vi.fn();
vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: toastMock }),
}));

// Mock site chrome to keep DOM small
vi.mock("@/components/SiteHeader", () => ({ default: () => <div /> }));
vi.mock("@/components/SiteFooter", () => ({ default: () => <div /> }));

// Stateful Supabase mock
type AuthEvent = "PASSWORD_RECOVERY" | "SIGNED_IN" | "SIGNED_OUT";
type Listener = (event: AuthEvent) => void;
const authState: {
  listeners: Listener[];
  session: { user: { id: string } } | null;
  updateUserImpl: (args: { password: string }) => Promise<{ error: { message: string } | null }>;
  resetPasswordImpl: (
    email: string,
    opts: { redirectTo: string }
  ) => Promise<{ error: { message: string } | null }>;
} = {
  listeners: [],
  session: null,
  updateUserImpl: async () => ({ error: null }),
  resetPasswordImpl: async () => ({ error: null }),
};

const resetPasswordSpy = vi.fn(
  async (email: string, opts: { redirectTo: string }) =>
    authState.resetPasswordImpl(email, opts)
);

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      onAuthStateChange: (cb: Listener) => {
        authState.listeners.push(cb);
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
      getSession: async () => ({ data: { session: authState.session } }),
      updateUser: (args: { password: string }) => authState.updateUserImpl(args),
      resetPasswordForEmail: (email: string, opts: { redirectTo: string }) =>
        resetPasswordSpy(email, opts),
      signOut: async () => {
        authState.session = null;
        return { error: null };
      },
    },
  },
}));

// Helper to import the page fresh per test (so module-level state never leaks)
async function renderPage() {
  const { default: ResetPasswordPage } = await import("../ResetPasswordPage");
  return render(
    <MemoryRouter>
      <ResetPasswordPage />
    </MemoryRouter>
  );
}

function emitAuthEvent(event: AuthEvent) {
  authState.listeners.forEach((l) => l(event));
}

// ---- Setup / teardown ----------------------------------------------------

/** jsdom locks window.location.search/href, so we stub it per test. */
function setUrl({ search = "", hash = "" }: { search?: string; hash?: string }) {
  window.history.replaceState({}, "", `/reset-password${search}${hash}`);
}

let consoleInfoSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  navigateMock.mockReset();
  toastMock.mockReset();
  resetPasswordSpy.mockClear();
  authState.listeners = [];
  authState.session = null;
  authState.updateUserImpl = async () => ({ error: null });
  authState.resetPasswordImpl = async () => ({ error: null });
  sessionStorage.clear();
  setUrl({});
  // Silence the structured tracking logs in test output
  consoleInfoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  sessionStorage.clear();
  consoleInfoSpy?.mockRestore();
});

// ---- Tests ---------------------------------------------------------------
//
// NOTE: As of the pass-through redirect change, /reset-password no longer
// renders the password form. Once the recovery session is confirmed (via
// PASSWORD_RECOVERY event, SIGNED_IN with recovery indicator, or an existing
// session with a recovery URL marker), the page redirects to
// /dashboard?focus=password where PasswordChangeCard handles the actual
// password update. The page only renders UI for:
//   - "verifying"  — initial spinner while we confirm the recovery session
//   - "invalid"    — expired / consumed / missing link error states
// All form-submission tests now live in PasswordChangeCard tests.

describe("ResetPasswordPage — verifying & redirect", () => {
  it("renders no visible UI initially while waiting for the recovery event (invisible pass-through)", async () => {
    const { container } = await renderPage();
    // The page should render an empty placeholder (aria-hidden) so users
    // never see an intermediate "verifying" screen before the redirect.
    expect(screen.queryByText(/verifying reset link/i)).not.toBeInTheDocument();
    expect(container.querySelector('[aria-hidden="true"]')).toBeInTheDocument();
  });

  it("redirects to /dashboard?focus=password when PASSWORD_RECOVERY fires", async () => {
    await renderPage();
    act(() => emitAuthEvent("PASSWORD_RECOVERY"));
    await waitFor(() => {
      expect(navigateMock).toHaveBeenCalledWith(
        "/dashboard?focus=password",
        expect.objectContaining({ replace: true })
      );
    });
  });

  it("redirects when SIGNED_IN fires with a recovery URL indicator (PKCE)", async () => {
    setUrl({ search: "?code=fake-pkce-code" });
    await renderPage();
    authState.session = { user: { id: "user-pkce" } };
    act(() => emitAuthEvent("SIGNED_IN"));
    await waitFor(() => {
      expect(navigateMock).toHaveBeenCalledWith(
        "/dashboard?focus=password",
        expect.objectContaining({ replace: true })
      );
    });
    // Recovery flag stays set so dashboard knows to lock down navigation
    expect(sessionStorage.getItem("password_recovery_in_progress")).toBe("1");
  });

  it("redirects on legacy hash recovery link (#access_token + type=recovery)", async () => {
    setUrl({ hash: "#access_token=abc.def.ghi&type=recovery&refresh_token=xyz" });
    await renderPage();
    act(() => emitAuthEvent("PASSWORD_RECOVERY"));
    await waitFor(() => {
      expect(navigateMock).toHaveBeenCalledWith(
        "/dashboard?focus=password",
        expect.objectContaining({ replace: true })
      );
    });
  });

  it("redirects when an existing session is detected via fallback path (PKCE)", async () => {
    vi.useFakeTimers();
    setUrl({ search: "?code=fake-pkce-code" });
    authState.session = { user: { id: "user-1" } };
    await renderPage();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4100);
    });
    vi.useRealTimers();
    await waitFor(() => {
      expect(navigateMock).toHaveBeenCalledWith(
        "/dashboard?focus=password",
        expect.objectContaining({ replace: true })
      );
    });
  });
});

describe("ResetPasswordPage — invalid link error states", () => {
  it("shows expired-link UI when URL hash carries error_code=otp_expired", async () => {
    setUrl({ hash: "#error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired" });
    await renderPage();
    expect(await screen.findByText(/reset link expired/i)).toBeInTheDocument();
    expect(screen.getByText(/this reset link has expired/i)).toBeInTheDocument();
    // Inline resend form is available with email input + submit button
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /send a new reset link/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /back to sign in/i })).toHaveAttribute("href", "/login");
    // Should NOT have redirected — error states stay on page
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it("shows already-used UI when access_denied is present", async () => {
    setUrl({ hash: "#error=access_denied&error_description=Invalid+link" });
    await renderPage();
    expect(await screen.findByText(/reset link (already used|couldn't be used|no longer valid)/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /send a new reset link/i })).toBeInTheDocument();
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it("falls back to invalid state when no recovery event arrives within 4s and no session exists", async () => {
    vi.useFakeTimers();
    await renderPage();
    // No visible UI during the verifying window — invisible pass-through
    expect(screen.queryByText(/verifying reset link/i)).not.toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4100);
    });
    vi.useRealTimers();
    expect(await screen.findByText(/no reset link detected/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /send a new reset link/i })).toBeInTheDocument();
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it("No recovery indicator + active session: shows invalid (not the form)", async () => {
    vi.useFakeTimers();
    // User is logged in but landed here without a recovery link
    authState.session = { user: { id: "user-1" } };
    setUrl({}); // no ?code=, no #type=recovery
    await renderPage();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4100);
    });
    vi.useRealTimers();
    expect(await screen.findByText(/no reset link detected/i)).toBeInTheDocument();
    expect(screen.getByText(/we couldn't find a password reset link/i)).toBeInTheDocument();
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it("Sets the recovery flag immediately on mount (before any event)", async () => {
    await renderPage();
    expect(sessionStorage.getItem("password_recovery_in_progress")).toBe("1");
  });
});

// ---- Inline resend form (on error states) --------------------------------

describe("ResetPasswordPage — error state messaging & inline resend", () => {
  it("shows distinct copy for an EXPIRED link (otp_expired)", async () => {
    setUrl({ hash: "#error_code=otp_expired" });
    await renderPage();
    expect(await screen.findByRole("heading", { name: /reset link expired/i })).toBeInTheDocument();
  });

  it("shows distinct copy for a CONSUMED link (access_denied / already used)", async () => {
    setUrl({ hash: "#error=access_denied&error_description=already+used" });
    await renderPage();
    expect(await screen.findByRole("heading", { name: /reset link (already used|no longer valid)/i })).toBeInTheDocument();
  });

  it("shows distinct copy for a MISSING recovery indicator (clean URL, no session)", async () => {
    vi.useFakeTimers();
    setUrl({});
    await renderPage();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4100);
    });
    vi.useRealTimers();
    expect(await screen.findByRole("heading", { name: /no reset link detected/i })).toBeInTheDocument();
  });

  it("submits the inline resend form and shows a confirmation message", async () => {
    setUrl({ hash: "#error_code=otp_expired" });
    await renderPage();
    await screen.findByRole("heading", { name: /reset link expired/i });

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "user@example.com" },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /send a new reset link/i }));
    });

    expect(resetPasswordSpy).toHaveBeenCalledWith(
      "user@example.com",
      expect.objectContaining({ redirectTo: expect.stringContaining("/dashboard?focus=password") })
    );
    expect(await screen.findByText(/a new reset link has been sent to/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/email address/i)).not.toBeInTheDocument();
  });

  it("validates the email input on the inline resend form", async () => {
    setUrl({ hash: "#error_code=otp_expired" });
    await renderPage();
    await screen.findByRole("heading", { name: /reset link expired/i });

    // Empty email — bypasses native HTML5 validation (required not set) but
    // fails our regex check inside handleResend.
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: "" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /send a new reset link/i }));
    });

    expect(resetPasswordSpy).not.toHaveBeenCalled();
    // Inline error message renders next to the field (not a toast).
    expect(await screen.findByText(/please enter a valid email/i)).toBeInTheDocument();
  });

  it("surfaces a destructive toast when resend fails", async () => {
    authState.resetPasswordImpl = async () => ({
      error: { message: "Rate limit exceeded" },
    });
    setUrl({ hash: "#error_code=otp_expired" });
    await renderPage();
    await screen.findByRole("heading", { name: /reset link expired/i });

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "user@example.com" },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /send a new reset link/i }));
    });

    await waitFor(() => {
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: expect.stringMatching(/could not send/i),
          description: expect.stringMatching(/(rate limit|too many)/i),
          variant: "destructive",
        })
      );
    });
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
  });
});

// ---- Support ID + tracking events ----------------------------------------

describe("ResetPasswordPage — support ID & tracking", () => {
  function trackedEvents(): Array<{ outcome: string; supportId?: string; context?: Record<string, unknown> }> {
    return consoleInfoSpy.mock.calls
      .filter((args) => args[0] === "[reset-password]")
      .map((args) => JSON.parse(args[1] as string));
  }

  it("renders a copy-able support ID on the error screen", async () => {
    setUrl({ hash: "#error_code=otp_expired&error_description=expired" });
    await renderPage();
    await screen.findByRole("heading", { name: /reset link expired/i });

    const supportRow = screen.getByTestId("support-id-row");
    expect(supportRow).toBeInTheDocument();
    // Support IDs follow pattern RP-XXXXXX (uppercase alphanumeric, optional extra segments)
    expect(supportRow.textContent).toMatch(/RP-[A-Z0-9]{4,}/);
    expect(screen.getByRole("button", { name: /copy support id/i })).toBeInTheDocument();
  });

  it("emits verify_started + verify_invalid_expired tracking events with the same support id", async () => {
    setUrl({ hash: "#error_code=otp_expired" });
    await renderPage();
    await screen.findByRole("heading", { name: /reset link expired/i });

    const events = trackedEvents();
    const started = events.find((e) => e.outcome === "verify_started");
    const expired = events.find((e) => e.outcome === "verify_invalid_expired");
    expect(started).toBeTruthy();
    expect(expired).toBeTruthy();
    expect(expired?.supportId).toMatch(/^RP-/);
    expect(expired?.context?.errorCode).toBe("otp_expired");
  });
});
