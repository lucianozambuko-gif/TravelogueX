import { useEffect, useState } from "react";
import { Loader2, MessageCircle, Save } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import WhatsAppNumberInput from "@/components/WhatsAppNumberInput";
import {
  useUpdateWhatsAppSupportNumber,
  useWhatsAppSupportNumber,
} from "@/hooks/useWhatsAppSupport";
import { openWhatsApp } from "@/lib/whatsapp";

export default function AdminWhatsAppSettingsCard() {
  const { toast } = useToast();
  const { data: stored, isLoading } = useWhatsAppSupportNumber();
  const update = useUpdateWhatsAppSupportNumber();
  const [value, setValue] = useState<string>("");

  useEffect(() => setValue(stored ?? ""), [stored]);

  const onSave = async () => {
    try {
      await update.mutateAsync(value);
      toast({ title: "Support number updated" });
    } catch (e: any) {
      toast({
        title: "Could not save",
        description: e.message ?? String(e),
        variant: "destructive",
      });
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-display flex items-center gap-2">
          <MessageCircle className="h-4 w-4 text-emerald-500" /> WhatsApp support number
        </CardTitle>
        <p className="text-[11px] text-muted-foreground font-body">
          Consultants will see a "Chat with Admin on WhatsApp" button that opens a wa.me chat with this number.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label className="text-xs">Support number</Label>
          <div className="mt-1">
            {isLoading ? (
              <div className="text-xs text-muted-foreground"><Loader2 className="h-3 w-3 inline animate-spin mr-1.5" /> Loading…</div>
            ) : (
              <WhatsAppNumberInput value={value} onChange={setValue} />
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={onSave} disabled={update.isPending || value === (stored ?? "")} className="gap-1.5">
            {update.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => value && openWhatsApp(value, "Test message from TravelogueX admin")}
            disabled={!value}
            className="gap-1.5 border-emerald-500/40 text-emerald-600 hover:bg-emerald-500/10"
          >
            <MessageCircle className="h-4 w-4" /> Test open
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
