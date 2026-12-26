import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@/companion/router";
import { Button } from "@/components/ui/button";
import { RegistrationFields } from "@/companion/components/partnerships/registration-fields";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useMyMember } from "@/hooks/useConnections";
import {
  isMembershipType,
  pageHead,
  registrationDetailsFromForm,
  type MembershipType,
} from "@/companion/lib/partnerships/platform";
import {
  saveIndividualProfile,
  saveOrganisationProfile,
} from "@/companion/lib/partnerships/platform.functions";
import { safeNext } from "@/companion/lib/partnerships/member-gate";
import { ConsentFields } from "@/companion/components/partnerships/privacy-centre";
import { PRIVACY_VERSION, consentFromForm } from "@/companion/lib/partnerships/privacy";

export const Route = createFileRoute("/partnerships/join")({
  validateSearch: (s: Record<string, unknown>): { type?: string; next?: string } => ({
    next: safeNext(s["next"]),
    type: typeof s["type"] === "string" ? s["type"] : undefined,
  }),
  head: () =>
    pageHead(
      "Join the partnerships network",
      "Join TravelogueX Partnerships as a CBT enterprise, tourism company or individual member with your TravelogueX account.",
    ),
  component: Join,
});

const registrationLabels = {
  cbt: "CBT enterprise registration",
  company: "Tourism company registration",
  individual: "Individual member registration",
};

/** Members join the partnerships network with their TravelogueX account; there is no second sign-up. */
function Join() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, loading } = useAuth();
  const { data: member, isLoading: memberLoading } = useMyMember();
  const [type, setType] = useState<MembershipType>(
    search.type && isMembershipType(search.type) ? search.type : "individual",
  );
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Start on the type that fits the address, or a tourism company's own portal.
  useEffect(() => {
    if (search.type && isMembershipType(search.type)) setType(search.type);
    else if (member?.profile_category === "tourism_company") setType("company");
  }, [search.type, member?.profile_category]);

  useEffect(() => {
    if (!user) {
      setChecking(false);
      return;
    }
    let active = true;
    void supabase.rpc("my_partnership_role").then(({ data }) => {
        if (!active) return;
        if (data) void navigate({ to: search.next ?? "/partnerships/dashboard", replace: true });
        else setChecking(false);
      });
    return () => {
      active = false;
    };
    // navigate is a new function on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, search.next]);

  if (loading || checking || memberLoading) {
    return (
      <main className="container section">
        <p>Loading…</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="container">
        <section className="form-panel">
          <div className="eyebrow">TRAVELOGUEX PARTNERSHIPS</div>
          <h1>Join the partnerships network</h1>
          <p>
            The partnerships network uses your TravelogueX account. Sign in, or create a free
            account, and you come straight back here to choose your membership. It is free to join.
          </p>
          <div className="form-switch">
            <Button asChild>
              <Link to="/login">Sign in</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/register">Create a TravelogueX account</Link>
            </Button>
          </div>
        </section>
      </main>
    );
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const fields = new FormData(event.currentTarget);
      const details = registrationDetailsFromForm(type, fields);
      const consent = consentFromForm(fields);
      const displayName =
        details.kind === "individual" ? details.display_name : details.contact_name;
      const joined = await supabase.rpc("join_partnerships", {
        member_type: type,
        consent: { ...consent, version: PRIVACY_VERSION },
        display_name: displayName,
      });
      if (joined.error) throw joined.error;
      try {
        if (details.kind === "individual") await saveIndividualProfile({ data: details });
        else await saveOrganisationProfile({ data: details });
      } catch (cause) {
        // They are a member now, so the dashboard is where the details can be finished.
        console.error("Registration details need attention", cause);
        toast.error("You have joined, but your details were not saved. Please check them here.");
        await queryClient.invalidateQueries();
        await navigate({
          to: "/partnerships/dashboard",
          search: { tab: details.kind === "individual" ? "profile" : "organisation" },
        });
        return;
      }
      toast.success("Welcome to the partnerships network.");
      await queryClient.invalidateQueries();
      await navigate({ to: search.next ?? "/partnerships/dashboard" });
    } catch (cause) {
      if (cause instanceof z.ZodError)
        setError(cause.issues[0]?.message ?? "Check the required registration details.");
      else
        setError((cause as { message?: string })?.message ?? "Unable to continue. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container">
      <section className="form-panel registration-panel">
        <div className="eyebrow">TRAVELOGUEX PARTNERSHIPS</div>
        <h1>Join the partnerships network</h1>
        <p>
          Choose your membership and complete its tailored registration. You stay signed in with
          your TravelogueX account. Fields marked * are required.
        </p>
        <div className="role-picker" aria-label="Membership type">
          {(["cbt", "company", "individual"] as const).map((value) => (
            <Button
              type="button"
              key={value}
              variant={type === value ? "default" : "outline"}
              onClick={() => {
                setType(value);
                setError("");
              }}
            >
              {value === "cbt" ? "CBT enterprise" : value === "company" ? "Tourism company" : "Individual"}
            </Button>
          ))}
        </div>
        <h2 className="registration-title">{registrationLabels[type]}</h2>
        {type !== "individual" && (
          <p className="privacy-note">
            GCBTAS alignment details are self-declared at registration. Certification requires a
            separate assessment and independent evidence review.
          </p>
        )}
        <form onSubmit={submit} className="form-stack">
          <RegistrationFields key={type} type={type} values={{
              contact_email: user.email ?? "",
              contact_name: member?.full_name ?? "",
              display_name: member?.full_name ?? "",
            }} />
          <ConsentFields />
          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}
          <Button type="submit" disabled={busy}>
            {busy ? "Please wait…" : "Join the network"}
          </Button>
        </form>
        <p className="mt-4">
          By joining, you agree to the{" "}
          <Link to="/partnerships/terms" className="text-primary">
            terms
          </Link>
          , respectful participation, transparent partnerships and community autonomy.{" "}
          <Link to="/partnerships/about" className="text-primary">
            About our principles
          </Link>
          .
        </p>
      </section>
    </main>
  );
}
