import { useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, Link2, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { useAgentTier } from "@/hooks/useAgentQuotes";
import AgentWhatsAppCard from "@/components/dashboard/AgentWhatsAppCard";
import { useDeleteAgentLink, useMyAgentLinks, useSaveAgentLink } from "@/hooks/useAgentLinks";
import { MAX_AGENT_LINKS, linkHost, outPath, validateAgentLink, type AgentLink, type AgentLinkDraft } from "@/lib/agentLinks";

const blank: AgentLinkDraft = { label: "", description: "", url: "" };

const linkError = (err: unknown) => {
  const msg = (err as { message?: string })?.message ?? "";
  if (msg.includes("agent_links_url_check")) return "Use a secure https:// link, copied from your partner's site.";
  if (msg.includes("agent_links_label_check")) return "Give the link a name of 2 to 60 characters.";
  return msg || "Something went wrong. Please try again.";
};

const LinkForm = ({
  initial,
  saving,
  onSave,
  onCancel,
}: {
  initial: AgentLinkDraft;
  saving: boolean;
  onSave: (d: AgentLinkDraft) => void;
  onCancel: () => void;
}) => {
  const [d, setD] = useState(initial);
  const set = (k: keyof AgentLinkDraft) => (e: React.ChangeEvent<HTMLInputElement>) => setD((x) => ({ ...x, [k]: e.target.value }));
  return (
    <div className="space-y-3 rounded-lg border border-accent/30 bg-card p-4 font-body">
      <div>
        <Label htmlFor="al-label" className="text-xs">Name</Label>
        <Input id="al-label" value={d.label} onChange={set("label")} maxLength={60} placeholder="Flights on Kiwi.com" />
      </div>
      <div>
        <Label htmlFor="al-url" className="text-xs">Your affiliate link</Label>
        <Input id="al-url" value={d.url} onChange={set("url")} maxLength={500} placeholder="https://…" inputMode="url" />
      </div>
      <div>
        <Label htmlFor="al-desc" className="text-xs">Short description (optional)</Label>
        <Input id="al-desc" value={d.description} onChange={set("description")} maxLength={140} placeholder="Cheapest flights I've found for Southern Africa" />
      </div>
      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={saving}
          className="bg-accent text-accent-foreground hover:bg-gold-dark text-xs"
          onClick={() => {
            const problem = validateAgentLink(d);
            if (problem) {
              toast({ title: "Check the link", description: problem, variant: "destructive" });
              return;
            }
            onSave(d);
          }}
        >
          {saving && <Loader2 className="h-3 w-3 animate-spin mr-1.5" />}Save link
        </Button>
        <Button size="sm" variant="outline" className="text-xs" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
};

/** Dashboard > Links & WhatsApp: the travel agent's own affiliate links. */
const AgentLinksTab = ({ memberId }: { memberId: string }) => {
  const { data: tier, isLoading: checking } = useAgentTier();
  const canQuote = tier?.tier === "paid" || tier?.tier === "starter";
  const starter = tier?.tier === "starter";
  const linkLimit = tier?.link_limit ?? MAX_AGENT_LINKS;
  const { data: links = [], isLoading } = useMyAgentLinks(memberId);
  const save = useSaveAgentLink(memberId);
  const remove = useDeleteAgentLink();
  const [editing, setEditing] = useState<AgentLink | "new" | null>(null);

  const submit = async (draft: AgentLinkDraft) => {
    try {
      await save.mutateAsync({ id: editing && editing !== "new" ? editing.id : undefined, draft });
      toast({ title: editing === "new" ? "Link added" : "Link saved" });
      setEditing(null);
    } catch (err) {
      toast({ title: "Not saved", description: linkError(err), variant: "destructive" });
    }
  };

  if (isLoading || checking) {
    return <p className="text-sm text-muted-foreground font-body py-8 text-center">Loading…</p>;
  }

  return (
    <div className="space-y-5 font-body">
      <div className="rounded-lg border border-border bg-card p-4 text-xs text-muted-foreground space-y-1.5">
        <p className="text-sm text-foreground font-medium">Use your own affiliate links</p>
        <p>
          Add the links you earn commission on, from airlines, hotels, tour sites or any travel partner. They show on
          your public profile and you can attach them to quotes. Travellers book on the partner's site, so the
          commission is yours; TravelogueX takes no share and isn't part of the booking.
        </p>
        <p>
          Visitors see the name and the site it goes to, never the full address, and we count each click for you.
        </p>
      </div>

      {starter && (
        <div className="rounded-lg border border-accent/30 bg-accent/10 p-4 text-xs text-foreground">
          You're on the free Starter plan: up to 3 booking links, without click counts.{" "}
          <Link to="/subscription?plan=agent" className="text-accent hover:underline">
            The Travel Agent plan keeps 20 and shows how many clicks each gets.
          </Link>
          {links.length > 3 && " Only your first 3 links show on your profile until then."}
        </div>
      )}
      {!canQuote && (
        <div className="rounded-lg border border-orange-500/30 bg-orange-500/10 p-4 text-xs text-foreground">
          Booking links are for Travel Agent accounts.
        </div>
      )}

      {links.length === 0 && editing !== "new" && (
        <div className="text-center py-10 bg-card border border-border rounded-lg">
          <Link2 className="h-6 w-6 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">No booking links yet.</p>
        </div>
      )}

      <ul className="space-y-2">
        {links.map((l) =>
          editing !== "new" && editing?.id === l.id ? (
            <li key={l.id}>
              <LinkForm
                initial={{ label: l.label, description: l.description, url: l.url }}
                saving={save.isPending}
                onSave={submit}
                onCancel={() => setEditing(null)}
              />
            </li>
          ) : (
            <li key={l.id} className="flex items-start justify-between gap-3 rounded-lg border border-border bg-card p-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">{l.label}</p>
                {l.description && <p className="text-xs text-muted-foreground">{l.description}</p>}
                <p className="text-[11px] text-muted-foreground break-all">{l.url}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {linkHost(l.url)}
                  {!starter && ` · ${l.clicks} click${l.clicks === 1 ? "" : "s"}`}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button asChild size="icon" variant="ghost" className="h-7 w-7" title="Open the link">
                  <a href={outPath(l.id)} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-3.5 w-3.5" /></a>
                </Button>
                <Button size="icon" variant="ghost" className="h-7 w-7" title="Edit" disabled={!canQuote} onClick={() => setEditing(l)}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 text-destructive"
                  title="Remove"
                  disabled={remove.isPending}
                  onClick={async () => {
                    if (!window.confirm(`Remove "${l.label}"? It also disappears from quotes that include it.`)) return;
                    try {
                      await remove.mutateAsync(l.id);
                      toast({ title: "Link removed" });
                    } catch (err) {
                      toast({ title: "Not removed", description: linkError(err), variant: "destructive" });
                    }
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </li>
          ),
        )}
      </ul>

      {editing === "new" ? (
        <LinkForm initial={blank} saving={save.isPending} onSave={submit} onCancel={() => setEditing(null)} />
      ) : (
        canQuote &&
        links.length < linkLimit && (
          <Button variant="outline" size="sm" className="text-xs gap-1.5" onClick={() => setEditing("new")}>
            <Plus className="h-3.5 w-3.5" /> Add a booking link
          </Button>
        )
      )}
      {canQuote && links.length >= linkLimit && (
        <p className="text-xs text-muted-foreground">
          You can keep up to {linkLimit} links{starter ? " on the free Starter plan" : ""}. Remove one to add another.
        </p>
      )}

      {canQuote && <AgentWhatsAppCard memberId={memberId} paid={tier?.tier === "paid"} />}
    </div>
  );
};

export default AgentLinksTab;
