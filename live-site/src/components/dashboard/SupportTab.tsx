import { useState } from "react";
import { LifeBuoy, Loader2, Zap } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { useCreateSupportRequest, useMySupportRequests } from "@/hooks/useSupport";
import { useTrialStatus } from "@/hooks/usePlan";

/** Help & support: any member can ask the team; paid Business members are answered first. */
const SupportTab = () => {
  const { data: requests = [], isLoading } = useMySupportRequests();
  const { data: trial } = useTrialStatus();
  const create = useCreateSupportRequest();
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  const submit = async () => {
    if (subject.trim().length < 3 || message.trim().length < 5) {
      toast({ title: "Add a subject and a short message", variant: "destructive" });
      return;
    }
    try {
      await create.mutateAsync({ subject, message });
      setSubject("");
      setMessage("");
      toast({ title: "Sent to our team", description: "You'll see the reply here." });
    } catch (e: any) {
      toast({ title: "Could not send", description: e?.message, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6 font-body">
      <Card>
        <CardContent className="space-y-4 p-6">
          <div className="flex items-start gap-3">
            <LifeBuoy className="h-6 w-6 text-accent shrink-0" />
            <div>
              <p className="font-semibold text-foreground">Ask our team</p>
              <p className="text-sm text-muted-foreground">
                Questions about your account, payments, listings or a member. Business plan members are answered first.
              </p>
              {trial?.paid === false && (
                <p className="text-xs text-muted-foreground mt-1">Priority answers come with the paid Business plan.</p>
              )}
            </div>
          </div>
          <div>
            <Label className="text-xs">Subject</Label>
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={150} placeholder="e.g. My payment hasn't shown up" />
          </div>
          <div>
            <Label className="text-xs">Message</Label>
            <Textarea rows={5} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={4000} placeholder="Tell us what happened and what you need." />
          </div>
          <Button onClick={submit} disabled={create.isPending} className="bg-accent text-accent-foreground hover:bg-gold-dark">
            {create.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />} Send
          </Button>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <p className="text-sm font-semibold text-foreground">Your requests</p>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : requests.length === 0 ? (
          <p className="text-sm text-muted-foreground">You haven't asked anything yet.</p>
        ) : (
          requests.map((r) => (
            <Card key={r.id}>
              <CardContent className="space-y-2 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-foreground">{r.subject}</p>
                  <Badge variant={r.status === "open" ? "secondary" : "default"} className="text-[10px]">
                    {r.status === "open" ? "Waiting for reply" : r.status === "answered" ? "Answered" : "Closed"}
                  </Badge>
                  {r.priority && (
                    <Badge className="text-[10px] gap-1 bg-accent/15 text-accent border-accent/30">
                      <Zap className="h-3 w-3" /> Priority
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground whitespace-pre-line">{r.message}</p>
                {r.admin_reply && (
                  <div className="rounded-md border border-accent/30 bg-accent/5 p-3">
                    <p className="text-xs font-semibold text-foreground mb-1">TravelogueX team</p>
                    <p className="text-sm text-foreground whitespace-pre-line">{r.admin_reply}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
};

export default SupportTab;
