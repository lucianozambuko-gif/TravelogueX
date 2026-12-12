import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { formatDay } from "@/lib/formatDay";
import { formatRand, quoteErrorMessage, statusInfo, type AgentQuote } from "@/lib/agentQuotes";

type Row = AgentQuote & { agent_name: string; traveller_name: string };
type Filter = "paid" | "open" | "closed";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "paid", label: "Deposits paid" },
  { id: "open", label: "Open quotes" },
  { id: "closed", label: "Closed" },
];

// agent_quotes and withdrawal_settings rows are reached untyped (newer than the generated types).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

const FeeSetting = () => {
  const qc = useQueryClient();
  const { data: current, isLoading } = useQuery({
    queryKey: ["admin-agent-deposit-fee"],
    queryFn: async () => {
      const { data } = await db.from("withdrawal_settings").select("setting_value").eq("setting_key", "agent_deposit_fee_pct").maybeSingle();
      return data ? Number(data.setting_value) : null;
    },
  });
  const [value, setValue] = useState("");
  useEffect(() => {
    if (current !== undefined) setValue(current === null ? "" : String(current));
  }, [current]);

  const save = useMutation({
    mutationFn: async () => {
      const pct = Number(value);
      if (value.trim() === "" || !Number.isFinite(pct) || pct < 0 || pct > 50) throw new Error("Enter a percentage from 0 to 50.");
      const { data: updated, error } = await db
        .from("withdrawal_settings")
        .update({ setting_value: pct })
        .eq("setting_key", "agent_deposit_fee_pct")
        .select("setting_key");
      if (error) throw error;
      if (!updated || updated.length === 0) {
        const { error: insErr } = await db.from("withdrawal_settings").insert({ setting_key: "agent_deposit_fee_pct", setting_value: pct });
        if (insErr) throw insErr;
      }
    },
    onSuccess: () => {
      toast({ title: "Deposit fee saved", description: "It applies to quotes sent from now on." });
      qc.invalidateQueries({ queryKey: ["admin-agent-deposit-fee"] });
      qc.invalidateQueries({ queryKey: ["agent-deposit-fee-pct"] });
    },
    onError: (e: Error) => toast({ title: "Not saved", description: e.message, variant: "destructive" }),
  });

  return (
    <Card>
      <CardContent className="pt-6 space-y-2">
        <Label htmlFor="deposit-fee" className="text-sm">TravelogueX fee on agent deposits (%)</Label>
        <div className="flex gap-2 max-w-xs">
          <Input
            id="deposit-fee"
            type="number"
            min={0}
            max={50}
            step="0.1"
            value={value}
            placeholder={isLoading ? "" : "Not set (0%)"}
            onChange={(e) => setValue(e.target.value)}
          />
          <Button size="sm" onClick={() => save.mutate()} disabled={save.isPending} className="gap-1.5">
            {save.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />} Save
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Taken from each deposit before it reaches the agent's wallet. A quote keeps the fee it was sent with.
        </p>
      </CardContent>
    </Card>
  );
};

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
          Total {formatRand(q.total_price)} · deposit {formatRand(q.deposit_amount)} · fee {formatRand(q.platform_fee)} ({Number(q.fee_pct)}%) · to agent {formatRand(q.payout_amount)}
          {q.payment_id && <span className="text-muted-foreground"> · PayFast ref {q.payment_id}</span>}
        </p>
        {q.admin_note && <p className="text-xs text-orange-600 whitespace-pre-line">{q.admin_note}</p>}
        {(q.status === "deposit_paid" || q.status === "sent") && (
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
                    : "Cancel this open quote? The traveller can no longer pay it.")}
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
  const [filter, setFilter] = useState<Filter>("paid");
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
    filter === "paid" ? q.status === "deposit_paid"
    : filter === "open" ? q.status === "sent"
    : !["sent", "deposit_paid"].includes(q.status),
  );
  const paidTotal = (data ?? []).filter((q) => q.status === "deposit_paid").reduce((s, q) => s + Number(q.platform_fee), 0);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">Agent Quotes & Deposits</h2>
        <p className="text-sm text-muted-foreground">
          Quotes travel agents send to travellers, and the deposits paid on them through PayFast. Fees kept so far: {formatRand(paidTotal)}.
        </p>
      </div>
      <FeeSetting />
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
