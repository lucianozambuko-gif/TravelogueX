import { z } from "zod";

export const membershipTypes = ["individual", "cbt", "company"] as const;
export type MembershipType = (typeof membershipTypes)[number];
export function isMembershipType(value: string): value is MembershipType {
  return membershipTypes.some((type) => type === value);
}

export { mechanisms } from "@/companion/lib/partnerships/mechanisms";
export const cbtCategories = [
  "Community accommodation",
  "Community guesthouse",
  "Community lodge",
  "Community tour operator",
  "Community restaurant",
  "Food tourism",
  "Cultural tourism",
  "Indigenous tourism",
  "Rural tourism",
  "Village tourism",
  "Tourism association",
  "Cooperative",
  "Development organisation",
  "Community experiences",
  "Emerging project",
  "Community campsite",
  "Homestay network",
  "Eco-lodge",
  "Community conservancy",
  "Wildlife & conservation tourism",
  "Agritourism & farm stays",
  "Fishing & coastal community tourism",
  "Mountain & trekking community",
  "Township tourism",
  "Urban community tourism",
  "Heritage & historical site",
  "Arts & crafts centre",
  "Music, dance & performance",
  "Wellness & traditional healing (with consent)",
  "Community museum or cultural centre",
  "Community guiding association",
  "Adventure & outdoor activities",
  "Women-led enterprise",
  "Youth-led enterprise",
  "Social enterprise",
  "Community trust",
  "Faith & pilgrimage community",
];
export const companyCategories = [
  "Hotel or hotel group",
  "Guesthouse & B&B",
  "Resort",
  "Lodge & safari operator",
  "Restaurant",
  "Café & hospitality",
  "Tour operator",
  "Travel agency",
  "Online travel agency",
  "Transport company",
  "Car rental",
  "Airline",
  "Cruise company",
  "Tourist attraction",
  "Museum & cultural attraction",
  "Travel technology",
  "Tourism marketing",
  "Destination management",
  "Event organiser",
  "Travel insurance",
  "Tourism training",
  "Outdoor activities & equipment",
  "Payment & financial services",
  "Tourism wholesaler",
  "Tourism distribution",
  "Inbound tour operator",
  "Outbound tour operator",
  "Destination management company",
  "Adventure & expedition operator",
  "Educational & student travel",
  "MICE & business travel",
  "Volunteer travel organiser (responsible)",
  "Hostel & budget accommodation",
  "Eco-lodge & sustainable accommodation",
  "Camping & glamping",
  "Food & beverage supplier",
  "Craft & souvenir retailer",
  "Guiding & interpretation services",
  "Conservation & wildlife company",
  "Sustainability & certification services",
  "Media & travel publishing",
  "Booking & reservation platform",
  "Accessibility & inclusive travel",
  "Wellness & spa",
  "Other tourism business",
];
export const interestOptions = [
  "Culture",
  "Nature",
  "Food & traditions",
  "Community stays",
  "Indigenous experiences",
  "Rural tourism",
  "Fair partnerships",
  "Learning & research",
  "Volunteering",
  "Photography",
  "Wildlife & conservation",
  "Hiking & trekking",
  "Birdwatching",
  "Marine & coastal life",
  "Mountains & highlands",
  "Heritage & history",
  "Arts & crafts",
  "Music & dance",
  "Festivals & ceremonies",
  "Languages",
  "Traditional knowledge",
  "Agriculture & farming",
  "Cooking & cuisine",
  "Wine, coffee & tea",
  "Wellness & retreat",
  "Spiritual & pilgrimage",
  "Sustainable travel",
  "Regenerative tourism",
  "Climate & environment",
  "Social enterprise",
  "Women’s empowerment",
  "Youth development",
  "Accessible travel",
  "Slow travel",
  "Adventure travel",
  "Cycling",
  "Urban community tourism",
  "Township tourism",
  "Storytelling & writing",
  "Documentary & film",
  "Architecture & villages",
  "Archaeology",
  "Education & schools",
  "Tourism policy",
  "Business & entrepreneurship",
  "Fair trade",
  "Responsible investment",
];
export const languageOptions = [
  "English",
  "French",
  "Spanish",
  "Portuguese",
  "German",
  "Italian",
  "Dutch",
  "Arabic",
  "Swahili",
  "Hindi",
  "Mandarin",
  "Afrikaans",
  "isiZulu",
  "isiXhosa",
  "isiNdebele",
  "Sepedi",
  "Sesotho",
  "Setswana",
  "siSwati",
  "Tshivenda",
  "Xitsonga",
  "South African Sign Language",
  "Amharic",
  "Hausa",
  "Yoruba",
  "Igbo",
  "Somali",
  "Oromo",
  "Kinyarwanda",
  "Luganda",
  "Shona",
  "Chichewa",
  "Malagasy",
  "Wolof",
  "Lingala",
  "Berber / Tamazight",
  "Russian",
  "Polish",
  "Ukrainian",
  "Greek",
  "Turkish",
  "Persian / Farsi",
  "Hebrew",
  "Urdu",
  "Bengali",
  "Punjabi",
  "Tamil",
  "Telugu",
  "Marathi",
  "Nepali",
  "Sinhala",
  "Thai",
  "Vietnamese",
  "Khmer",
  "Lao",
  "Burmese",
  "Indonesian",
  "Malay",
  "Filipino / Tagalog",
  "Japanese",
  "Korean",
  "Cantonese",
  "Mongolian",
  "Quechua",
  "Aymara",
  "Guarani",
  "Maori",
  "Samoan",
  "Fijian",
  "Hawaiian",
  "Inuktitut",
  "Nahuatl",
  "Swedish",
  "Norwegian",
  "Danish",
  "Finnish",
  "Czech",
  "Hungarian",
  "Romanian",
  "Croatian / Serbian / Bosnian",
  "Albanian",
  "Georgian",
  "Armenian",
  "Kazakh",
  "Uzbek",
  "Sign language (other)",
];
export const travelStyleGroups = [
  {
    group: "Who you travel with",
    styles: [
      "Independent / solo travel",
      "Couples travel",
      "Family travel",
      "Multigenerational travel",
      "Small group travel",
      "Friends & reunion travel",
      "Educational / school groups",
      "Corporate & team travel",
    ],
  },
  {
    group: "Pace and approach",
    styles: [
      "Slow travel",
      "Immersive long stays",
      "Weekend & short breaks",
      "Road trips & overland",
      "Rail & slow transport",
      "Backpacking",
      "Digital nomad / remote work",
      "Low-carbon travel",
    ],
  },
  {
    group: "Nature and outdoors",
    styles: [
      "Nature & wildlife",
      "Hiking & trekking",
      "Birdwatching",
      "Marine & coastal",
      "Mountain & highland",
      "Desert & dryland",
      "Rainforest & jungle",
      "Cycling & bikepacking",
      "Adventure & outdoor sport",
      "Agritourism & farm stays",
    ],
  },
  {
    group: "Culture and community",
    styles: [
      "Cultural learning",
      "Indigenous-led experiences",
      "Heritage & history",
      "Food & culinary",
      "Arts, crafts & music",
      "Festivals & ceremonies (with consent)",
      "Spiritual & pilgrimage",
      "Language learning",
      "Village & rural life",
      "Urban community tourism",
    ],
  },
  {
    group: "Wellbeing and values",
    styles: [
      "Wellness & retreat",
      "Accessible travel",
      "Responsible & regenerative travel",
      "Faith-based travel",
      "Photography & storytelling (no faces without consent)",
    ],
  },
  {
    group: "Learning and professional",
    styles: [
      "Research & education",
      "Student / study abroad",
      "Skills-based volunteering",
      "Professional interest",
      "Tourism industry / trade",
      "Conference & events",
      "Policy & development work",
      "Media & journalism",
    ],
  },
] as const;
export const travelStyles: string[] = travelStyleGroups.flatMap((item) => [...item.styles]);
export const cbtServiceOptions = [
  "Community accommodation",
  "Local guiding",
  "Cultural experiences",
  "Food & dining",
  "Nature activities",
  "Crafts & products",
  "Transport & transfers",
  "Training & knowledge",
  "Homestays",
  "Camping & glamping",
  "Guided walks & hikes",
  "Village tours",
  "Heritage & history tours",
  "Storytelling & oral history",
  "Music & dance performances",
  "Cooking classes",
  "Farm & harvest experiences",
  "Fishing & boating trips",
  "Wildlife & birdwatching",
  "Conservation activities",
  "Craft workshops",
  "Art & craft sales",
  "Traditional knowledge sharing",
  "Language lessons",
  "Wellness & traditional practices (with consent)",
  "Festivals & events",
  "Educational & school programmes",
  "Volunteer & skills exchange",
  "Meeting & event venues",
  "Bicycle & equipment hire",
  "Souvenirs & local products",
  "Research hosting",
];
export const companyServiceOptions = [
  "Accommodation",
  "Tour operation",
  "Travel planning",
  "Transport",
  "Attractions & activities",
  "Marketing & distribution",
  "Technology",
  "Training & consultancy",
  "Finance & insurance",
  "Inbound tours",
  "Outbound tours",
  "Itinerary design",
  "Group & educational travel",
  "MICE & events",
  "Guiding & interpretation",
  "Booking & reservations",
  "Distribution & sales channels",
  "Digital marketing",
  "Photography & content",
  "Website & booking technology",
  "Product development",
  "Quality & safety standards",
  "Sustainability consulting",
  "Certification support",
  "Market research",
  "Capacity building & mentoring",
  "Business planning",
  "Access to finance",
  "Procurement from local suppliers",
  "Accessibility services",
  "Translation & interpreting",
  "Insurance & risk",
  "Legal & compliance support",
  "Logistics & supply",
];
export const marketOptions = [
  "Local / domestic",
  "Africa",
  "Asia",
  "Europe",
  "Middle East",
  "North America",
  "South & Central America",
  "Oceania",
  "Global / online",
  "Southern Africa",
  "East Africa",
  "West Africa",
  "North Africa",
  "Central Africa",
  "Western Europe",
  "Northern Europe",
  "Southern Europe",
  "Eastern Europe",
  "United Kingdom & Ireland",
  "East Asia",
  "South Asia",
  "South-East Asia",
  "Central Asia",
  "Gulf States",
  "Australia & New Zealand",
  "Pacific Islands",
  "Caribbean",
  "Canada",
  "United States",
  "Mexico & Central America",
  "South America",
  "Education & student market",
  "Business & MICE market",
  "Luxury market",
  "Budget & backpacker market",
  "Diaspora & heritage travellers",
];
export const companySizes = [
  "Sole trader / freelancer",
  "1–10",
  "11–50",
  "51–250",
  "251–1000",
  "1000+",
];

