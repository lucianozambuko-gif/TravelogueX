import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const invoke = vi.fn();
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, isReady: true }) }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: (...a: unknown[]) => invoke(...a) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }),
  },
}));

import HelpAssistant from "../HelpAssistant";

const renderIt = (path = "/search") =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <HelpAssistant />
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => invoke.mockReset());

describe("HelpAssistant", () => {
  it("opens, asks a starter question and shows the answer with its link", async () => {
    invoke.mockResolvedValue({
      data: { answer: "Pick the portal that fits how you travel.", links: [{ path: "/portals", label: "Portals" }] },
      error: null,
    });
    renderIt();
    fireEvent.click(screen.getByLabelText("Open TravelogueX help"));
    fireEvent.click(screen.getByText("Which portal should I choose?"));
    expect(await screen.findByText("Pick the portal that fits how you travel.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Portals" }).getAttribute("href")).toBe("/portals");
    expect(invoke).toHaveBeenCalledWith("ai-help-assistant", {
      body: { question: "Which portal should I choose?", history: [], page: "/search" },
    });
  });

  it("shows the function's own message when it refuses", async () => {
    const context = new Response(JSON.stringify({ error: "You've asked 8 questions today.", code: "DAILY_LIMIT" }), { status: 429 });
    invoke.mockResolvedValue({ data: null, error: Object.assign(new Error("Edge Function returned a non-2xx status code"), { name: "FunctionsHttpError", context }) });
    renderIt();
    fireEvent.click(screen.getByLabelText("Open TravelogueX help"));
    fireEvent.change(screen.getByLabelText("Your question"), { target: { value: "How do I join?" } });
    fireEvent.click(screen.getByLabelText("Send question"));
    await waitFor(() => expect(screen.getByText("You've asked 8 questions today.")).toBeTruthy());
  });

  it("closes with Escape", () => {
    renderIt();
    fireEvent.click(screen.getByLabelText("Open TravelogueX help"));
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
