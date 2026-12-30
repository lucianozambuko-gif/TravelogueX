import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/components/SiteHeader", () => ({ default: () => <div /> }));
vi.mock("@/components/SiteFooter", () => ({ default: () => <div /> }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, isReady: true }) }));

const resetMock = vi.fn(async () => ({ error: null }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { signInWithPassword: vi.fn(), resetPasswordForEmail: (...a: unknown[]) => resetMock(...(a as [])) } },
}));

async function renderAt(path: string) {
  const { default: LoginPage } = await import("../LoginPage");
  return render(
    <MemoryRouter initialEntries={[path]}>
      <LoginPage />
    </MemoryRouter>,
  );
}

beforeEach(() => resetMock.mockClear());

describe("LoginPage for members moved from the old site", () => {
  it("opens on the set-a-new-password form at /login?moved=1", async () => {
    await renderAt("/login?moved=1");
    expect(screen.getByText("Welcome to the new TravelogueX")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send my link" })).toBeInTheDocument();
  });

  it("sends a reset link and shows the same message whether or not the email exists", async () => {
    await renderAt("/login?moved=1");
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "member@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send my link" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(/If that email has a TravelogueX account/));
    expect(resetMock).toHaveBeenCalledWith(
      "member@example.com",
      expect.objectContaining({ redirectTo: expect.stringContaining("/dashboard?focus=password") }),
    );
  });

  it("links to the moved-member form from the normal sign-in page", async () => {
    await renderAt("/login");
    expect(screen.getByRole("link", { name: "Set your new password" })).toHaveAttribute("href", "/moved");
  });
});
