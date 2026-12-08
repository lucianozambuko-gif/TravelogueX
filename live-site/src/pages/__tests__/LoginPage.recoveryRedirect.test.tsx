import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// ---- Mocks ---------------------------------------------------------------

const navigateMock = vi.fn();
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...actual, useNavigate: () => navigateMock };
});

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock("@/components/SiteHeader", () => ({ default: () => <div /> }));
vi.mock("@/components/SiteFooter", () => ({ default: () => <div /> }));

// useAuth returns a "logged-in" user — the only thing that should change
// behavior is whether the recovery flag is set in sessionStorage.
const authMock: { user: { id: string } | null; isReady: boolean } = {
  user: { id: "user-1" },
  isReady: true,
};
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => authMock,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      signInWithPassword: vi.fn(async () => ({ data: {}, error: null })),
      resetPasswordForEmail: vi.fn(async () => ({ error: null })),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({ maybeSingle: async () => ({ data: null }) }),
          maybeSingle: async () => ({ data: null }),
        }),
      }),
    }),
  },
}));

async function renderLogin() {
  const { default: LoginPage } = await import("../LoginPage");
  return render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>
  );
}

beforeEach(() => {
  navigateMock.mockReset();
  sessionStorage.clear();
  authMock.user = { id: "user-1" };
  authMock.isReady = true;
});

afterEach(() => {
  sessionStorage.clear();
});

describe("LoginPage — password recovery flag suppresses auto-redirect", () => {
  it("redirects authenticated users to /dashboard by default", async () => {
    await renderLogin();
    expect(navigateMock).toHaveBeenCalledWith("/dashboard", { replace: true });
  });

  it("does NOT redirect when password_recovery_in_progress is set", async () => {
    sessionStorage.setItem("password_recovery_in_progress", "1");
    await renderLogin();
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it("does not redirect while auth is still resolving", async () => {
    authMock.isReady = false;
    await renderLogin();
    expect(navigateMock).not.toHaveBeenCalled();
  });
});
