import landscapeAsset from "@/companion/assets/partnerships/community-landscape.jpg.asset.json";
const landscape = landscapeAsset.url;
import andesAsset from "@/companion/assets/partnerships/andean-community.jpg.asset.json";
const andes = andesAsset.url;
import forestAsset from "@/companion/assets/partnerships/forest-lodge.jpg.asset.json";
const forest = forestAsset.url;
import { MapPin, ArrowUpRight } from "lucide-react";
import { Link } from "@/companion/router";
import { Button } from "@/components/ui/button";
export const inspiration = [
  {
    name: "Community life in the Andes",
    country: "Peru · South America",
    category: "Culture & traditions",
    image: andes,
    description:
      "Discover the places, traditions and community-led hospitality of the Andean highlands.",
  },
  {
    name: "Beyond the rice terraces",
    country: "Vietnam · Southeast Asia",
    category: "Rural & nature tourism",
    image: landscape,
    description:
      "A different perspective on rural landscapes, local culture and community tourism.",
  },
  {
    name: "At home in the cloud forest",
    country: "Costa Rica · Central America",
    category: "Nature & community stays",
    image: forest,
    description: "Explore the connection between forest landscapes and locally rooted tourism.",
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
                <Link to="/partnerships/stories">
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
