import { MapPin, ArrowUpRight } from "lucide-react";
import { Link } from "@/companion/router";
import { Button } from "@/components/ui/button";

/** Every photo here shows the place it names. */
export const inspiration = [
  {
    name: "Life on the water in Ha Long Bay",
    country: "Vietnam · Southeast Asia",
    category: "Culture & traditions",
    image: "/images/hd/halong-boats-tile.webp",
    description:
      "Boats, limestone islands and fishing families: a place where local hosts know every inlet.",
  },
  {
    name: "Street kitchens of Hanoi",
    country: "Vietnam · Southeast Asia",
    category: "Food & local markets",
    image: "/images/hd/streetfood-tile.webp",
    description: "Small family kitchens turn one good recipe into a living, and a meal into a story.",
  },
  {
    name: "Into the forest with a local guide",
    country: "Forest walks",
    category: "Nature & community stays",
    image: "/images/hd/forest-path-tile.webp",
    description: "Walks led by the people who look after the land, with the income staying close to it.",
  },
];
export function DestinationCards() {
  return (
    <div className="discovery-grid swipe-row">
      {inspiration.map((item) => (
        <article className="destination-card" key={item.name}>
          <div className="destination-photo">
            <img src={item.image} alt={item.name} loading="lazy" width={1024} height={768} />
            <span className="photo-label">DESTINATION INSPIRATION</span>
          </div>
          <div className="destination-body">
            <div className="destination-meta">
              <MapPin />
              {item.country}
            </div>
            <h3>{item.name}</h3>
            <p>{item.description}</p>
            <div className="destination-bottom">
              <span className="pill">{item.category}</span>
              <Button asChild variant="ghost" size="icon" aria-label={`Explore ${item.name}`}>
                <Link to="/partnerships/explore">
                  <ArrowUpRight />
                </Link>
              </Button>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