const requiredText = (label: string, max: number) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);
const optionalText = (max: number) => z.string().trim().max(max);
const requiredList = (label: string) =>
  z
    .array(z.string().trim().min(1).max(100))
    .min(1, `Select at least one ${label.toLowerCase()}`)
    .max(60);
const website = z
  .string()
  .trim()
  .max(500)
  .refine((value) => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return url.protocol === "https:" || url.protocol === "http:";
    } catch {
      return false;
    }
  }, "Enter a complete http:// or https:// website address");
const contactEmail = z.string().trim().email("Enter a valid contact email").max(255);
const evidenceLinks = z
  .array(website)
  .min(1, "Add at least one evidence or document link")
  .max(20)
  .refine((links) => links.every(Boolean), "Evidence links cannot be empty");
const alignmentFields = {
  benefit_sharing: requiredText("Benefit sharing", 1600),
  consent_process: requiredText("Community consent process", 1600),
  cultural_safeguards: requiredText("Cultural safeguards", 1600),
  environmental_practices: requiredText("Environmental practices", 1600),
  evidence_links: evidenceLinks,
};
const organisationBase = {
  id: z.string().uuid().optional(),
  name: requiredText("Organisation name", 160),
  legal_name: requiredText("Legal or registered name", 180),
  registration_number: requiredText("Registration or community ID", 120),
  founded_year: requiredText("Year established", 4).regex(
    /^(18|19|20)\d{2}$/,
    "Enter a four-digit year",
  ),
  contact_name: requiredText("Contact person", 140),
  contact_email: contactEmail,
  phone: requiredText("Telephone", 60),
  country: requiredText("Country", 100),
  location: requiredText("City, town or region", 140),
  category: requiredText("Category", 700),
  description: requiredText("Description", 1600),
  services: requiredList("Services"),
  languages: requiredList("Languages"),
  partnership_goals: requiredText("Partnership goals", 1200),
  website,
  certifications: optionalText(800),
  published: z.boolean(),
};

