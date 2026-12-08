import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";

// ---- Mocks ---------------------------------------------------------------

const authMock: { user: { id: string } | null; isReady: boolean } = {
  user: null,
  isReady: true,
};
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => authMock,
}));

import RecoveryRouteGuard from "../RecoveryRouteGuard";

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/reset-password"
          element={
            <RecoveryRouteGuard>
              <div>RESET FORM</div>
            </RecoveryRouteGuard>
          }
        />
        <Route path="/login" element={<div>LOGIN PAGE</div>} />
        <Route path="/dashboard" element={<div>DASHBOARD PAGE</div>} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  sessionStorage.clear();
  authMock.user = null;
  authMock.isReady = true;
});

afterEach(() => {
  sessionStorage.clear();
});

describe("RecoveryRouteGuard", () => {
  it("renders the reset form for an unauthenticated visitor with a PKCE ?code=", () => {
    renderAt("/reset-password?code=abc123");
    expect(screen.getByText("RESET FORM")).toBeInTheDocument();
  });

  it("renders the reset form for an authenticated user with a PKCE ?code= (link auto-exchanged)", () => {
    authMock.user = { id: "user-1" };
    renderAt("/reset-password?code=abc123");
    expect(screen.getByText("RESET FORM")).toBeInTheDocument();
    expect(screen.queryByText("DASHBOARD PAGE")).not.toBeInTheDocument();
  });

  it("renders the reset form for a legacy #type=recovery link even when signed in", () => {
    authMock.user = { id: "user-1" };
    renderAt("/reset-password#type=recovery&access_token=tok");
    expect(screen.getByText("RESET FORM")).toBeInTheDocument();
  });

  it("renders the reset form when password_recovery_in_progress flag is set", () => {
    sessionStorage.setItem("password_recovery_in_progress", "1");
    authMock.user = { id: "user-1" };
    renderAt("/reset-password");
    expect(screen.getByText("RESET FORM")).toBeInTheDocument();
  });

  it("renders the reset form for an error_code hash (so user sees friendly error)", () => {
    renderAt("/reset-password#error_code=otp_expired&error_description=expired");
    expect(screen.getByText("RESET FORM")).toBeInTheDocument();
  });

  it("redirects authenticated users without recovery context to /dashboard", () => {
    authMock.user = { id: "user-1" };
    renderAt("/reset-password");
    expect(screen.getByText("DASHBOARD PAGE")).toBeInTheDocument();
    expect(screen.queryByText("RESET FORM")).not.toBeInTheDocument();
  });

  it("redirects unauthenticated visitors without recovery context to /login", () => {
    renderAt("/reset-password");
    expect(screen.getByText("LOGIN PAGE")).toBeInTheDocument();
  });

  it("shows loading state while auth is resolving", () => {
    authMock.isReady = false;
    authMock.user = { id: "user-1" };
    renderAt("/reset-password");
    expect(screen.getByText("Loading…")).toBeInTheDocument();
    expect(screen.queryByText("DASHBOARD PAGE")).not.toBeInTheDocument();
  });

  it("sets the recovery flag when a recovery context is detected", () => {
    renderAt("/reset-password?code=abc");
    expect(sessionStorage.getItem("password_recovery_in_progress")).toBe("1");
  });
});
