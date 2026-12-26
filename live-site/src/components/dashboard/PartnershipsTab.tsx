import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Building2, CalendarDays, FileCheck2, Handshake, IdCard, Megaphone, Search, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

type LinkCard = { to: string; icon: LucideIcon; title: string; text: string; business?: boolean };
const LINKS: LinkCard[] = [
  { to: "/partnerships/dashboard?tab=organisation", icon: Building2, title: "My organisation", text: "Your registration and what the public sees.", business: true },
  { to: "/partnerships/dashboard?tab=opportunities", icon: Megaphone, title: "My offers", text: "Publish what you offer or look for.", business: true },
  { to: "/partnerships/agreements", icon: Handshake, title: "Agreements", text: "Answer interest and record what you agree." },
  { to: "/partnerships/certification-application", icon: FileCheck2, title: "Certification", text: "Apply, and follow your application.", business: true },
  { to: "/partnerships/explore", icon: Search, title: "Find partners", text: "Community enterprises and companies." },
  { to: "/partnerships/events", icon: CalendarDays, title: "Events", text: "Meet other members and share yours." },
  { to: "/partnerships/passport", icon: IdCard, title: "My passport", text: "What you have taken part in so far." },
];

const ROLE_LABEL: Record<string, string> = {
  cbt: "a community-based tourism enterprise",
  company: "a tourism company",
  individual: "an individual",
};

/** The member's way in to the partnerships network, with anything waiting for an answer. */
const PartnershipsTab = () => {
  const { user } = useAuth();
  const { data, isLoading, error } = useQuery({
    queryKey: ["dashboard-partnerships", user?.id ?? null],
    enabled: !!user,
    queryFn: async () => {
      const role = await supabase.rpc("my_partnership_role");
      if (role.error) throw role.error;
      if (!role.data) return { role: null, waiting: 0 };
      // Row security returns interest sent and received, so leave out what this member sent.
      const interest = await supabase
        .from("expressions_of_interest")
        .select("*", { count: "exact", head: true })
        .eq("status", "pending")
        .neq("user_id", user!.id);
      return { role: role.data as string, waiting: interest.count ?? 0 };
    },
  });

  if (isLoading) return <p className="text-sm text-muted-foreground font-body">Loading…</p>;
  if (error) return <p className="text-sm text-destructive font-body">Could not load your partnerships. Please try again.</p>;

  if (!data?.role) {
    return (
      <Card className="font-body">
        <CardContent className="p-6">
          <Handshake className="h-7 w-7 text-accent" />
          <h3 className="mt-3 font-display text-xl font-bold text-foreground">Work with other tourism businesses</h3>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Community-based enterprises and tourism companies find each other here, share offers and record fair agreements.
            It uses your TravelogueX account and is free to join.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button asChild className="bg-accent text-accent-foreground hover:bg-gold-dark">
              <Link to="/partnerships/join">Join Partnerships</Link>
            </Button>
            <Button asChild variant="outline"><Link to="/partnerships">Look around first</Link></Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5 font-body">
      <p className="text-sm text-muted-foreground">You joined Partnerships as {ROLE_LABEL[data.role] ?? "a member"}.</p>
      {data.waiting > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/40 bg-accent/10 p-4">
          <p className="text-sm font-semibold text-foreground">
            {data.waiting === 1 ? "1 member is" : `${data.waiting} members are`} waiting for your answer
          </p>
          <Button asChild size="sm"><Link to="/partnerships/agreements">Answer now</Link></Button>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {LINKS.filter((l) => !l.business || data.role !== "individual").map((l) => (
          <Link key={l.to} to={l.to} className="rounded-xl border border-border bg-card p-4 transition-colors hover:border-accent">
            <l.icon className="h-5 w-5 text-accent" />
            <p className="mt-2 font-semibold text-foreground">{l.title}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">{l.text}</p>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default PartnershipsTab;
