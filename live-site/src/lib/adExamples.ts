import type { AdFormat, AdView } from "@/lib/ads";

/** Made-up samples, shown only on the Advertise page and always labelled "Example ad". */
const example = (ad: Omit<AdView, "id" | "cta_label" | "link_url" | "logo_url" | "example">): AdView => ({
  ...ad, id: `example-${ad.format}`, cta_label: "", link_url: "", logo_url: null, example: true,
});

export const AD_EXAMPLES: Record<AdFormat, AdView> = {
  stamp: example({
    format: "stamp", company_name: "Garden House", title: "Slow mornings in a garden suite",
    body: "Boutique rooms a short walk from the beachfront.", destination: "Durban, South Africa", image_url: "/images/durban.jpg",
  }),
  postcard: example({
    format: "postcard", company_name: "Street Kitchen Walks", title: "Taste the old quarter in one evening",
    body: "Small groups, a local guide and eight street food stops.", destination: "Hanoi, Vietnam", image_url: "/images/streetfood.jpg",
  }),
  spotlight: example({
    format: "spotlight", company_name: "Bay Boats", title: "Two days between the limestone islands",
    body: "Sleep on the water, paddle into quiet lagoons and eat what the bay gives.", destination: "Ha Long Bay, Vietnam", image_url: "/images/halong.jpg",
  }),
  takeover: example({
    format: "takeover", company_name: "Alpine Trails", title: "The Alps, one hut at a time",
    body: "Guided walks from village to village, with your bags carried ahead.", destination: "The Alps", image_url: "/images/hero-alps.jpg",
  }),
};
