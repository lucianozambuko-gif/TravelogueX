// Example hosts and listings for the community tourism page, so visitors and new hosts can see
// what a listing looks like. All of them are invented.
//
// They live only in this file: there are no accounts or rows behind them, so they never count
// towards members, the leaderboard or listing totals, and nobody can enquire about them.
// To take them all off the site, set SHOW_EXAMPLE_LISTINGS to false (or delete this file and its uses).
import type { CBTListing } from "@/hooks/useCbtListings";
import type { CompanyLink, PublicCompanyPage } from "@/hooks/useCompanyPages";

export const SHOW_EXAMPLE_LISTINGS = true;

/** Ids and page addresses of examples start with this. Real listing ids are UUIDs. */
export const EXAMPLE_PREFIX = "example-";
export const isExampleId = (id?: string | null) => !!id && id.startsWith(EXAMPLE_PREFIX);

type ExampleHost = { id: string; name: string; tagline: string; about: string; country: string; city: string; cover: string };

const HOSTS: ExampleHost[] = [
  {
    id: "example-shell-path-guides",
    name: "Shell Path Shore Guides",
    tagline: "Beach walks led by people who grew up on this coast",
    about:
      "A group of neighbours who guide visitors along their home beach. The guides share the work and the income, and put part of every walk towards beach clean-ups.",
    country: "South Africa",
    city: "KwaZulu-Natal coast",
    cover: "/images/durban.jpg",
  },
  {
    id: "example-nine-lanterns-hosts",
    name: "Nine Lanterns Village Hosts",
    tagline: "Family homes and small boats by the bay",
    about:
      "Families in a fishing village who take turns to host guests and run boat trips. Bookings rotate between the homes so that every family benefits.",
    country: "Vietnam",
    city: "Northern coast",
    cover: "/images/halong.jpg",
  },
  {
    id: "example-three-looms-circle",
    name: "Three Looms Weaving Circle",
    tagline: "Weavers who open their workshop to visitors",
    about:
      "A circle of weavers who share a workshop in a mountain village. They teach visitors the basics and sell their own work at prices they set themselves.",
    country: "Peru",
    city: "Andean highlands",
    cover: "/images/discover/village.webp",
  },
  {
    id: "example-quiet-oar-families",
    name: "Quiet Oar Lake Families",
    tagline: "Rowing trips with lakeside families",
    about:
      "Lakeside families who row visitors out in wooden boats. No engines, small groups, and a shared fund that pays for boat repairs.",
    country: "Chile",
    city: "Lake District",
    cover: "/images/discover/lake.webp",
  },
  {
    id: "example-mossy-lane-collective",
    name: "Mossy Lane Village Collective",
    tagline: "Forest walks and rooms in village homes",
    about:
      "Villagers who look after the forest paths together and rent out spare rooms. Income from walks and stays pays for path repairs and village events.",
    country: "Poland",
    city: "Southern hills",
    cover: "/images/castle.jpg",
  },
  {
    id: "example-blue-shutter-circle",
    name: "Blue Shutter Story Circle",
    tagline: "Old stories of a small harbour town",
    about:
      "Older residents of a harbour town who tell its stories to visitors, with younger neighbours translating. Every teller is paid the same.",
    country: "Croatia",
    city: "Adriatic coast",
    cover: "/images/discover/journal.webp",
  },
];

type ExampleListing = Pick<CBTListing, "name" | "category" | "description" | "priceFrom" | "priceCurrency" | "priceUnit" | "inclusions"> &
  Partial<Pick<CBTListing, "maxGuests" | "minNights" | "durationLabel">> & { id: string; host: string; image: string };

