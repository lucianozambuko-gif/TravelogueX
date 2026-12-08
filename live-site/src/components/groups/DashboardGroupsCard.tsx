import { Link } from "react-router-dom";
import { ArrowRight, Globe2, Lock, Users } from "lucide-react";
import { useTravelGroups } from "@/hooks/useTravelGroups";

/** Dashboard strip: the member's groups and a few suggested travel communities. */
const DashboardGroupsCard = () => {
  const { data: groups } = useTravelGroups("");
  if (!groups) return null;
  const mine = groups.filter((g) => g.my_status === "active");
  const invites = groups.filter((g) => g.my_status === "invited");
  const suggested = groups.filter((g) => !g.my_status).slice(0, 3);

  return (
    <section className="mb-8 rounded-lg border border-border bg-card p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-display text-lg font-semibold">Your travel communities</h2>
        <span className="text-xs text-muted-foreground">
          {mine.length} group{mine.length === 1 ? "" : "s"}
          {invites.length > 0 && ` · ${invites.length} invitation${invites.length > 1 ? "s" : ""} waiting`}
        </span>
        <Link to="/messages#groups" className="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline">
          Open group chats <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      {suggested.length > 0 ? (
        <>
          <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Suggested groups</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-3">
            {suggested.map((g) => (
              <Link key={g.id} to="/messages#groups" className="rounded-md border border-border p-3 transition-colors hover:border-accent/60">
                <p className="truncate text-sm font-semibold">{g.name}</p>
                <p className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1"><Users className="h-3 w-3" /> {g.member_count}</span>
                  <span className="inline-flex items-center gap-1">
                    {g.is_private ? <Lock className="h-3 w-3" /> : <Globe2 className="h-3 w-3" />}
                    {g.is_private ? "Private" : "Public"}
                  </span>
                </p>
              </Link>
            ))}
          </div>
        </>
      ) : (
        mine.length === 0 && (
          <p className="mt-2 text-sm text-muted-foreground">
            Groups bring together travellers with the same plans, such as Italy, backpacking or food tourism.{" "}
            <Link to="/messages#groups" className="font-semibold text-accent hover:underline">Find a group</Link>
          </p>
        )
      )}
    </section>
  );
};

export default DashboardGroupsCard;
