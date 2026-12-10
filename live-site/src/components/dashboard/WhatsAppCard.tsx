import { useEffect, useState } from "react";
import { useMemberContact } from "@/hooks/usePlan";
import { Loader2, MessageCircle, Save } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import WhatsAppNumberInput from "@/components/WhatsAppNumberInput";
import { useMemberById } from "@/hooks/useMembers";
import {
  useUpdateMyWhatsAppNumber,
  useWhatsAppSupportNumber,
} from "@/hooks/useWhatsAppSupport";
import { openWhatsApp } from "@/lib/whatsapp";

interface Props {
  memberId: string;
}

export default function WhatsAppCard({ memberId }: Props) {
  const { toast } = useToast();
  const { data: member } = useMemberById(memberId);
  const { data: supportNumber } = useWhatsAppSupportNumber();
  const save = useUpdateMyWhatsAppNumber();

  const { data: contact } = useMemberContact(memberId);
  const stored = contact?.whatsapp_number ?? "";
  const [value, setValue] = useState<string>(stored);
  useEffect(() => setValue(stored), [stored]);

  const onSave = async () => {
    try {
      await save.mutateAsync({ memberId, number: value });
      toast({ title: "WhatsApp number saved" });
    } catch (e: any) {
      toast({
        title: "Could not save",
        description: e.message ?? String(e),
        variant: "destructive",
      });
    }
  };

  const chatAdmin = () => {
    if (!supportNumber) {
      toast({
        title: "Support number not configured",
        description: "An admin still needs to set the support WhatsApp number.",
        variant: "destructive",
      });
      return;
    }
    openWhatsApp(
      supportNumber,
      `Hi TravelogueX support, this is ${member?.full_name ?? "a consultant"}.`,
    );
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-display flex items-center gap-2">
          <MessageCircle className="h-4 w-4 text-emerald-500" /> WhatsApp
        </CardTitle>
        <p className="text-[11px] text-muted-foreground font-body">
          Save your WhatsApp number so admins can reach you, and chat with TravelogueX support in one click.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label className="text-xs">Your WhatsApp number</Label>
          <div className="mt-1">
            <WhatsAppNumberInput value={value} onChange={setValue} />
          </div>
          <p className="text-[10px] text-muted-foreground mt-1">
            We auto-detect your country from your browser. Change it manually if needed.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={onSave} disabled={save.isPending || value === stored} className="gap-1.5">
            {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save number
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={chatAdmin}
            className="gap-1.5 border-emerald-500/40 text-emerald-600 hover:bg-emerald-500/10"
          >
            <MessageCircle className="h-4 w-4" /> Chat with Admin on WhatsApp
          </Button>
        </div>

        {!supportNumber && (
          <p className="text-[11px] text-amber-600 font-body">
            The admin support number isn't set yet — please check back soon.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
