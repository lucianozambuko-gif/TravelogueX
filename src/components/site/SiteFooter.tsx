import { Link } from "@tanstack/react-router";
import logo from "@/assets/traveloguex-logo.png";
import { live } from "./links";

const platform: [string, string][] = [
  ["Accommodation & More", "/accommodation"],
  ["Find a community-based Tourism", "/community-tourism"],
  ["Search Trips", "/search"],
  ["Member Directory", "/directory"],
  ["Leaderboard", "/leaderboard"],
  ["Register", "/register"],
];
const legal: [string, string][] = [
  ["About", "/about"],
  ["Contact", "/contact"],
  ["Privacy Policy", "/privacy"],
  ["Terms of Service", "/terms"],
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 md:grid-cols-[2fr_1fr_1fr] md:px-8">
        <div>
          <div className="flex items-center gap-3">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-cream p-1.5">
              <img
                src={logo}
                alt="TravelogueX logo"
                width={52}
                height={52}
                loading="lazy"
                className="h-full w-full object-contain"
              />
            </span>
            <span className="font-serif text-base font-bold">TravelogueX</span>
          </div>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">
            A passionate directory for structured travel documentation. Search, discover, and
            connect with experienced travelers worldwide.
          </p>
        </div>
        <div>
          <h3 className="mb-4 font-sans text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Platform
          </h3>
          <ul className="space-y-2.5 text-sm text-muted-foreground">
            {platform.map(([l, h]) => (
              <li key={l}>
                <a href={live(h)} className="hover:text-foreground">
                  {l}
                </a>
              </li>
            ))}
            <li>
              <Link to="/subscription" className="hover:text-foreground">
                Priority Listing
              </Link>
            </li>
            <li>
              <Link to="/subscription" className="hover:text-foreground">
                Subscription Packages
              </Link>
            </li>
            <li>
              <Link to="/food-tourism" className="hover:text-foreground">
                Food Tourism
              </Link>
            </li>
            <li>
              <Link to="/restaurants" className="hover:text-foreground">
                Restaurants & Food Places
              </Link>
            </li>
            <li>
              <Link to="/food-experiences" className="hover:text-foreground">
                Food Experiences
              </Link>
            </li>
            <li>
              <Link to="/food-partners" className="hover:text-foreground">
                Food & Hospitality Partners
              </Link>
            </li>
            <li>
              <Link to="/visibility" className="hover:text-foreground">
                Partner Visibility
              </Link>
            </li>
            <li>
              <Link to="/partnerships" className="hover:text-foreground">
                Partnerships
              </Link>
            </li>
            <li>
              <Link to="/advertise" className="hover:text-foreground">
                Advertise with TravelogueX
              </Link>
            </li>
            <li>
              <Link to="/partner-portal" className="hover:text-foreground">
                Advertiser dashboard
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h3 className="mb-4 font-sans text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Legal
          </h3>
          <ul className="space-y-2.5 text-sm text-muted-foreground">
            {legal.map(([l, h]) => (
              <li key={l}>
                <a href={live(h)} className="hover:text-foreground">
                  {l}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="mx-auto max-w-7xl border-t border-border px-5 py-6 text-[11px] leading-relaxed text-muted-foreground md:px-8">
        <p className="max-w-3xl">
          <strong>Disclaimer:</strong> All arrangements are exclusively between the trip author and
          the client. TravelogueX bears no responsibility for any outcomes, disputes, or issues
          arising from such consultancy or assistance. Our sole role is to display trips, present
          trip authors, and facilitate contact between them and other registered members.
        </p>
        <p className="mt-3 text-xs">
          © 2026 TravelogueX. All rights reserved. · Design proposal preview.
        </p>
      </div>
    </footer>
  );
}
