import { useState } from "react";
import { Link } from "@/companion/router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { BellPlus, Bookmark, Building2, Compass, MapPin, Search, Sprout } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getPublicDirectory } from "@/companion/lib/partnerships/platform.functions";
import { supabase } from "@/integrations/supabase/client";
import { useMemberGate } from "@/companion/lib/partnerships/member-gate";
import {
  cbtCategories,
  cbtServiceOptions,
  companyCategories,
  companyServiceOptions,
  companySizes,
  interestOptions,
  languageOptions,
  marketOptions,
  splitChoice,
  travelStyles,
  type MembershipType,
} from "@/companion/lib/partnerships/platform";
import { certificationLevels } from "@/companion/lib/partnerships/gcbtas";
import { followOrganisation } from "@/companion/lib/partnerships/ecosystem.functions";
import { LocationFilterFields } from "@/companion/components/partnerships/location-fields";
import { matchesLocation } from "@/companion/lib/partnerships/locations";

export const directoryOptions = queryOptions({
  queryKey: ["public-directory"],
  queryFn: () => getPublicDirectory(),
});

const content = {
  cbt: {
    eyebrow: "COMMUNITY-LED. GLOBALLY CONNECTED.",
    title: "CBT enterprise directory",
    description:
      "Search community tourism enterprises by place, category, ownership and services. These are member-published profiles, not travel bookings.",
    search: "Search enterprises, communities or services…",
    empty: "Published CBT enterprise profiles will appear here.",
    cta: "Register a CBT enterprise",
  },
  company: {
    eyebrow: "COMMERCIAL PARTNERS. SHARED OPPORTUNITIES.",
    title: "Tourism company directory",
    description:
      "Find tourism companies by destination, specialism, services and markets. Discover potential partners across the tourism value chain.",
    search: "Search companies, services or markets…",
    empty: "Published tourism company profiles will appear here.",
    cta: "Register a tourism company",
  },
  individual: {
    eyebrow: "CURIOUS PEOPLE. SHARED INTERESTS.",
    title: "Individual member directory",
    description:
      "Discover individual members who have chosen to publish a profile. Search by interests, languages and travel or participation style.",
    search: "Search members, interests or places…",
    empty: "Opted-in individual member profiles will appear here.",
    cta: "Register as an individual",
  },
} as const;

