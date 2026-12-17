import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { formatDay } from "@/lib/formatDay";
import { formatRand, quoteErrorMessage, statusInfo, type AgentQuote } from "@/lib/agentQuotes";

type Row = AgentQuote & { agent_name: string; traveller_name: string };
type Filter = "open" | "accepted" | "closed" | "deposits";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "open", label: "Open quotes" },
  { id: "accepted", label: "Accepted" },
  { id: "closed", label: "Closed" },
  { id: "deposits", label: "Old deposits" },
];
const OLD_DEPOSIT = ["deposit_paid", "refunded"];

// agent_quotes rows are reached untyped (newer than the generated types).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

const QuoteRow = ({ q }: { q: Row }) => {
  const qc = useQueryClient();
  const [note, setNote] = useState(q.admin_note ?? "");
  const status = statusInfo(q, "agent");
  const act = useMutation({
    mutationFn: async (next: "refunded" | "cancelled") => {
      const { data, error } = await db
        .from("agent_quotes")
        .update({ status: next, admin_note: note.trim() || null })
        .eq("id", q.id)
        .select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Not changed.");
    },
    onSuccess: (_d, next) => {
      toast({ title: next === "refunded" ? "Marked refunded, wallet adjusted" : "Quote cancelled" });
      qc.invalidateQueries({ queryKey: ["admin-agent-quotes"] });
    },
    onError: (e) => toast({ title: "Not changed", description: quoteErrorMessage(e), variant: "destructive" }),
  });

  const confirmThen = (next: "refunded" | "cancelled", text: string) => {
    if (window.confirm(text)) act.mutate(next);
  };

  return (
    <Card>
      <CardContent className="pt-5 space-y-2 text-sm">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-semibold">{q.title}</p>
            <p className="text-xs text-muted-foreground">
              {q.agent_name} to {q.traveller_name} · sent {formatDay(q.created_at)}
              {q.paid_at && ` · paid ${formatDay(q.paid_at)}`}
            </p>
          </div>
          <Badge variant="outline" className="text-[10px] shrink-0">{status.label}</Badge>
        </div>
        <p className="text-xs">
          Quoted total {formatRand(q.total_price)}
          {q.payment_id && (
            <span className="text-muted-foreground">
              {" "}· old deposit {formatRand(q.amount_paid ?? q.deposit_amount)}, fee {formatRand(q.platform_fee)} ({Number(q.fee_pct)}%),
              to agent {formatRand(q.payout_amount)} · PayFast ref {q.payment_id}
            </span>
          )}
        </p>
        {q.admin_note && <p className="text-xs text-orange-600 whitespace-pre-line">{q.admin_note}</p>}
        {["sent", "accepted", "deposit_paid"].includes(q.status) && (
          <div className="space-y-2 pt-1">
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} className="text-xs min-h-[50px]" placeholder="Note for the record (optional)" />
            <div className="flex flex-wrap gap-2">
              {q.status === "deposit_paid" && (
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={act.isPending}
                  onClick={() => confirmThen("refunded",
                    `Mark this deposit refunded? Refund ${formatRand(q.amount_paid ?? q.deposit_amount)} in PayFast first. ` +
                    `${formatRand(q.payout_amount)} is taken back out of the agent's wallet.`)}
                >
                  Mark refunded
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                disabled={act.isPending}
                onClick={() => confirmThen("cancelled",
                  q.status === "deposit_paid"
                    ? "Cancel this quote without a refund? The agent keeps the deposit in their wallet."
                    : "Cancel this quote? Both members are told it was cancelled.")}
              >
                Cancel quote
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const AdminAgentQuotesSection = () => {
  const [filter, setFilter] = useState<Filter>("open");
  const { data, isLoading } = useQuery({
    queryKey: ["admin-agent-quotes"],
    queryFn: async (): Promise<Row[]> => {
      const { data: rows, error } = await db.from("agent_quotes").select("*").order("created_at", { ascending: false }).limit(500);
      if (error) throw error;
      const ids = [...new Set((rows ?? []).flatMap((r: AgentQuote) => [r.agent_member_id, r.traveler_member_id]))];
      const { data: members } = ids.length
        ? await supabase.from("members").select("id, full_name").in("id", ids as string[])
        : { data: [] as { id: string; full_name: string }[] };
      const names = new Map((members ?? []).map((m) => [m.id, m.full_name]));
      return (rows ?? []).map((r: AgentQuote) => ({
        ...r,
        agent_name: names.get(r.agent_member_id) ?? "Agent",
        traveller_name: names.get(r.traveler_member_id) ?? "Traveller",
      }));
    },
  });

  const rows = (data ?? []).filter((q) =>
    filter === "open" ? q.status === "sent"
    : filter === "accepted" ? q.status === "accepted"
    : filter === "deposits" ? OLD_DEPOSIT.includes(q.status) || !!q.payment_id
    : !["sent", "accepted", ...OLD_DEPOSIT].includes(q.status),
  );

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">Agent Quotes</h2>
        <p className="text-sm text-muted-foreground">
          Quotes travel agents send to travellers. Since 17 Dec 2026 nothing is paid on TravelogueX: the traveller
          accepts or declines, and books and pays the agent directly. Deposits paid before then are under Old deposits.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Button key={f.id} size="sm" variant={filter === f.id ? "default" : "outline"} onClick={() => setFilter(f.id)}>
            {f.label}
          </Button>
        ))}
      </div>
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing here yet.</p>
      ) : (
        rows.map((q) => <QuoteRow key={q.id} q={q} />)
      )}
    </div>
  );
};

export default AdminAgentQuotesSection;
