import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const from = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "u1" }, loading: false }) }));
vi.mock("@/components/SiteHeader", () => ({ default: () => null }));
vi.mock("@/components/SiteFooter", () => ({ default: () => null }));

import TripEditor from "@/pages/TripEditor";

vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });

describe("Share a trip steps", () => {
  it("Next never turns into the publish button, which would publish the trip before Day by day", () => {
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter><TripEditor /></MemoryRouter>
      </QueryClientProvider>,
    );
    fireEvent.change(screen.getByPlaceholderText(/Sustainable Communities/), { target: { value: "Durban" } });
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole("button", { name: "Next" }));

    const next = screen.getByRole("button", { name: "Next" });
    fireEvent.click(next);

    const publish = screen.getByRole("button", { name: /Publish trip/ });
    expect(publish).not.toBe(next);
    expect((next as HTMLButtonElement).type).toBe("button");
  });
});
