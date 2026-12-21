import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Lock, MessageCircle, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/hooks/use-toast";
import WhatsAppNumberInput from "@/components/WhatsAppNumberInput";
import { useMemberContact } from "@/hooks/usePlan";
import { useUpdateMyWhatsAppNumber } from "@/hooks/useWhatsAppSupport";
import { useMyAgentStats, useSetAgentWhatsApp } from "@/hooks/useAgentContact";

const errorText = (e: unknown) => (e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e));

/**
 * WhatsApp enquiries for Travel Agents. Paid agents can show a WhatsApp button on their
 * profile and quotes; Starter agents see what the plan adds.
 */
const AgentWhatsAppCard = ({ memberId, paid }: { memberId: string; paid: boolean }) => {
  const { data: stats } = useMyAgentStats(paid);
  const { data: contact } = useMemberContact(memberId, paid);
  const saveNumber = useUpdateMyWhatsAppNumber();
  const setOn = useSetAgentWhatsApp();
  const stored = contact?.whatsapp_number ?? "";
  const [value, setValue] = useState(stored);
  useEffect(() => setValue(stored), [stored]);

  if (!paid) {
    return (
      <div className="rounded-lg border border-border bg-card p-4 text-xs text-muted-foreground space-y-1.5">
        <p className="text-sm text-foreground font-medium flex items-center gap-2">
          <Lock className="h-4 w-4 text-muted-foreground" /> WhatsApp enquiries
        </p>
        <p>
          With the Travel Agent plan, travellers can tap a WhatsApp button on your profile and on your quotes to chat
          with you straight away.{" "}
          <Link to="/subscription?plan=agent" className="text-accent hover:underline">See the plan</Link>
        </p>
      </div>
    );
  }

  const on = stats?.whatsapp_on ?? false;

  const onSave = async () => {
    try {
      await saveNumber.mutateAsync({ memberId, number: value });
      toast({ title: "WhatsApp number saved" });
    } catch (e) {
      toast({ title: "Couldn't save the number", description: errorText(e), variant: "destructive" });
    }
  };

  const onToggle = async (next: boolean) => {
    if (next && !stored) {
      toast({ title: "Save your WhatsApp number first", variant: "destructive" });
      return;
    }
    try {
      await setOn.mutateAsync(next);
      toast({ title: next ? "WhatsApp enquiries are on" : "WhatsApp enquiries are off" });
    } catch (e) {
      toast({ title: "Not changed", description: errorText(e), variant: "destructive" });
    }
  };

  return (
    <div className="rounded-lg border border-border bg-card p-4 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-foreground font-medium flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-emerald-500" /> WhatsApp enquiries
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Show a WhatsApp button on your profile and quotes. Only signed-in members can open it, and your number
            isn't shown on the page.
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs shrink-0">
          <Switch checked={on} onCheckedChange={onToggle} disabled={setOn.isPending} />
          {on ? "On" : "Off"}
        </label>
      </div>
      <div>
        <Label className="text-xs">Your WhatsApp number</Label>
        <div className="mt-1">
          <WhatsAppNumberInput value={value} onChange={setValue} />
        </div>
      </div>
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <Button
          size="sm"
          onClick={onSave}
          disabled={saveNumber.isPending || value === stored}
          className="gap-1.5 w-full sm:w-auto"
        >
          {saveNumber.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save number
        </Button>
        {on && stats && (
          <p className="text-[11px] text-muted-foreground">
            {stats.whatsapp_taps_30d} {stats.whatsapp_taps_30d === 1 ? "tap" : "taps"} in the last 30 days
          </p>
        )}
      </div>
    </div>
  );
};

export default AgentWhatsAppCard;
