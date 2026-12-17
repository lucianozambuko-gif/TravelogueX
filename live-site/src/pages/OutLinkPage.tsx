import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { openAgentLink } from "@/hooks/useAgentLinks";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * /out/<id>: a travel agent's own booking link. The address comes from the
 * database (only links an agent saved, never one from the page address), the
 * click is counted, and the visitor is sent on. This page loads no partner
 * script, so the agent's affiliate code reaches the partner unchanged.
 */
const OutLinkPage = () => {
  const { id = "" } = useParams();
  const [state, setState] = useState<"loading" | "gone">("loading");
  const [target, setTarget] = useState<{ host: string; agent: string } | null>(null);

  useEffect(() => {
    if (!UUID.test(id)) { setState("gone"); return; }
    let cancelled = false;
    openAgentLink(id)
      .then((link) => {
        if (cancelled) return;
        if (!link || !/^https:\/\//i.test(link.url)) { setState("gone"); return; }
        setTarget({ host: link.host, agent: link.agent_name });
        window.location.replace(link.url);
      })
      .catch(() => !cancelled && setState("gone"));
    return () => { cancelled = true; };
  }, [id]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6 font-body">
      {state === "loading" ? (
        <div className="text-center space-y-2">
          <Loader2 className="h-6 w-6 animate-spin text-accent mx-auto" />
          <p className="text-sm text-foreground">
            {target ? `Taking you to ${target.host}…` : "Opening the link…"}
          </p>
          {target && (
            <p className="text-xs text-muted-foreground max-w-sm">
              A booking link from {target.agent}. You book on the partner's site; TravelogueX isn't part of the booking.
            </p>
          )}
        </div>
      ) : (
        <div className="text-center space-y-3">
          <p className="text-sm text-foreground">This link isn't available any more.</p>
          <Link to="/" className="text-sm text-accent hover:underline">Go to TravelogueX</Link>
        </div>
      )}
    </div>
  );
};

export default OutLinkPage;
