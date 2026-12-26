import { createFileRoute, Link, useNavigate } from "@/companion/router";
import { queryOptions, useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import {
  UserRound,
  Award,
  BadgeCheck,
  Bookmark,
  Building2,
  FileCheck,
  Handshake,
  Lock,
  LogOut,
  ShieldCheck,
  Sprout,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { RegistrationFields } from "@/companion/components/partnerships/registration-fields";
import {
  pageHead,
  registrationDetailsFromForm,
} from "@/companion/lib/partnerships/platform";
import {
  saveIndividualProfile,
  saveOrganisationProfile,
} from "@/companion/lib/partnerships/platform.functions";
import { clearSessionAndSignOut } from "@/companion/lib/partnerships/auth-session";
import { LocationFormFields } from "@/companion/components/partnerships/location-fields";
import {
  MechanismPicker,
  MechanismSummary,
  OTHER_MECHANISM,
} from "@/companion/components/partnerships/mechanisms";
import { customMechanismsSchema, parseStoredMechanisms } from "@/companion/lib/partnerships/mechanisms";
import { ConsentGate, MyPrivacyPanel } from "@/companion/components/partnerships/privacy-centre";
import { PRIVACY_VERSION } from "@/companion/lib/partnerships/privacy";

const options = queryOptions({
  queryKey: ["workspace"],
  queryFn: async () => {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user) throw new Error("Please sign in.");
    const [profile, role, orgs, saves, opps, interests, contacts, directory, admin] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).single(),
      supabase.rpc("my_partnership_role"),
      supabase.from("organisations").select("*").eq("owner_id", user.id),
      supabase
        .from("saved_organisations")
        .select("organisation_id")
        .eq("user_id", user.id),
      supabase.from("opportunities").select("*").eq("owner_id", user.id),
      supabase
        .from("expressions_of_interest")
        .select("opportunity_id,user_id,note,status,created_at"),
      supabase.rpc("my_partnership_contacts"),
      supabase.rpc("get_public_organisation_directory_v2"),
      supabase.rpc("has_role", { _user_id: user.id, _role: "admin" }),
    ]);
    if (profile.error) throw new Error(profile.error.message);
    return {
      user,
      profile: profile.data,
      role: role.data ?? "individual",
      isAdmin: admin.data === true,
      orgs: orgs.data ?? [],
      // Names come from the public directory: other members' records are private.
      saves: (saves.data ?? []).map((save) => ({
        ...save,
        organisation: directory.data?.find((row) => row.id === save.organisation_id),
      })),
      contacts: contacts.data ?? [],
      opps: opps.data ?? [],
      incoming: interests.data ?? [],
    };
  },
});

const TABS = ["overview", "organisation", "profile", "saved", "opportunities", "privacy"];

export const Route = createFileRoute("/partnerships/_member/dashboard")({
  validateSearch: (search: Record<string, unknown>): { tab: string } => ({
    tab: TABS.includes(String(search["tab"])) ? String(search["tab"]) : "overview",
  }),
  head: () =>
    pageHead(
      "Member dashboard",
      "Complete your tailored registration, manage directory visibility, saved profiles and partnership opportunities.",
    ),
  loader: ({ context }) => context.queryClient.ensureQueryData(options),
  component: Dashboard,
});