export function DirectoryBrowser({ kind }: { kind: MembershipType }) {
  const { data } = useSuspenseQuery(directoryOptions);
  const [search, setSearch] = useState("");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [category, setCategory] = useState("");
  const [secondary, setSecondary] = useState("");
  const [tertiary, setTertiary] = useState("");
  const [recognition, setRecognition] = useState("");
  const [size, setSize] = useState("");
  const [detail, setDetail] = useState<string | null>(null);
  const memberGate = useMemberGate();
  const copy = content[kind];
  const organisations = data.organisations.filter((organisation) => organisation.kind === kind);
  // Filters always offer the complete registration lists, plus any member-added "Other" answers found in published profiles.
  const withData = (base: readonly string[], values: string[]) => [
    ...base,
    ...[...new Set(values)].filter((value) => value && !base.includes(value)).sort(),
  ];
  const categories =
    kind === "individual"
      ? withData(
          interestOptions,
          data.individuals.flatMap((row) => row.interests),
        )
      : withData(
          kind === "cbt" ? cbtCategories : companyCategories,
          organisations.flatMap((row) => splitChoice(row.category)),
        );
  const secondaryOptions =
    kind === "individual"
      ? withData(
          languageOptions,
          data.individuals.flatMap((row) => row.languages),
        )
      : withData(
          kind === "cbt" ? cbtServiceOptions : companyServiceOptions,
          organisations.flatMap((row) => row.services),
        );
  // Third filter: travel style for individuals, markets for companies, working languages for CBT enterprises.
  const tertiaryValues = (row: {
    travel_style?: string | null;
    markets?: string[];
    languages?: string[];
  }) =>
    kind === "individual"
      ? splitChoice(row.travel_style)
      : kind === "company"
        ? (row.markets ?? [])
        : (row.languages ?? []);
  const tertiaryOptions = withData(
    kind === "individual" ? travelStyles : kind === "company" ? marketOptions : languageOptions,
    (kind === "individual" ? data.individuals : organisations).flatMap(tertiaryValues),
  );
  const sizeOptions = withData(
    companySizes,
    organisations.flatMap((row) => splitChoice(row.company_size)),
  );
  const levelOptions =
    kind === "cbt"
      ? certificationLevels.map((level) => level.level)
      : ["Developing CBT Partner", "Strong CBT Partner", "Leading CBT Partner"];
  const matchesRecognition = (row: {
    certification_level?: string | null;
    verification_status?: string | null;
    premium_listing?: boolean | null;
  }) => {
    if (!recognition) return true;
    if (recognition === "certified") return Boolean(row.certification_level);
    if (recognition === "uncertified") return !row.certification_level;
    if (recognition === "verified") return row.verification_status === "verified";
    if (recognition === "registered") return row.verification_status !== "verified";
    if (recognition === "premium") return Boolean(row.premium_listing);
    return row.certification_level === recognition;
  };
  const tertiaryLabel =
    kind === "individual" ? "travel style" : kind === "company" ? "market" : "language";
  const term = search.trim().toLowerCase();
  const filteredOrganisations = organisations.filter((row) => {
    const haystack = [
      row.name,
      row.country,
      row.location,
      row.category,
      row.description,
      row.ownership,
      row.partnership_goals,
      row.community_name,
      row.ownership_model,
      row.company_size,
      ...row.services,
      ...row.markets,
      ...row.languages,
    ]
      .join(" ")
      .toLowerCase();
    return (
      (!term || haystack.includes(term)) &&
      matchesLocation(row.country, row.location, country, city) &&
      (!category || splitChoice(row.category).includes(category)) &&
      (!secondary || row.services.includes(secondary)) &&
      (!tertiary || tertiaryValues(row).includes(tertiary)) &&
      matchesRecognition(row) &&
      (!size || splitChoice(row.company_size).includes(size))
    );
  });
  const filteredIndividuals = data.individuals.filter((row) => {
    const haystack = [
      row.display_name,
      row.country,
      row.location,
      row.bio,
      row.travel_style,
      ...row.interests,
      ...row.languages,
    ]
      .join(" ")
      .toLowerCase();
    return (
      kind === "individual" &&
      (!term || haystack.includes(term)) &&
      matchesLocation(row.country, row.location, country, city) &&
      (!category || row.interests.includes(category)) &&
      (!secondary || row.languages.includes(secondary)) &&
      (!tertiary || tertiaryValues(row).includes(tertiary))
    );
  });
  const premium =
    kind === "company" ? filteredOrganisations.filter((row) => row.premium_listing) : [];
  const count = kind === "individual" ? filteredIndividuals.length : filteredOrganisations.length;

  async function save(id: string, name: string) {
    if (!(await memberGate("save this profile"))) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase
      .from("saved_organisations")
      .upsert({ user_id: user.id, organisation_id: id }, { ignoreDuplicates: true });
    if (error) toast.error(error.message);
    else toast.success(`${name} saved to your dashboard`);
  }
  async function follow(id: string, name: string) {
    if (!(await memberGate("follow this profile"))) return;
    try {
      await followOrganisation({ data: { organisation_id: id, follow: true } });
      toast.success(`${name} followed — your passport is updated`);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Unable to follow this profile");
    }
  }

  return (
    <main className="container section">
      <div className="page-intro">
        <div className="eyebrow">{copy.eyebrow}</div>
        <h1 className="page-title">{copy.title}</h1>
        <p>{copy.description}</p>
      </div>
      <nav className="directory-switcher" aria-label="Member directories">
        <Button asChild variant={kind === "cbt" ? "default" : "outline"}>
          <Link to="/partnerships/explore">
            <Sprout />
            CBT enterprises
          </Link>
        </Button>
        <Button asChild variant={kind === "company" ? "default" : "outline"}>
          <Link to="/partnerships/companies">
            <Building2 />
            Tourism companies
          </Link>
        </Button>
        <Button asChild variant={kind === "individual" ? "default" : "outline"}>
          <Link to="/partnerships/individuals">
            <Compass />
            Individuals
          </Link>
        </Button>
      </nav>
      <div className="filters directory-filters">
        <label className="search-field">
          <Search size={17} />
          <input
            aria-label={`Search ${copy.title}`}
            placeholder={copy.search}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <LocationFilterFields
          country={country}
          location={city}
          onCountryChange={setCountry}
          onLocationChange={setCity}
        />
        <select
          className="field"
          aria-label={kind === "individual" ? "Filter by interest" : "Filter by category"}
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          <option value="">{kind === "individual" ? "All interests" : "All categories"}</option>
          {categories.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
        <select
          className="field"
          aria-label={kind === "individual" ? "Filter by language" : "Filter by service"}
          value={secondary}
          onChange={(event) => setSecondary(event.target.value)}
        >
          <option value="">{kind === "individual" ? "All languages" : "All services"}</option>
          {secondaryOptions.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
        <select
          className="field"
          aria-label={`Filter by ${tertiaryLabel}`}
          value={tertiary}
          onChange={(event) => setTertiary(event.target.value)}
        >
          <option value="">
            {kind === "individual"
              ? "All travel styles"
              : kind === "company"
                ? "All markets"
                : "All languages"}
          </option>
          {tertiaryOptions.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
        {kind === "company" && (
          <select
            className="field"
            aria-label="Filter by company size"
            value={size}
            onChange={(event) => setSize(event.target.value)}
          >
            <option value="">All company sizes</option>
            {sizeOptions.map((value) => (
              <option key={value} value={value}>
                {value} {value.includes("–") || value.includes("+") ? "staff" : ""}
              </option>
            ))}
          </select>
        )}
        {kind !== "individual" && (
          <select
            className="field"
            aria-label="Filter by certification"
            value={recognition}
            onChange={(event) => setRecognition(event.target.value)}
          >
            <option value="">All recognition states</option>
            <option value="certified">Any current certification</option>
            {levelOptions.map((level) => (
              <option key={level} value={level}>
                Certified: {level}
              </option>
            ))}
            <option value="uncertified">Not currently certified</option>
            <option value="verified">Verified profile</option>
            <option value="registered">Registered — not yet verified</option>
            {kind === "company" && <option value="premium">Premium listings only</option>}
          </select>
        )}
        {(search ||
          country ||
          city ||
          category ||
          secondary ||
          tertiary ||
          recognition ||
          size) && (
          <Button
            variant="ghost"
            onClick={() => {
              setSearch("");
              setCountry("");
              setCity("");
              setCategory("");
              setSecondary("");
              setTertiary("");
              setRecognition("");
              setSize("");
            }}
          >
            Clear filters
          </Button>
        )}
      </div>
      {kind === "company" && premium.length > 0 && (
        <section className="premium-row" aria-label="Premium company listings">
          <div className="eyebrow">PREMIUM LISTINGS · PAID PLACEMENT</div>
          <p className="privacy-note">
            Companies pay for this row. It does not change the ordinary results below, verification
            or certification.
          </p>
          <div className="swipe-row premium-grid">
            {premium.map((organisation) => (
              <article className="member-card" key={organisation.id}>
                <span className="pill premium-pill">Premium listing</span>
                <h3>{organisation.name}</h3>
                <div className="destination-meta">
                  <MapPin />
                  {organisation.country}
                  {organisation.location ? ` · ${organisation.location}` : ""}
                </div>
                <p>{splitChoice(organisation.category).join(", ")}</p>
              </article>
            ))}
          </div>
        </section>
      )}
      <p className="results-count" aria-live="polite">
        {count} {count === 1 ? "profile" : "profiles"} found
      </p>

      {kind === "individual" ? (
        filteredIndividuals.length ? (
          <div className="discovery-grid">
            {filteredIndividuals.map((person) => (
              <article className="member-card directory-card" key={person.id}>
                <Compass className="member-icon" />
                <div className="destination-meta">
                  <MapPin />
                  {person.country} · {person.location}
                </div>
                <h3>{person.display_name}</h3>
                <span className="pill">Opted-in member profile</span>
                <p className="mt-4">{person.bio}</p>
                <div className="tag-list">
                  {person.interests.map((interest) => (
                    <span className="pill" key={interest}>
                      {interest}
                    </span>
                  ))}
                </div>
                <div className="card-actions">
                  <Button
                    variant="outline"
                    onClick={() => setDetail(detail === person.id ? null : person.id)}
                  >
                    {detail === person.id ? "Hide details" : "View profile"}
                  </Button>
                </div>
                {detail === person.id && (
                  <div className="profile-details">
                    <p>
                      <strong>Style:</strong> {person.travel_style}
                    </p>
                    <p>
                      <strong>Languages:</strong> {person.languages.join(", ")}
                    </p>
                    {person.website && (
                      <Button asChild variant="link">
                        <a href={person.website} target="_blank" rel="noopener noreferrer">
                          Visit member website
                        </a>
                      </Button>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <DirectoryEmpty kind={kind} hasRows={data.individuals.length > 0} />
        )
      ) : filteredOrganisations.length ? (
        <div className="discovery-grid">
          {filteredOrganisations.map((organisation) => (
            <article className="member-card directory-card" key={organisation.id}>
              {kind === "cbt" ? (
                <Sprout className="member-icon" />
              ) : (
                <Building2 className="member-icon" />
              )}
              <div className="destination-meta">
                <MapPin />
                {organisation.country} · {organisation.location}
              </div>
              <h3>{organisation.name}</h3>
              <div className="tag-list">
                {splitChoice(organisation.category).map((value) => (
                  <span className="pill" key={value}>
                    {value}
                  </span>
                ))}
                {organisation.premium_listing && (
                  <span className="pill premium-pill">Premium listing</span>
                )}
                <span className="pill">
                  {organisation.verification_status === "verified"
                    ? "Verified profile"
                    : "Registered — not independently verified"}
                </span>
                {organisation.certification_level && (
                  <span className="pill certification-pill">
                    {organisation.certification_track === "cbt"
                      ? "GCBTAS certified"
                      : "Certified for private tourism companies (adjusted GCBTAS)"}{" "}
                    · {organisation.certification_level} · {organisation.certification_score}%
                  </span>
                )}
              </div>
              <p className="mt-4">{organisation.description}</p>
              <div className="tag-list">
                {organisation.services.slice(0, 4).map((service) => (
                  <span className="pill" key={service}>
                    {service}
                  </span>
                ))}
              </div>
              <div className="card-actions">
                <Button
                  variant="outline"
                  onClick={() => setDetail(detail === organisation.id ? null : organisation.id)}
                >
                  {detail === organisation.id ? "Hide details" : "View profile"}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Save ${organisation.name}`}
                  onClick={() => save(organisation.id, organisation.name)}
                >
                  <Bookmark />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Follow ${organisation.name}`}
                  onClick={() => follow(organisation.id, organisation.name)}
                >
                  <BellPlus />
                </Button>
              </div>
              {detail === organisation.id && (
                <div className="profile-details">
                  {kind === "cbt" && (
                    <>
                      <p>
                        <strong>Community:</strong> {organisation.community_name}
                      </p>
                      <p>
                        <strong>Ownership:</strong> {organisation.ownership}
                      </p>
                      <p>
                        <strong>Ownership model:</strong>{" "}
                        {organisation.ownership_model || "Not supplied"}
                      </p>
                      <p>
                        <strong>Self-declared tier:</strong>{" "}
                        {organisation.gcbtas_tier || "Not supplied"}
                        {organisation.gcbtas_tier === "B" ? " (CBT-P)" : ""}
                      </p>
                      <p>
                        <strong>Community ownership:</strong>{" "}
                        {organisation.community_ownership_percent ?? "Not supplied"}
                        {organisation.community_ownership_percent !== null ? "%" : ""}
                      </p>
                      <p>
                        <strong>Decision authority:</strong> {organisation.decision_authority}
                      </p>
                      <p>
                        <strong>Capacity:</strong> {organisation.capacity}
                      </p>
                    </>
                  )}
                  {kind === "company" && (
                    <>
                      <p>
                        <strong>Company size:</strong> {organisation.company_size}
                      </p>
                      <p>
                        <strong>Markets:</strong> {organisation.markets.join(", ")}
                      </p>
                      <p>
                        <strong>CBT partnership commitment:</strong>{" "}
                        {organisation.partner_commitment}
                      </p>
                      <p>
                        <strong>Local procurement:</strong> {organisation.local_procurement}
                      </p>
                      <p>
                        <strong>Fair employment:</strong> {organisation.fair_employment}
                      </p>
                    </>
                  )}
                  <p>
                    <strong>Benefit sharing:</strong> {organisation.benefit_sharing}
                  </p>
                  <p>
                    <strong>Community consent:</strong> {organisation.consent_process}
                  </p>
                  <p>
                    <strong>Cultural safeguards:</strong> {organisation.cultural_safeguards}
                  </p>
                  <p>
                    <strong>Environmental practices:</strong> {organisation.environmental_practices}
                  </p>
                  {organisation.certification_level && (
                    <p>
                      <strong>Current certification:</strong> {organisation.certification_level} ·{" "}
                      {organisation.certification_score}% · valid until{" "}
                      {organisation.certification_valid_until}
                    </p>
                  )}
                  <p>
                    <strong>Languages:</strong> {organisation.languages.join(", ")}
                  </p>
                  <p>
                    <strong>Partnership goals:</strong> {organisation.partnership_goals}
                  </p>
                  {organisation.website && (
                    <Button asChild variant="link">
                      <a href={organisation.website} target="_blank" rel="noopener noreferrer">
                        Visit external website
                      </a>
                    </Button>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <DirectoryEmpty kind={kind} hasRows={organisations.length > 0} />
      )}
    </main>
  );
}

function DirectoryEmpty({ kind, hasRows }: { kind: MembershipType; hasRows: boolean }) {
  const copy = content[kind];
  return (
    <div className="empty-state">
      {kind === "cbt" ? (
        <Sprout size={32} />
      ) : kind === "company" ? (
        <Building2 size={32} />
      ) : (
        <Compass size={32} />
      )}
      <h3>{hasRows ? "No matching profiles" : "A new directory is taking shape"}</h3>
      <p>{hasRows ? "Try removing a filter or using a broader search." : copy.empty}</p>
      <Button asChild>
        <Link to="/partnerships/auth" search={{ mode: "register", type: kind }}>
          {copy.cta}
        </Link>
      </Button>
    </div>
  );
}
