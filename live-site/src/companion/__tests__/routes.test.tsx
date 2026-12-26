import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { companionRoutes } from "@/companion/routes";
import { buildHref } from "@/companion/router";

vi.mock("@/integrations/supabase/client", () => {
  const empty = { data: [], error: null };
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "eq", "in", "order", "limit", "gte", "neq", "is"]) chain[m] = () => chain;
  chain.maybeSingle = async () => ({ data: null, error: null });
  chain.single = async () => ({ data: null, error: null });
  chain.then = (resolve: (v: unknown) => unknown) => Promise.resolve(empty).then(resolve);
  return {
    supabase: {
      from: () => chain,
      rpc: async () => empty,
      auth: {
        getUser: async () => ({ data: { user: null } }),
        getSession: async () => ({ data: { session: null } }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      },
    },
  };
});

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            {companionRoutes}
            <Route path="/food-partners" element={<p>Food partners page</p>} />
            <Route path="/login" element={<p>Main sign-in page</p>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe("companion pages in the main app", () => {
  it("maps the companion's sign-in pages to the main app", () => {
    expect(buildHref("/auth")).toBe("/login");
    expect(buildHref("/partnerships/auth", { mode: "register", type: "cbt" })).toBe(
      "/partnerships/join?mode=register&type=cbt",
    );
    expect(buildHref("/partnerships/membership", undefined, "commercial-enquiry")).toBe(
      "/partnerships/membership#commercial-enquiry",
    );
  });

  it("sends the old companion addresses to their new pages", async () => {
    renderAt("/visibility");
    expect(await screen.findByText("Food partners page", {}, { timeout: 5000 })).toBeTruthy();
  });

  it("opens the partnerships home page", async () => {
    renderAt("/partnerships");
    expect((await screen.findAllByText(/partnership/i, {}, { timeout: 5000 })).length).toBeGreaterThan(0);
  });

  it("asks signed-out visitors to sign in before joining partnerships", async () => {
    renderAt("/partnerships/join");
    expect(await screen.findByText(/uses your TravelogueX account/i, {}, { timeout: 5000 })).toBeTruthy();
  });

  it("sends signed-out visitors from the partnerships dashboard to sign in", async () => {
    renderAt("/partnerships/dashboard");
    expect(await screen.findByText("Main sign-in page", {}, { timeout: 5000 })).toBeTruthy();
  });
});
