import { createFileRoute, Link } from "@/companion/router";
import { isCurrentPlacement } from "@/companion/lib/partnerships/revenue";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Handshake, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getPublicDirectory } from "@/companion/lib/partnerships/platform.functions";
import { pageHead, splitChoice } from "@/companion/lib/partnerships/platform";
import { mechanisms, parseStoredMechanisms } from "@/companion/lib/partnerships/mechanisms";
import { MechanismGuide, MechanismSummary } from "@/companion/components/partnerships/mechanisms";
import { supabase } from "@/integrations/supabase/client";
import { useMemberGate } from "@/companion/lib/partnerships/member-gate";
import { LocationFilterFields } from "@/companion/components/partnerships/location-fields";
import { matchesLocation } from "@/companion/lib/partnerships/locations";

const options = queryOptions({
  queryKey: ["public-directory"],
  queryFn: () => getPublicDirectory(),
});
export const Route = createFileRoute("/partnerships/opportunities")({
  head: () =>
    pageHead(
      "Partnership exchange",
      "Find commercial opportunities, shared resources and fair partnerships with community tourism enterprises by country and city or town.",
    ),
  loader: ({ context }) => context.queryClient.ensureQueryData(options),
  component: Opportunities,
});
function Opportunities() {
  const { data } = useSuspenseQuery(options);
  const [search, setSearch] = useState("");
  const [mechanism, setMechanism] = useState("");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const memberGate = useMemberGate();
  async function express(id: string) {
    if (await memberGate("express interest")) setSelected(id);
  }
  async function send(e: React.FormEvent) {
    e.preventDefault();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || !selected) return;
    const { error } = await supabase
      .from("expressions_of_interest")
      .insert({ opportunity_id: selected, user_id: user.id, note });
    if (error)
      toast.error(error.code === "23505" ? "You have already expressed interest." : error.message);
    else {
      toast.success("Your interest has been sent. You will get a notification when they answer.");
      setSelected(null);
      setNote("");
    }
  }
  const rows = data.opportunities.filter(
    (o) =>
      (!mechanism ||
        (mechanism === "__other"
          ? splitChoice(o.mechanism).some((name) => !mechanisms.includes(name))
          : splitChoice(o.mechanism).includes(mechanism))) &&
      matchesLocation(o.country, o.location, country, city) &&
      `${o.title} ${o.description} ${o.country} ${o.location} ${o.mechanism} ${parseStoredMechanisms(
        o.custom_mechanisms,
      )
        .map((m) => m.explanation)
        .join(" ")}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  // Paid "Featured" offers are labelled and listed first; the rest keep their normal order.
  rows.sort(
    (a, b) =>
      Number(isCurrentPlacement(b.featured_until)) - Number(isCurrentPlacement(a.featured_until)),
  );
  const ownMechanisms = [
    ...new Set(
      data.opportunities
        .flatMap((o) => splitChoice(o.mechanism))
        .filter((name) => !mechanisms.includes(name)),
    ),
  ].sort();
  return (
    <main className="container section">
      <div className="page-intro">
        <div className="eyebrow">BUILD SOMETHING TOGETHER</div>
        <h1 className="page-title">The partnership exchange</h1>
        <p>
          Discover commercial needs, expertise and opportunities. Every connection starts with
          mutual value and respect for community ownership.
        </p>
      </div>
      <div className="filters">
        <label className="search-field">
          <Search size={17} />
          <input
            aria-label="Search opportunities"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search opportunities or places…"
          />
        </label>
        <select
          className="field"
          aria-label="Partnership mechanism"
          value={mechanism}
          onChange={(e) => setMechanism(e.target.value)}
        >
          <option value="">All mechanisms</option>
          {mechanisms.map((m) => (
            <option key={m}>{m}</option>
          ))}
          <option value="__other">Any member-defined (Other) mechanism</option>
          {ownMechanisms.map((m) => (
            <option key={m} value={m}>
              Other: {m}
            </option>
          ))}
        </select>
        <LocationFilterFields
          country={country}
          location={city}
          onCountryChange={setCountry}
          onLocationChange={setCity}
        />
        {(country || city) && (
          <Button
            variant="ghost"
            onClick={() => {
              setCountry("");
              setCity("");
            }}
          >
            Clear place filters
          </Button>
        )}
        <Button asChild>
          <Link to="/partnerships/dashboard" search={{ tab: "opportunities" }}>
            Publish an opportunity</Link>
        </Button>
      </div>
      {rows.length ? (
        <div className="grid gap-5">
          {rows.map((o) => (
            <article className="opportunity-card" key={o.id}>
              <div className="tag-list">
                {isCurrentPlacement(o.featured_until) && (
                  <span className="pill premium-pill">Featured · paid</span>
                )}
                <span className="pill">
                  {o.location ? `${o.location}, ` : ""}
                  {o.country}
                </span>
              </div>
              <h3>{o.title}</h3>
              <p className="privacy-note">
                Offered by {o.organisation_name} ·{" "}
                {o.organisation_kind === "cbt" ? "CBT enterprise" : "Tourism company"}
              </p>
              <p>{o.description}</p>
              <MechanismSummary
                mechanism={o.mechanism}
                custom={parseStoredMechanisms(o.custom_mechanisms)}
              />
              {o.mine ? (
                <Button variant="outline" asChild>
                  <Link to="/partnerships/dashboard" search={{ tab: "opportunities" }}>
                    This is your offer. See who is interested
                  </Link>
                </Button>
              ) : (
                <Button onClick={() => express(o.id)}>Express interest</Button>
              )}
              {selected === o.id && (
                  <form className="form-stack mt-5" onSubmit={send}>
                    <label>
                      Your message
                      <textarea
                        className="field"
                        required
                        rows={3}
                        minLength={10}
                        maxLength={2000}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                      />
                    </label>
                    <Button type="submit">Send interest</Button>
                  </form>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <Handshake size={32} />
          <h3>
            {data.opportunities.length
              ? "No matching opportunities"
              : "The next opportunity could be yours"}
          </h3>
          <p>Registered CBT businesses and tourism companies can publish their needs and offers.</p>
          <Button asChild>
            <Link to="/partnerships/auth" search={{ mode: "register", type: "company" }}>
              Join the partnership network
            </Link>
          </Button>
        </div>
      )}
      <section className="content-section">
        <div className="section-heading">
          <h2>Partnership mechanisms explained</h2>
        </div>
        <MechanismGuide />
      </section>
      <p className="section-subtitle mt-8">
        Opportunities are member-published, not independently verified. Negotiate transparent terms;
        no automatic exclusivity applies. Active agreements include a{" "}
        <Link to="/partnerships/agreements" className="text-primary">
          fairness and CBT-goal fit score with reasons
        </Link>
        , separate from{" "}
        <Link to="/partnerships/certification" className="text-primary">
          certification
        </Link>
        .
      </p>
    </main>
  );
}
