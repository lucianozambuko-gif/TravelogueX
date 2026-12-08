import { createFileRoute, Outlet, redirect, useLocation } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ConsentGate } from "@/components/partnerships/privacy-centre";
import { getMyPrivacy } from "@/lib/partnerships/privacy.functions";

export const Route = createFileRoute("/partnerships/_member")({
  ssr: false,
  beforeLoad: async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw redirect({ to: "/partnerships/auth" });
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
