import type { ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LayoutDashboard, PlusCircle, Shield, LogOut, Megaphone } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/site/SiteHeader";
import { Button } from "@/components/ui/button";
import { useSessionUser } from "./usePortal";

export function PortalShell({ children }: { children: ReactNode }) {
  const { data: me } = useSessionUser();
  const qc = useQueryClient();
  const navigate = useNavigate();
  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <nav aria-label="Partner portal" className="border-b border-border bg-card">
        <div className="food-container flex items-center gap-1 overflow-x-auto py-2">
          <Button variant="ghost" size="sm" asChild className="shrink-0">
            <Link
              to="/partner-portal"
              activeOptions={{ exact: true }}
              activeProps={{ className: "bg-primary/10 text-primary" }}
            >
              <LayoutDashboard />
              Dashboard
            </Link>
          </Button>
          <Button variant="ghost" size="sm" asChild className="shrink-0">
            <Link
              to="/partner-portal/new"
              activeProps={{ className: "bg-primary/10 text-primary" }}
            >
              <PlusCircle />
              New ad
            </Link>
          </Button>
          <Button variant="ghost" size="sm" asChild className="shrink-0">
            <Link to="/advertise">
              <Megaphone />
              Formats & prices
            </Link>
          </Button>
          {me?.isAdmin && (
            <Button variant="ghost" size="sm" asChild className="shrink-0">
              <Link to="/ads-admin" activeProps={{ className: "bg-primary/10 text-primary" }}>
                <Shield />
                Admin
              </Link>
            </Button>
          )}
          <span className="ml-auto hidden truncate text-xs text-muted-foreground md:block">
            {me?.email}
          </span>
          <Button variant="ghost" size="sm" className="shrink-0" onClick={signOut}>
            <LogOut />
            Sign out
          </Button>
        </div>
      </nav>
      <main className="food-container py-8">{children}</main>
    </div>
  );
}