export const individualRegistrationSchema = z.object({
  kind: z.literal("individual"),
  display_name: requiredText("Display name", 120),
  country: requiredText("Country", 100),
  location: requiredText("City or region", 140),
  bio: requiredText("About you", 1200),
  interests: requiredList("Interests"),
  languages: requiredList("Languages"),
  travel_style: requiredText("Travel or participation style", 700),
  website,
  directory_published: z.boolean(),
});
export const cbtRegistrationSchema = z.object({
  kind: z.literal("cbt"),
  ...organisationBase,
  ...alignmentFields,
  community_name: requiredText("Community or group name", 180),
  ownership: requiredText("Community ownership and governance", 1000),
  ownership_model: requiredText("Ownership model", 700),
  gcbtas_tier: z.enum(["A", "B", "C", "D", "E"]),
  community_ownership_percent: z.coerce.number().int().min(0).max(100),
  decision_authority: requiredText("Community decision authority", 1600),
  capacity: requiredText("Visitor capacity or operating scale", 160),
  community_benefit: requiredText("Community participation and benefits", 1200),
});
export const companyRegistrationSchema = z.object({
  kind: z.literal("company"),
  ...organisationBase,
  ...alignmentFields,
  company_size: requiredText("Company size", 700),
  markets: requiredList("Markets"),
  partner_commitment: requiredText("CBT partnership commitment", 1600),
  local_procurement: requiredText("Local procurement and employment", 1600),
  fair_employment: requiredText("Fair employment practices", 1600),
});
export const organisationRegistrationSchema = z.discriminatedUnion("kind", [
  cbtRegistrationSchema,
  companyRegistrationSchema,
]);
export const registrationDetailsSchema = z.discriminatedUnion("kind", [
  individualRegistrationSchema,
  cbtRegistrationSchema,
  companyRegistrationSchema,
]);
export type IndividualRegistration = z.infer<typeof individualRegistrationSchema>;
export type CbtRegistration = z.infer<typeof cbtRegistrationSchema>;
export type CompanyRegistration = z.infer<typeof companyRegistrationSchema>;
export type OrganisationRegistration = z.infer<typeof organisationRegistrationSchema>;
export type RegistrationDetails = z.infer<typeof registrationDetailsSchema>;
export function validateOrganisationRegistration(input: unknown): OrganisationRegistration {
  const parsed = organisationRegistrationSchema.parse(input);
  if (
    parsed.kind === "cbt" &&
    parsed.gcbtas_tier === "B" &&
    parsed.community_ownership_percent < 51
  ) {
    throw new Error("Tier B (CBT-P) requires at least 51% community ownership");
  }
  return parsed;
}

