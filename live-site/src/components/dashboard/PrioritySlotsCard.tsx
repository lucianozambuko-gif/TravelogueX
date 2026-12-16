import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Star, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { COUNTRIES_LIST } from "@/lib/countries";
import { TRIP_CLASSIFICATIONS, getClassificationLabel } from "@/lib/mockData";
import { formatDay } from "@/lib/formatDay";
import { SLOT_LIMIT, slotDraftError, toggleIn } from "@/lib/prioritySlots";

interface MySlots {
  included: number;
  remaining: number;
  plan_expires: string | null;
  slots: { id: string; countries: string[]; classifications: string[]; expires_at: string; editable: boolean }[];
}

/** The member's priority listing slots, and a form to set up the ones their plan includes. */
const PrioritySlotsCard = () => {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["my-priority-slots"],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("my_priority_slots");
      if (error) throw error;
      return data as MySlots | null;
    },
  });
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [countries, setCountries] = useState<string[]>([]);
  const [types, setTypes] = useState<string[]>([]);

  const done = () => {
    setEditing(null);
    qc.invalidateQueries({ queryKey: ["my-priority-slots"] });
    qc.invalidateQueries({ queryKey: ["priority-slots"] });
  };
  const save = useMutation({
    mutationFn: async () => {
      const { error } = await (supabase.rpc as any)("save_included_priority_slot", {
        _id: editing === "new" ? null : editing,
        _countries: countries,
        _classifications: types,
      });
      if (error) throw error;
    },
    onSuccess: () => { toast({ title: "Priority slot saved" }); done(); },
    onError: (e: Error) => toast({ title: "Could not save", description: e.message, variant: "destructive" }),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase.rpc as any)("remove_included_priority_slot", { _id: id });
      if (error) throw error;
    },
    onSuccess: () => { toast({ title: "Priority slot removed" }); done(); },
    onError: (e: Error) => toast({ title: "Could not remove", description: e.message, variant: "destructive" }),
  });

  const start = (slot?: MySlots["slots"][number]) => {
    setEditing(slot ? slot.id : "new");
    setCountries(slot?.countries ?? []);
    setTypes(slot?.classifications ?? []);
  };

  if (isLoading || !data) return null;
  const error = slotDraftError(countries, types);

  return (
    <Card>
      <CardContent className="space-y-3 p-5 font-body">
        <div className="flex items-center gap-2">
          <Star className="h-5 w-5 text-accent" />
          <p className="font-semibold text-foreground">Your priority listing slots</p>
        </div>
        <p className="text-xs text-muted-foreground">
          Each slot puts your trips at the top of search for up to {SLOT_LIMIT} countries and {SLOT_LIMIT} trip types.
          {data.included > 0 && ` Your plan includes ${data.included}, free until ${formatDay(data.plan_expires!)}.`}
        </p>

        {data.slots.length === 0 && <p className="text-sm text-muted-foreground">You have no priority slots yet.</p>}
        {data.slots.map((s) => (
          <div key={s.id} className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border p-2">
            {s.countries.map((c) => <Badge key={c} variant="secondary" className="text-[10px]">{c}</Badge>)}
            {s.classifications.map((c) => <Badge key={c} variant="outline" className="text-[10px]">{getClassificationLabel(c)}</Badge>)}
            <span className="ml-auto text-[10px] text-muted-foreground">until {formatDay(s.expires_at)}</span>
            {s.editable && (
              <>
                <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => start(s)}>Change</Button>
                <Button size="sm" variant="ghost" className="h-6 px-2 text-xs text-destructive" disabled={remove.isPending} onClick={() => remove.mutate(s.id)}>Remove</Button>
              </>
            )}
          </div>
        ))}

        {editing ? (
          <div className="space-y-3 rounded-lg border border-accent/40 p-3">
            <div>
              <p className="text-xs font-semibold text-foreground">Countries ({countries.length}/{SLOT_LIMIT})</p>
              <div className="mt-1 flex flex-wrap gap-1">
                {countries.map((c) => (
                  <Badge key={c} variant="secondary" className="gap-1 text-[10px]">
                    {c}
                    <button type="button" aria-label={`Remove ${c}`} onClick={() => setCountries(toggleIn(countries, c))}><X className="h-3 w-3" /></button>
                  </Badge>
                ))}
              </div>
              <select
                className="mt-2 h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
                value=""
                onChange={(e) => e.target.value && setCountries(toggleIn(countries, e.target.value))}
                aria-label="Add a country"
              >
                <option value="">Add a country…</option>
                {COUNTRIES_LIST.filter((c) => !countries.includes(c)).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <p className="text-xs font-semibold text-foreground">Trip types ({types.length}/{SLOT_LIMIT})</p>
              <div className="mt-1 flex flex-wrap gap-1">
                {TRIP_CLASSIFICATIONS.map((t) => (
                  <Button
                    key={t.value}
                    type="button"
                    size="sm"
                    variant={types.includes(t.value) ? "default" : "outline"}
                    className={`h-7 text-xs ${types.includes(t.value) ? "bg-accent text-accent-foreground hover:bg-gold-dark" : ""}`}
                    onClick={() => setTypes(toggleIn(types, t.value))}
                  >
                    {t.label}
                  </Button>
                ))}
              </div>
            </div>
            {error && <p className="text-xs text-destructive">{error}</p>}
            <div className="flex gap-2">
              <Button size="sm" className="bg-accent text-accent-foreground hover:bg-gold-dark" disabled={!!error || save.isPending} onClick={() => save.mutate()}>Save slot</Button>
              <Button size="sm" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            </div>
          </div>
        ) : data.remaining > 0 ? (
          <Button size="sm" className="bg-accent text-accent-foreground hover:bg-gold-dark" onClick={() => start()}>
            Set up an included slot ({data.remaining} left)
          </Button>
        ) : (
          <Link to="/subscription?plan=priority"><Button size="sm" variant="outline">Get more priority slots</Button></Link>
        )}
      </CardContent>
    </Card>
  );
};

export default PrioritySlotsCard;
