import { describe, it, expect } from "vitest";
import {
  cbtRegistrationSchema,
  companyRegistrationSchema,
  individualRegistrationSchema,
  isMembershipType,
  companyCategories,
  mechanisms,
  validateOrganisationRegistration,
} from "@/companion/lib/partnerships/platform";

const organisation = {
  name: "Example organisation",
  legal_name: "Example organisation Ltd",
  registration_number: "REG-123",
  founded_year: "2020",
  contact_name: "A Member",
  contact_email: "member@example.com",
  phone: "+27 21 000 0000",
  country: "South Africa",
  location: "Cape Town",
  description: "A detailed description of the organisation and its work.",
  services: ["Local guiding"],
  languages: ["English"],
  partnership_goals: "Develop transparent commercial partnerships.",
  website: "https://example.com",
  certifications: "",
  benefit_sharing: "Benefits are shared under documented community rules.",
  consent_process: "Free, prior and informed consent is documented and revisited.",
  cultural_safeguards: "The community controls cultural representation and sacred material.",
  environmental_practices: "Local environmental limits and monitoring guide operations.",
  evidence_links: ["https://example.com/evidence"],
  published: false,
};

describe("Platform membership rules", () => {
  it("does not allow selecting an administrator membership", () => {
    expect(isMembershipType("admin")).toBe(false);
    expect(isMembershipType("cbt")).toBe(true);
    expect(isMembershipType("company")).toBe(true);
    expect(isMembershipType("individual")).toBe(true);
  });
  it("supports at least 25 private company categories", () => {
    expect(companyCategories.length).toBeGreaterThanOrEqual(25);
  });
  it("offers at least 15 partnership mechanisms", () => {
    expect(mechanisms.length).toBeGreaterThanOrEqual(15);
  });
  it("requires CBT community ownership, participation and capacity details", () => {
    const valid = {
      ...organisation,
      kind: "cbt",
      category: "Community tour operator",
      community_name: "Example community",
      ownership: "Community owned with elected representatives.",
      ownership_model: "Cooperative",
      gcbtas_tier: "A",
      community_ownership_percent: 100,
      decision_authority: "Community members hold final approval and veto authority.",
      capacity: "20 guests",
      community_benefit: "Members participate in operations and decisions.",
    };
    expect(cbtRegistrationSchema.safeParse(valid).success).toBe(true);
    expect(cbtRegistrationSchema.safeParse({ ...valid, ownership: "" }).success).toBe(false);
    expect(cbtRegistrationSchema.safeParse({ ...valid, community_benefit: "" }).success).toBe(
      false,
    );
    expect(cbtRegistrationSchema.safeParse({ ...valid, capacity: "" }).success).toBe(false);
    expect(() =>
      validateOrganisationRegistration({
        ...valid,
        gcbtas_tier: "B",
        community_ownership_percent: 50,
      }),
    ).toThrow("at least 51%");
    const tierB = validateOrganisationRegistration({
      ...valid,
      gcbtas_tier: "B",
      community_ownership_percent: 51,
    });
    expect(tierB.kind === "cbt" ? tierB.community_ownership_percent : 0).toBe(51);
  });
  it("requires tourism company size and markets instead of CBT ownership fields", () => {
    const valid = {
      ...organisation,
      kind: "company",
      category: "Tour operator",
      company_size: "11–50",
      markets: ["Africa", "Europe"],
      partner_commitment: "Protect community autonomy, nonexclusivity and shared value.",
      local_procurement: "Prioritise local suppliers and community employment.",
      fair_employment: "Document fair pay, training and advancement opportunities.",
    };
    expect(companyRegistrationSchema.safeParse(valid).success).toBe(true);
    expect(companyRegistrationSchema.safeParse({ ...valid, company_size: "" }).success).toBe(false);
    expect(companyRegistrationSchema.safeParse({ ...valid, markets: [] }).success).toBe(false);
    expect(companyRegistrationSchema.safeParse({ ...valid, partner_commitment: "" }).success).toBe(
      false,
    );
    expect(companyRegistrationSchema.safeParse({ ...valid, consent_process: "" }).success).toBe(
      false,
    );
  });
  it("requires individual biography, interests and languages while keeping directory listing optional", () => {
    const valid = {
      kind: "individual",
      display_name: "A Member",
      country: "South Africa",
      location: "Cape Town",
      bio: "Interested in community tourism and fair partnerships.",
      interests: ["Culture"],
      languages: ["English"],
      travel_style: "Independent travel",
      website: "",
      directory_published: false,
    };
    expect(individualRegistrationSchema.safeParse(valid).success).toBe(true);
    expect(individualRegistrationSchema.safeParse({ ...valid, bio: "" }).success).toBe(false);
    expect(individualRegistrationSchema.safeParse({ ...valid, interests: [] }).success).toBe(false);
    expect(individualRegistrationSchema.safeParse({ ...valid, languages: [] }).success).toBe(false);
  });
});
