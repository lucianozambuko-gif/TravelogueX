import { useEffect, useState } from "react";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@/companion/router";
import { Button } from "@/components/ui/button";
import { RegistrationFields } from "@/companion/components/partnerships/registration-fields";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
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
import { ConsentFields } from "@/companion/components/partnerships/privacy-centre";
import { PRIVACY_VERSION, consentFromForm } from "@/companion/lib/partnerships/privacy";

export const Route = createFileRoute("/partnerships/join")({
  validateSearch: (s: Record<string, unknown>): { type?: string | undefined } => ({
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
  const [type, setType] = useState<MembershipType>(
    search.type && isMembershipType(search.type) ? search.type : "individual",
  );
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (search.type && isMembershipType(search.type)) setType(search.type);
  }, [search.type]);

  useEffect(() => {
    if (!user) {
      setChecking(false);
      return;
    }
    let active = true;
    void supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .in("role", ["individual", "cbt", "company"])
      .maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        if (data) void navigate({ to: "/partnerships/dashboard", replace: true });
        else setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [user, navigate]);

  if (loading || checking) {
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
          <h1>Find your common ground.</h1>
          <p>
            The partnerships network uses your TravelogueX account. Sign in, or create a free
            account, then come back here to choose your membership.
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
      if (details.kind === "individual") await saveIndividualProfile({ data: details });
      else await saveOrganisationProfile({ data: details });
      await queryClient.invalidateQueries();
      await navigate({ to: "/partnerships/dashboard" });
    } catch (cause) {
      if (cause instanceof z.ZodError)
        setError(cause.issues[0]?.message ?? "Check the required registration details.");
      else
        setError(cause instanceof Error ? cause.message : "Unable to continue. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container">
      <section className="form-panel registration-panel">
        <div className="eyebrow">WELCOME TO COMMONGROUND</div>
        <h1>Find your common ground.</h1>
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
          <RegistrationFields key={type} type={type} values={{ contact_email: user.email ?? "" }} />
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
