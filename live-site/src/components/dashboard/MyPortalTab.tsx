import { Link } from "react-router-dom";
import { Check, Coins } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PORTALS, getPortal } from "@/lib/portals";
import type { DashboardSection } from "@/components/dashboard/DashboardSidebar";

interface Props {
  category: string;
  goTo: (s: DashboardSection) => void;
  /** Admins only: open another portal's view. */
  adminSwitch?: (portal: string) => void;
}

/** Each portal's main next steps inside the dashboard. */
const ACTIONS: Record<string, { label: string; section?: DashboardSection; to?: string }[]> = {
  traveler: [
    { label: "Document a trip", to: "/trip/new" },
    { label: "Write an article", section: "articles" },
    { label: "Offer paid advice", section: "consultancy" },
    { label: "Join a travel group", section: "groups" },
  ],
  travel_blogger: [
    { label: "Open Creator Studio", section: "creator" },
    { label: "Write an article", section: "articles" },
    { label: "Host a group chat", section: "groups" },
    { label: "Document a trip", to: "/trip/new" },
  ],
  travel_agent: [
    { label: "Share an organised trip", to: "/trip/new" },
    { label: "Get a priority listing", section: "subscription" },
    { label: "Find community partners", section: "partnerships" },
    { label: "Advertise your agency", section: "advertising" },
    { label: "Set up consultancy", section: "consultancy" },
  ],
  tourism_company: [
    { label: "List a community-based experience", section: "listings" },
    { label: "Share a trip you run", to: "/trip/new" },
    { label: "Find community partners", section: "partnerships" },
    { label: "List your food business", section: "listings" },
    { label: "Advertise your company", section: "advertising" },
    { label: "Get a priority listing", section: "subscription" },
  ],
};

const MyPortalTab = ({ category, goTo, adminSwitch }: Props) => {
  const portal = getPortal(category);
  const Icon = portal.icon;
  return (
    <div className="space-y-6 font-body">
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="relative h-32">
          <img src={portal.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-[hsl(210,25%,8%)]/90 to-[hsl(210,25%,8%)]/30" />
          <div className="absolute bottom-3 left-4 flex items-center gap-3 text-white">
            <span className="flex h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: portal.color }}>
              <Icon className="h-5 w-5 text-[#171F4E]" />
            </span>
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-accent">Your portal</p>
              <p className="font-display text-2xl font-bold">{portal.name}</p>
            </div>
          </div>
        </div>
        <div className="grid gap-5 p-5 md:grid-cols-2">
          <div>
            <p className="text-sm text-muted-foreground">{portal.who}</p>
            <p className="mt-3 text-xs font-semibold text-foreground">What you get</p>
            <ul className="mt-1 space-y-1">
              {portal.gets.map((g) => <li key={g} className="flex gap-1.5 text-xs text-muted-foreground"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />{g}</li>)}
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold text-foreground">How you earn</p>
            <ul className="mt-1 space-y-1">
              {portal.earns.map((g) => <li key={g} className="flex gap-1.5 text-xs text-muted-foreground"><Coins className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />{g}</li>)}
            </ul>
            <div className="mt-4 flex flex-wrap gap-2">
              {(ACTIONS[portal.id] ?? []).map((a) =>
                a.to ? (
                  <Link key={a.label} to={a.to}><Button size="sm" variant="outline">{a.label}</Button></Link>
                ) : (
                  <Button key={a.label} size="sm" variant="outline" onClick={() => goTo(a.section!)}>{a.label}</Button>
                ),
              )}
            </div>
          </div>
        </div>
      </div>

      <div>
        <p className="text-sm font-semibold text-foreground">The other portals</p>
        <p className="text-xs text-muted-foreground">
          {adminSwitch
            ? "As an admin you can open any portal's view. Only your view changes, not your account."
            : "Your account type is fixed once you sign up. If it's wrong, contact support from your dashboard and our team will change it."}
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {PORTALS.filter((p) => p.id !== portal.id).map((p) => (
            <div key={p.id} className="rounded-xl border border-border bg-card p-3">
              <p className="font-semibold text-foreground">{p.name}</p>
              <p className="text-xs text-muted-foreground">{p.tagline}</p>
              {adminSwitch && (
                <Button size="sm" variant="outline" className="mt-2 h-7 text-xs" onClick={() => adminSwitch(p.id)}>
                  Open this portal
                </Button>
              )}
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" onClick={() => goTo("support")} className="bg-accent text-accent-foreground hover:bg-gold-dark">Contact support</Button>
          <Link to="/portals"><Button size="sm" variant="outline">Compare all four portals</Button></Link>
        </div>
      </div>
    </div>
  );
};

export default MyPortalTab;