function Dashboard() {
  const { data } = useSuspenseQuery(options);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const business = data.role === "cbt" || data.role === "company";
  const organisationType = data.role === "company" ? "company" : "cbt";
  // The open tab is in the address, so notifications and menus can link straight to it.
  const { tab: wanted } = Route.useSearch();
  const tab =
    business && wanted === "profile"
      ? "organisation"
      : !business && (wanted === "organisation" || wanted === "opportunities")
        ? "profile"
        : wanted;
  const setTab = (next: string) =>
    void navigate({
      to: "/partnerships/dashboard",
      search: next === "overview" ? undefined : { tab: next },
    });
  const [busy, setBusy] = useState(false);
  const [opportunityFormKey, setOpportunityFormKey] = useState(0);
  const org = data.orgs[0];
  const needsConsent =
    !data.profile.privacy_accepted_at || data.profile.privacy_version !== PRIVACY_VERSION;

  function contactName(id: string) {
    const contact = data.contacts.find((row) => row.user_id === id);
    return contact?.organisation_name || contact?.display_name || "A member";
  }
  async function refresh() {
    await qc.invalidateQueries({ queryKey: ["workspace"] });
    await qc.invalidateQueries({ queryKey: ["public-directory"] });
  }
  function validationMessage(cause: unknown) {
    if (cause instanceof z.ZodError)
      return cause.issues[0]?.message ?? "Check the required details.";
    return cause instanceof Error ? cause.message : "Unable to save. Please try again.";
  }
  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const details = registrationDetailsFromForm("individual", new FormData(event.currentTarget));
      if (details.kind !== "individual") throw new Error("Use the individual registration form.");
      await saveIndividualProfile({ data: details });
      toast.success("Individual profile saved");
      await refresh();
    } catch (cause) {
      toast.error(validationMessage(cause));
    } finally {
      setBusy(false);
    }
  }
  async function saveOrg(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!business) return;
    setBusy(true);
    try {
      const details = registrationDetailsFromForm(
        organisationType,
        new FormData(event.currentTarget),
      );
      if (details.kind === "individual") throw new Error("Use an organisation registration form.");
      await saveOrganisationProfile({ data: { ...details, id: org?.id } });
      toast.success(
        data.role === "cbt" ? "CBT enterprise profile saved" : "Tourism company profile saved",
      );
      await refresh();
    } catch (cause) {
      toast.error(validationMessage(cause));
    } finally {
      setBusy(false);
    }
  }
  async function publish(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    let mechanism = String(fields.get("mechanism"));
    let customMechanisms: ReturnType<typeof customMechanismsSchema.parse> = [];
    if (mechanism === OTHER_MECHANISM) {
      try {
        customMechanisms = customMechanismsSchema.parse(
          JSON.parse(String(fields.get("custom_mechanisms") || "[]")),
        );
      } catch (cause) {
        toast.error(validationMessage(cause));
        return;
      }
      mechanism = customMechanisms.map((item) => item.name).join("; ");
    }
    setBusy(true);
    const { error } = await supabase.from("opportunities").insert({
      owner_id: data.user.id,
      title: String(fields.get("title")),
      country: String(fields.get("country")),
      location: String(fields.get("location")),
      mechanism,
      custom_mechanisms: customMechanisms,
      description: String(fields.get("description")),
    });
    if (error) toast.error(error.message);
    else {
      toast.success("Opportunity published");
      form.reset();
      setOpportunityFormKey((key) => key + 1);
      await refresh();
    }
    setBusy(false);
  }

  return (
    <main className="container workspace">
      <aside className="workspace-sidebar">
        <h3>
          {data.role === "cbt"
            ? "CBT workspace"
            : data.role === "company"
              ? "Company workspace"
              : "My TravelogueX Partnerships"}
        </h3>
        <p>{data.profile.display_name || "Your member account"}</p>
        {[
          { id: "overview", label: "Overview", icon: Sprout },
          ...(business
            ? [{ id: "organisation", label: "Registration & directory", icon: Building2 }]
            : [{ id: "profile", label: "Registration & directory", icon: UserRound }]),
          { id: "saved", label: "Saved profiles", icon: Bookmark },
          ...(business
            ? [{ id: "opportunities", label: "My opportunities", icon: Handshake }]
            : []),
          { id: "privacy", label: "Privacy & my data", icon: Lock },
        ].map((item) => (
          <Button
            key={item.id}
            variant={tab === item.id ? "secondary" : "ghost"}
            onClick={() => setTab(item.id)}
          >
            <item.icon />
            {item.label}
          </Button>
        ))}
        <Button variant="ghost" asChild>
          <Link to="/partnerships/passport">
            <Award />
            My digital passport
          </Link>
        </Button>
        <Button variant="ghost" asChild>
          <Link to="/partnerships/agreements">
            <FileCheck />
            My agreements
          </Link>
        </Button>
        {business && (
          <Button variant="ghost" asChild>
            <Link to="/partnerships/certification-application">
              <BadgeCheck />
              GCBTAS certification
            </Link>
          </Button>
        )}
        {data.isAdmin && (
          <Button variant="ghost" asChild>
            <Link to="/partnerships/admin">
              <ShieldCheck />
              Administration
            </Link>
          </Button>
        )}
        <Button
          variant="ghost"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await clearSessionAndSignOut(
                qc,
                () => supabase.auth.signOut(),
                () => navigate({ to: "/partnerships", replace: true }),
              );
            } catch (cause) {
              toast.error(validationMessage(cause));
            } finally {
              setBusy(false);
            }
          }}
        >
          <LogOut />
          Sign out
        </Button>
      </aside>
      <section className="workspace-main">
        {needsConsent && <ConsentGate onAccepted={refresh} />}
        {!needsConsent && tab === "privacy" && <MyPrivacyPanel />}
        {!needsConsent && tab === "overview" && (
          <>
            <div className="eyebrow">DEVELOPING CBT THROUGH EQUITABLE PARTNERSHIPS</div>
            <h1>Welcome, {data.profile.display_name || "explorer"}.</h1>
            <p className="section-subtitle">
              Your registration, directory presence and connections, in one place.
            </p>
            <div className="workspace-summary">
              <div>
                <strong>{data.saves.length}</strong>
                <span>Saved profiles</span>
              </div>
              <div>
                <strong>
                  {business ? data.orgs.length : data.profile.directory_published ? 1 : 0}
                </strong>
                <span>{business ? "Organisation profiles" : "Public profile"}</span>
              </div>
              <div>
                <strong>{data.opps.length}</strong>
                <span>Published opportunities</span>
              </div>
            </div>
            {business && (
              <div className="notice-panel">
                <BadgeCheck />
                <div>
                  <p>
                    <strong>
                      {data.role === "cbt"
                        ? "GCBTAS certification for your CBT enterprise"
                        : "Certification for private tourism companies (adjusted GCBTAS)"}
                    </strong>
                  </p>
                  <p>
                    {data.role === "cbt"
                      ? "Complete the GCBTAS certification form — 21 classification standards, 50 rating dimensions and 25 core principles — and submit it for independent review."
                      : "Score your practice in each partnership mechanism you use with CBT enterprises against GCBTAS, then submit it for independent review."}
                  </p>
                  <Button className="mt-3 h-auto whitespace-normal py-2 text-center" asChild>
                    <Link to="/partnerships/certification-application">
                      {data.role === "cbt"
                        ? "Open the GCBTAS certification form"
                        : "Open the certification form for private tourism companies"}
                    </Link>
                  </Button>
                </div>
              </div>
            )}
            <h2>Your next connection</h2>
            <div className="flex flex-wrap gap-3">
              <Button asChild>
                <Link
                  to={
                    data.role === "company"
                      ? "/partnerships/companies"
                      : data.role === "individual"
                        ? "/partnerships/individuals"
                        : "/partnerships/explore"
                  }
                >
                  Explore your directory
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link to="/partnerships/opportunities">Find partnerships</Link>
              </Button>
              <Button variant="outline" asChild>
                <Link to="/partnerships/community">Join the community</Link>
              </Button>
              <Button variant="outline" asChild>
                <Link to="/partnerships/learning">Learn</Link>
              </Button>
              <Button variant="outline" asChild>
                <Link to="/partnerships/events">Events</Link>
              </Button>
              <Button
                variant="outline"
                onClick={() => setTab(business ? "organisation" : "profile")}
              >
                Review my registration
              </Button>
            </div>
            <p className="section-subtitle mt-8">
              Free membership · Registration does not imply independent verification.
            </p>
          </>
        )}

        {!needsConsent && tab === "profile" && !business && (
          <>
            <div className="eyebrow">INDIVIDUAL MEMBER REGISTRATION</div>
            <h2>Your profile and directory preferences</h2>
            <p className="section-subtitle form-intro">
              Complete your interests and choose whether to appear publicly. Your account email is
              never shown.
            </p>
            <form className="form-stack registration-form" onSubmit={saveProfile}>
              <RegistrationFields
                type="individual"
                values={data.profile}
              />
              <Button type="submit" disabled={busy}>
                {busy ? "Saving…" : "Save individual registration"}
              </Button>
            </form>
          </>
        )}

        {!needsConsent && tab === "saved" && (
          <>
            <h2>My saved organisations</h2>
            {data.saves.length ? (
              <div className="grid gap-4">
                {data.saves.map((save) => (
                  <div key={save.organisation_id} className="opportunity-card">
                    <h3>{save.organisation?.name ?? "No longer in the directory"}</h3>
                    <p>{save.organisation?.country}</p>
                    <Button
                      variant="outline"
                      onClick={async () => {
                        await supabase
                          .from("saved_organisations")
                          .delete()
                          .eq("user_id", data.user.id)
                          .eq("organisation_id", save.organisation_id);
                        await refresh();
                      }}
                    >
                      Remove from saved
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <Bookmark />
                <h3>Your collection starts here</h3>
                <p>Save a published CBT enterprise or tourism company from the directories.</p>
                <Button asChild>
                  <Link to="/partnerships/explore">Explore CBT</Link>
                </Button>
              </div>
            )}
          </>
        )}

        {!needsConsent && tab === "organisation" && business && (
          <>
            <div className="eyebrow">
              {data.role === "cbt" ? "CBT ENTERPRISE REGISTRATION" : "TOURISM COMPANY REGISTRATION"}
            </div>
            <h2>
              {data.role === "cbt"
                ? "Community enterprise and ownership details"
                : "Company, services and market details"}
            </h2>
            <p className="section-subtitle form-intro">
              Required details help others understand your organisation. Contact information remains
              private.
            </p>
            <form className="form-stack registration-form" onSubmit={saveOrg}>
              <RegistrationFields
                key={org?.id ?? organisationType}
                type={organisationType}
                values={org ?? { contact_email: data.user.email ?? "" }}
              />
              <Button type="submit" disabled={busy}>
                {busy ? "Saving…" : "Save organisation registration"}
              </Button>
            </form>
          </>
        )}

        {!needsConsent && tab === "opportunities" && business && (
          <>
            <h2>Publish a partnership opportunity</h2>
            {!org?.published && (
              <div className="notice-panel">
                <Building2 />
                <div>
                  <p>
                    <strong>Your offers are not public yet.</strong> They show in the exchange once
                    your organisation is in the public directory. Open your registration, tick the
                    box to publish it and save.
                  </p>
                  <Button className="mt-3" onClick={() => setTab("organisation")}>
                    Open my registration
                  </Button>
                </div>
              </div>
            )}
            {org?.admin_hidden && (
              <p className="form-error" role="status">
                Our team has taken your organisation out of the public pages. Contact support from
                your TravelogueX dashboard to sort it out.
              </p>
            )}
            <form className="form-stack max-w-xl" onSubmit={publish} key={opportunityFormKey}>
              <label>
                Opportunity title
                <input className="field" name="title" required maxLength={160} />
              </label>
              <LocationFormFields
                defaultCountry={org?.country || data.profile.country}
                defaultLocation={org?.location || data.profile.location}
              />
              <MechanismPicker />
              <label>
                Your offer or need
                <textarea className="field" name="description" rows={4} required maxLength={1600} />
              </label>
              <Button type="submit" disabled={busy}>
                Publish opportunity
              </Button>
            </form>
            <h2 className="mt-10">Your published opportunities</h2>
            {data.opps.map((opportunity) => (
              <div className="opportunity-card mb-4" key={opportunity.id}>
                <h3>{opportunity.title}</h3>
                <p className="privacy-note">
                  {opportunity.location ? `${opportunity.location}, ` : ""}
                  {opportunity.country}
                </p>
                <p>{opportunity.description}</p>
                <MechanismSummary
                  mechanism={opportunity.mechanism}
                  custom={parseStoredMechanisms(opportunity.custom_mechanisms)}
                />
                {data.incoming
                  .filter((interest) => interest.opportunity_id === opportunity.id)
                  .map((interest) => (
                    <div key={interest.created_at} className="mb-4 border-t border-border pt-4">
                      <span className="pill">Expression of interest · {interest.status}</span>
                      <p className="mt-3">
                        <strong>{contactName(interest.user_id)}</strong>
                      </p>
                      <p className="mt-3">{interest.note}</p>
                    </div>
                  ))}
                <div className="card-actions">
                  {data.incoming.some((interest) => interest.opportunity_id === opportunity.id) && (
                    <Button asChild>
                      <Link to="/partnerships/agreements">Answer interest</Link>
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    onClick={async () => {
                      if (!window.confirm("Remove this offer? Interest in it is removed too.")) return;
                      const { error } = await supabase
                        .from("opportunities")
                        .delete()
                        .eq("id", opportunity.id);
                      if (error) toast.error(error.message);
                      await refresh();
                    }}
                  >
                    Remove opportunity
                  </Button>
                </div>
              </div>
            ))}
          </>
        )}
      </section>
    </main>
  );
}
