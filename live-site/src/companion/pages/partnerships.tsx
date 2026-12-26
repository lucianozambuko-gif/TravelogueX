import { createFileRoute, Outlet } from "@/companion/router";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { AuthSessionContext } from "@/companion/lib/partnerships/auth-session";
import SiteHeader from "@/components/SiteHeader";
import { PlatformFooter, PlatformHeader } from "@/companion/components/partnerships/platform-shell";
import { SpotlightSlot, StampSlot } from "@/components/ads/AdSlots";
import SiteFooter from "@/components/SiteFooter";

export const Route = createFileRoute("/partnerships")({
  component: PartnershipsLayout,
});

/** Shared frame for the partnership section: TravelogueX header, partnership navigation, scoped styles and session. */
function PartnershipsLayout() {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    let active = true;
    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      if (active) setUser(session?.user ?? null);
    });
    void supabase.auth.getUser().then(({ data }) => {
      if (active) setUser(data.user);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);
  return (
    <AuthSessionContext.Provider value={user}>
      <SiteHeader />
      <PlatformHeader />
      <StampSlot section="partnerships" />
      <div className="container">
        <SpotlightSlot section="partnerships" />
      </div>
      <div className="cbt">
        <Outlet />
        <PlatformFooter />
      </div>
      <SiteFooter />
    </AuthSessionContext.Provider>
  );
}
