import { createFileRoute, Outlet, redirect, useLocation } from "@/companion/router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ConsentGate } from "@/companion/components/partnerships/privacy-centre";
import { getMyPrivacy } from "@/companion/lib/partnerships/privacy.functions";

export const Route = createFileRoute("/partnerships/_member")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw redirect({ to: "/login" });
    // Signed-in TravelogueX members who have not joined the partnerships network yet
    // choose their membership first.
    const { data: membership } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .in("role", ["individual", "cbt", "company"])
      .maybeSingle();
    const { data: admin } = await supabase.rpc("has_role", { _user_id: user.id, _role: "admin" });
    const adminPage = location.pathname.startsWith("/partnerships/admin");
    if (!membership && !(admin === true && adminPage)) throw redirect({ to: "/partnerships/join" });
    return { user };
  },
  component: AuthenticatedLayout,
});

/** Every signed-in page asks for the current privacy notice before showing member content (the dashboard has its own gate). */
function AuthenticatedLayout() {
  const { pathname } = useLocation();
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["my-privacy"], queryFn: () => getMyPrivacy() });
  const needsConsent = Boolean(
    data &&
    (!data.consent.privacy_accepted_at || data.consent.privacy_version !== data.currentVersion),
  );
  if (needsConsent && pathname !== "/partnerships/dashboard") {
    return (
      <main className="container section">
        <ConsentGate onAccepted={() => qc.invalidateQueries({ queryKey: ["my-privacy"] })} />
      </main>
    );
  }
  return <Outlet />;
}
