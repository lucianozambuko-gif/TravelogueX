import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ invoke: vi.fn(), insert: vi.fn(), number: null as string | null }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: h.invoke },
    rpc: async () => ({ data: { tier: "paid", quotes_used: 0, quote_limit: null, link_limit: 20 }, error: null }),
    from: () => ({ insert: (row: Record<string, unknown>) => ({ select: () => ({ single: () => h.insert(row) }) }) }),
  },
}));
vi.mock("@/hooks/useAgentLinks", () => ({ useMyAgentLinks: () => ({ data: [] }) }));
vi.mock("@/hooks/usePlan", () => ({ useMemberContact: () => ({ data: { whatsapp_number: h.number } }) }));

import SendQuoteDialog from "@/components/quotes/SendQuoteDialog";

const send = async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <SendQuoteDialog agentMemberId="a" travellerMemberId="t" travellerName="Thandi Mokoena" trip={{ id: "x", title: "Cape Town" }} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: /send a quote/i }));
  fireEvent.change(screen.getByLabelText(/total price/i), { target: { value: "25000" } });
  fireEvent.click(screen.getByRole("button", { name: "Send quote" }));
};

describe("sending a quote", () => {
  beforeEach(() => {
    h.number = null;
    h.invoke.mockReset().mockResolvedValue({ data: { emailed: true }, error: null });
    h.insert.mockReset().mockImplementation(async (row) => ({ data: { ...row, id: "q1", link_ids: [] }, error: null }));
  });

  it("emails it and offers WhatsApp with the member's number", async () => {
    h.number = "+27821234567";
    await send();
    expect(await screen.findByText("Emailed to Thandi.")).toBeInTheDocument();
    expect(h.invoke).toHaveBeenCalledWith("send-quote-email", { body: { quote_id: "q1" } });
    expect(screen.getByRole("link", { name: /send on whatsapp/i })).toHaveAttribute("href", expect.stringContaining("wa.me/27821234567?text="));
  });

  it("keeps the quote sent when the email fails", async () => {
    h.invoke.mockRejectedValue(new Error("offline"));
    await send();
    expect(await screen.findByText(/email didn't go out/i)).toBeInTheDocument();
    expect(screen.getByText("Quote sent")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /send on whatsapp/i })).toHaveAttribute("href", expect.stringContaining("wa.me/?text="));
  });

  it("doesn't email a quote that wasn't saved", async () => {
    h.insert.mockResolvedValue({ data: null, error: { message: "nope" } });
    await send();
    await waitFor(() => expect(h.insert).toHaveBeenCalled());
    expect(h.invoke).not.toHaveBeenCalled();
    expect(screen.queryByText("Quote sent")).toBeNull();
  });
});
