import { useState } from "react";
import { Zap } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { useAllSupportRequests, useReplySupportRequest } from "@/hooks/useSupport";

/** Admin: support inbox. Business plan requests are marked Priority and listed first. */
const AdminSupportSection = () => {
  const { data: rows = [], isLoading } = useAllSupportRequests();
  const reply = useReplySupportRequest();
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const send = async (id: string, close: boolean) => {
    try {
      await reply.mutateAsync({ id, reply: drafts[id] ?? "", close });
      toast({ title: close ? "Closed" : "Reply sent" });
    } catch (e: any) {
      toast({ title: "Could not save", description: e?.message, variant: "destructive" });
    }
  };

  if (isLoading) return <p className="text-sm text-muted-foreground font-body">Loading…</p>;
  const open = rows.filter((r) => r.status === "open").length;

  return (
    <div className="space-y-4 font-body">
      <p className="text-sm text-muted-foreground">
        {open} open request{open === 1 ? "" : "s"}. Business plan members are marked Priority and shown first.
      </p>
      {rows.map((r) => (
        <Card key={r.id} className={r.priority && r.status === "open" ? "border-accent" : ""}>
          <CardContent className="space-y-2 p-4">
            <div className="flex flex-wrap items-center gap-2">
              {r.priority && (
                <Badge className="text-[10px] gap-1 bg-accent text-accent-foreground">
                  <Zap className="h-3 w-3" /> Priority
                </Badge>
              )}
              <p className="font-semibold text-foreground">{r.subject}</p>
              <Badge variant="outline" className="text-[10px]">{r.status}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {r.members?.full_name ?? "Member"} · {new Date(r.created_at).toLocaleString()}
            </p>
            <p className="text-sm text-foreground whitespace-pre-line">{r.message}</p>
            {r.admin_reply && (
              <p className="text-sm text-muted-foreground whitespace-pre-line border-l-2 border-accent pl-3">{r.admin_reply}</p>
            )}
            {r.status !== "closed" && (
              <>
                <Textarea
                  rows={3}
                  value={drafts[r.id] ?? r.admin_reply ?? ""}
                  onChange={(e) => setDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
                  placeholder="Your reply (the member sees it in Help & support)"
                />
                <div className="flex gap-2">
                  <Button size="sm" disabled={reply.isPending} onClick={() => send(r.id, false)} className="bg-accent text-accent-foreground hover:bg-gold-dark">
                    Send reply
                  </Button>
                  <Button size="sm" variant="outline" disabled={reply.isPending} onClick={() => send(r.id, true)}>
                    Close
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

export default AdminSupportSection;