const LISTINGS: ExampleListing[] = [
  {
    id: "example-shoreline-walk",
    host: "example-shell-path-guides",
    name: "Morning shoreline walk",
    category: "tour",
    image: "/images/durban.jpg",
    description:
      "Walk the beach at low tide with a local guide. Learn how to read the tides, which shells belong to which animals, and how families here have fished from the shore for generations.\n\nThe pace is easy and suits children. The walk ends with tea and something fresh from the oven.",
    priceFrom: 250,
    priceCurrency: "ZAR",
    priceUnit: "person",
    maxGuests: 10,
    durationLabel: "3 hours",
    inclusions: ["Local guide", "Tea and a snack", "Beach clean-up bag"],
  },
  {
    id: "example-bay-homestay",
    host: "example-nine-lanterns-hosts",
    name: "Homestay above the bay",
    category: "homestay",
    image: "/images/halong.jpg",
    description:
      "Stay in a family home a short walk from the water. You have your own room and share meals with the family.\n\nHelp in the garden, join the morning market run, or simply watch the boats come in.",
    priceFrom: 30,
    priceCurrency: "USD",
    priceUnit: "person_night",
    maxGuests: 4,
    minNights: 2,
    inclusions: ["Private room", "Breakfast and dinner", "Village walk"],
  },
  {
    id: "example-fishing-boat-morning",
    host: "example-nine-lanterns-hosts",
    name: "Morning on a village boat",
    category: "experience",
    image: "/images/hd/halong-boats-tile.webp",
    description:
      "Head out between the islands with a village crew. They show you how the nets are set and which coves shelter the boats when the weather turns.\n\nLunch is cooked on shore by the crew's family.",
    priceFrom: 25,
    priceCurrency: "USD",
    priceUnit: "person",
    maxGuests: 6,
    durationLabel: "Half a day",
    inclusions: ["Life jackets", "Lunch", "Drinking water"],
  },
  {
    id: "example-weaving-day",
    host: "example-three-looms-circle",
    name: "Learn to weave in a mountain village",
    category: "cultural",
    image: "/images/discover/village.webp",
    description:
      "Spend a day with the weavers. See wool cleaned, spun and coloured with plants, then make a small band of your own to take home.\n\nThere is time to walk through the village and see finished work before you leave.",
    priceFrom: 35,
    priceCurrency: "USD",
    priceUnit: "person",
    maxGuests: 8,
    durationLabel: "1 day",
    inclusions: ["Materials", "Lunch", "The band you weave"],
  },
  {
    id: "example-sunrise-row",
    host: "example-quiet-oar-families",
    name: "Sunrise row on the lake",
    category: "experience",
    image: "/images/discover/lake.webp",
    description:
      "Set out before dawn in a wooden rowing boat and watch the sun come up behind the mountains. Your host rows, or you can take the oars yourself.\n\nBack on land, breakfast is waiting in the family kitchen.",
    priceFrom: 28,
    priceCurrency: "USD",
    priceUnit: "person",
    maxGuests: 3,
    durationLabel: "2 to 3 hours",
    inclusions: ["Life jackets", "Warm blankets", "Breakfast"],
  },
  {
    id: "example-forest-path-walk",
    host: "example-mossy-lane-collective",
    name: "Forest walk with a village guide",
    category: "tour",
    image: "/images/hd/forest-path-tile.webp",
    description:
      "Follow the old forest path with someone who helps to look after it. Learn which trees were planted by the village and what grows underneath them through the seasons.\n\nGood walking shoes are enough. The path is mostly flat.",
    priceFrom: 15,
    priceCurrency: "EUR",
    priceUnit: "person",
    maxGuests: 12,
    durationLabel: "2 hours",
    inclusions: ["Village guide", "Hot drink"],
  },
  {
    id: "example-lakeside-room",
    host: "example-mossy-lane-collective",
    name: "Room in a lakeside village home",
    category: "guesthouse",
    image: "/images/castle.jpg",
    description:
      "A simple double room in a village home near the lake. Breakfast comes from the garden and from the neighbours.\n\nYour hosts can point you to quiet paths, swimming spots and the best place to see the sunset.",
    priceFrom: 45,
    priceCurrency: "EUR",
    priceUnit: "night",
    maxGuests: 2,
    inclusions: ["Breakfast", "Use of the garden", "Walking map"],
  },
  {
    id: "example-forest-skills",
    host: "example-mossy-lane-collective",
    name: "Forest skills for families",
    category: "experience",
    image: "/images/hd/signpost-tile.webp",
    description:
      "An afternoon for children and adults together. Follow signs and tracks, learn to read a map, and build a small shelter from fallen branches.\n\nThe group finishes around a fire with soup.",
    priceFrom: 60,
    priceCurrency: "EUR",
    priceUnit: "group",
    maxGuests: 6,
    durationLabel: "Half a day",
    inclusions: ["Village guide", "Maps", "Soup by the fire"],
  },
  {
    id: "example-harbour-stories",
    host: "example-blue-shutter-circle",
    name: "Harbour stories and sketching",
    category: "cultural",
    image: "/images/discover/journal.webp",
    description:
      "Sit by a window over the harbour with one of the storytellers. Hear how the town lived from the sea, and draw your own map of the places in the stories.\n\nNo drawing skills needed. A neighbour translates.",
    priceFrom: 20,
    priceCurrency: "EUR",
    priceUnit: "person",
    maxGuests: 8,
    durationLabel: "2 hours",
    inclusions: ["Notebook and pencils", "Coffee or tea"],
  },
];

const EXAMPLE_LISTINGS: CBTListing[] = LISTINGS.map(({ host, ...l }) => {
  const h = HOSTS.find((x) => x.id === host)!;
  return {
    maxGuests: null,
    minNights: null,
    durationLabel: "",
    ...l,
    country: h.country,
    city: h.city,
    email: null,
    email2: null,
    phone: null,
    address: null,
    website: null,
    tier: "free",
    createdAt: 0,
    ownerId: host,
    cancellationPolicy: "",
    photos: [],
    offerText: "",
    offerEnds: null,
    acceptsEnquiries: false,
    cuisine: "",
    dietary: [],
    isExample: true,
  };
});

/** Every example, or none when they're switched off. */
export const exampleListings = (): CBTListing[] => (SHOW_EXAMPLE_LISTINGS ? EXAMPLE_LISTINGS : []);

export const exampleListing = (id?: string | null): CBTListing | null => exampleListings().find((l) => l.id === id) ?? null;

export const exampleListingsByHost = (hostId: string): CBTListing[] => exampleListings().filter((l) => l.ownerId === hostId);

/** The host's name and page address, for "By ..." links. */
export function exampleHostLink(hostId?: string | null): CompanyLink | null {
  const h = SHOW_EXAMPLE_LISTINGS ? HOSTS.find((x) => x.id === hostId) : undefined;
  return h ? { slug: h.id, name: h.name } : null;
}

/** An example host's profile, in the shape of a real company page. */
export function exampleHostPage(slug?: string | null): PublicCompanyPage | null {
  const h = SHOW_EXAMPLE_LISTINGS ? HOSTS.find((x) => x.id === slug) : undefined;
  if (!h) return null;
  return {
    owner_id: h.id,
    slug: h.id,
    name: h.name,
    tagline: h.tagline,
    about: h.about,
    country: h.country,
    city: h.city,
    logo_url: null,
    cover_url: h.cover,
    website: null,
    public_email: null,
    public_phone: null,
    is_public: true,
    admin_hidden: false,
    admin_note: "",
    created_at: "",
    is_visible: true,
    live_listings: 0,
    viewer_is_owner: false,
  };
}
