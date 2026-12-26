import type { ReactNode } from "react";
import { useNavigate } from "@/companion/router";
import { useQueryClient } from "@tanstack/react-query";
import { LayoutDashboard, PlusCircle, Shield, LogOut, Megaphone } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import SiteHeader from "@/components/SiteHeader";
import { SectionNav } from "@/companion/components/SectionNav";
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
      <SectionNav
        label="Advertiser portal"
        links={[
          { to: "/partner-portal", label: "Dashboard", icon: LayoutDashboard, exact: true },
          { to: "/partner-portal/new", label: "New ad", icon: PlusCircle },
          { to: "/advertise", label: "Formats & prices", icon: Megaphone },
          ...(me?.isAdmin ? [{ to: "/ads-admin" as const, label: "Admin", icon: Shield }] : []),
        ]}
        actions={
          <>
            <span className="hidden max-w-48 truncate text-xs text-muted-foreground md:block">
              {me?.email}
            </span>
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut />
              Sign out
            </Button>
          </>
        }
      />
      <main className="food-container py-8">{children}</main>
    </div>
  );
}
