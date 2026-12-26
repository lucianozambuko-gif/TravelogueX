import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

/** What is waiting for the team in the partnerships network. Each card opens the matching review page. */
const QUEUES = [
  { tab: "verification", label: "Organisations not verified yet", table: "organisations", column: "verification_status", values: ["registered", "pending"] },
  { tab: "certification", label: "Certification applications", table: "certification_applications", column: "status", values: ["submitted"] },
  { tab: "moderation", label: "Community posts to review", table: "posts", column: "status", values: ["pending"] },
  { tab: "moderation", label: "Events to review", table: "events", column: "status", values: ["pending"] },
  { tab: "disputes", label: "Open disputes", table: "partnership_disputes", column: "status", values: ["open", "reviewing"] },
  { tab: "income", label: "Commercial enquiries", table: "commercial_enquiries", column: "status", values: ["new"] },
  { tab: "privacy", label: "Privacy requests", table: "privacy_requests", column: "status", values: ["new", "in_progress"] },
] as const;

const AdminPartnershipsSection = () => {
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-partnership-queues"],
    queryFn: async () =>
      Promise.all(
        QUEUES.map(async (q) => {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const { count, error } = await (supabase as any)
            .from(q.table)
            .select("*", { count: "exact", head: true })
            .in(q.column, q.values);
          if (error) throw error;
          return count ?? 0;
        }),
      ),
  });

  return (
    <div className="space-y-5 font-body">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted-foreground">
          Members, organisations, offers and agreements in the partnerships network. You also get a notification when something
          new needs a review.
        </p>
        <Button asChild><Link to="/partnerships/admin">Open partnerships admin</Link></Button>
      </div>
      {error && <p className="text-sm text-destructive">Could not load the numbers: {(error as Error).message}</p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {QUEUES.map((q, i) => (
          <Card key={q.label}>
            <CardContent className="p-4">
              <p className="font-display text-2xl font-bold text-foreground">{isLoading ? "…" : (data?.[i] ?? "–")}</p>
              <p className="text-sm text-muted-foreground">{q.label}</p>
              <Button asChild size="sm" variant="outline" className="mt-3">
                <Link to={`/partnerships/admin?tab=${q.tab}`}>Review</Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default AdminPartnershipsSection;