export const otherChoice = "Other";
export const maxOtherChoices = 10;
export const maxOtherInterests = maxOtherChoices;
const choiceSeparator = "; ";
/** Split a single-answer field that may hold several of the member's own "Other" entries. */
export function splitChoice(value: string | null | undefined): string[] {
  return (value ?? "")
    .split(";")
    .map((item) => item.trim())
    .filter(Boolean);
}
function cleanOthers(others: string[], label: string) {
  const custom = [
    ...new Set(
      others.map((value) => value.trim().replace(/\s+/g, " ").replace(/;/g, ",")).filter(Boolean),
    ),
  ];
  if (custom.length > maxOtherChoices)
    throw new Error(`Add up to ${maxOtherChoices} other ${label}`);
  if (custom.some((value) => value.length > 60))
    throw new Error(`Keep each other ${label} entry under 60 characters`);
  return custom;
}
/** Combine ticked choices with the member's own "Other" entries (max 10, de-duplicated). */
export function mergeChoices(selected: string[], others: string[], label = "choices"): string[] {
  return [
    ...new Set([
      ...selected.filter((value) => value !== otherChoice),
      ...cleanOthers(others, label),
    ]),
  ];
}
export function mergeInterests(selected: string[], others: string[]): string[] {
  return mergeChoices(selected, others, "interests");
}
/** Resolve a single-answer field: a listed answer, or "Other" with 1–10 of the member's own entries. */
export function resolveSingleChoice(value: string, others: string[], label: string): string {
  if (value !== otherChoice) return value;
  const custom = cleanOthers(others, label);
  if (!custom.length) throw new Error(`Add your own ${label} or choose one from the list`);
  return custom.join(choiceSeparator);
}

export const multiChoiceFields = {
  interests: "interests",
  languages: "languages",
  services: "services",
  markets: "markets",
} as const;
export const singleChoiceFields = {
  travel_style: "travel or participation style",
  category: "category",
  ownership_model: "ownership model",
  company_size: "company size",
} as const;
const arrayFields = ["interests", "languages", "services", "markets", "evidence_links"] as const;
export function registrationDetailsFromForm(
  type: MembershipType,
  form: FormData,
): RegistrationDetails {
  const values: Record<string, unknown> = { kind: type };
  for (const [key, value] of form.entries()) {
    if (
      typeof value === "string" &&
      !key.endsWith("_other") &&
      !arrayFields.includes(key as (typeof arrayFields)[number])
    )
      values[key] = value;
  }
  for (const key of arrayFields) values[key] = form.getAll(key).map(String);
  const others = (key: string) => form.getAll(`${key}_other`).map(String);
  for (const [key, label] of Object.entries(multiChoiceFields))
    values[key] = mergeChoices(values[key] as string[], others(key), label);
  for (const [key, label] of Object.entries(singleChoiceFields))
    if (typeof values[key] === "string")
      values[key] = resolveSingleChoice(values[key] as string, others(key), label);
  values["evidence_links"] = String(form.get("evidence_links") || "")
    .split(/\r?\n/)
    .map((value) => value.trim())
    .filter(Boolean);
  values["published"] = form.get("published") === "on";
  values["directory_published"] = form.get("directory_published") === "on";
  const parsed = registrationDetailsSchema.parse(values);
  return parsed.kind === "individual" ? parsed : validateOrganisationRegistration(parsed);
}

export function pageHead(title: string, description: string) {
  return {
    meta: [
      { title: `${title} | TravelogueX Partnerships` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} | TravelogueX Partnerships` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
