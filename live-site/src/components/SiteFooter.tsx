import { Globe } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

const SiteFooter = () => {
  const { user } = useAuth();
  return (
    <footer className="border-t border-border bg-card text-card-foreground">
      {!user && (
        <div className="border-b border-border bg-gradient-to-r from-accent/15 via-card to-[#178A45]/15">
          <div className="container flex flex-col items-start gap-4 py-8 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="font-display text-xl font-bold">Discover More. Connect More. Travel More.</p>
              <p className="mt-1 max-w-2xl text-sm text-card-foreground/70">
                Join TravelogueX free to connect with travellers, join community groups and save the trips you love.
              </p>
            </div>
            <div className="flex gap-2">
              <Link to="/register" className="inline-flex h-10 items-center rounded-md bg-accent px-5 text-sm font-semibold text-accent-foreground hover:opacity-90">
                Register free
              </Link>
              <Link to="/login" className="inline-flex h-10 items-center rounded-md border border-border px-5 text-sm font-medium hover:bg-secondary">
                Sign in
              </Link>
            </div>
          </div>
        </div>
      )}
      <div className="container py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2">
            <Link to="/" className="mb-4 inline-block rounded-xl bg-white p-3 shadow-sm" aria-label="TravelogueX home">
              <img src="/brand/traveloguex-logo-full.png" alt="TravelogueX.com - Document. Discover. Connect. Plan. Travel." className="h-32 w-auto object-contain" />
            </Link>
            <p className="text-sm text-card-foreground/70 max-w-sm leading-relaxed">
              A passionate directory for structured travel documentation. Search, discover, and connect with experienced
              travelers worldwide.
            </p>
          </div>
          <div>
            <h4 className="font-body text-xs font-semibold uppercase tracking-wider text-card-foreground/50 mb-3">
              Platform
            </h4>
            <ul className="space-y-2">
              <li>
                <Link to="/discover" className="text-sm text-card-foreground/70 hover:text-accent transition-colors">
                  Discover TravelogueX
                </Link>
              </li>
              <li>
                <Link to="/search" className="text-sm text-card-foreground/70 hover:text-accent transition-colors">
                  Search Trips
                </Link>
              </li>
              <li>
                <Link
                  to="/directory"
                  className="text-sm text-card-foreground/70 hover:text-accent transition-colors"
                >
                  Member Directory
                </Link>
              </li>
              <li>
                <Link to="/community-tourism" className="text-sm text-card-foreground/70 hover:text-accent transition-colors">
                  Community Tourism
                </Link>
              </li>
              <li>
                <Link to="/travel-stories" className="text-sm text-card-foreground/70 hover:text-accent transition-colors">
                  Travel Stories
                </Link>
              </li>
              <li>
                <Link to="/portals" className="text-sm text-card-foreground/70 hover:text-accent transition-colors">
                  The Four Portals
                </Link>
              </li>
              <li>
                <Link to="/portals#bloggers" className="text-sm text-card-foreground/70 hover:text-accent transition-colors">
                  Blogger Partner Programme
                </Link>
              </li>
              <li>
                <Link to="/partner-terms" className="text-sm text-card-foreground/70 hover:text-accent transition-colors">
                  Partner Programme Terms
                </Link>
              </li>
              <li>
                <Link
                  to="/messages#groups"
                  className="text-sm text-card-foreground/70 hover:text-accent transition-colors"
                >
                  Community Group Chats
                </Link>
              </li>
              <li>
                <Link
                  to="/leaderboard"
                  className="text-sm text-card-foreground/70 hover:text-accent transition-colors"
                >
                  Leaderboard
                </Link>
              </li>
              <li>
                <Link to="/register" className="text-sm text-card-foreground/70 hover:text-accent transition-colors">
                  Register
                </Link>
              </li>
              <li>
                <Link to="/subscription?plan=priority" className="text-sm text-card-foreground/70 hover:text-accent transition-colors">
                  Priority Listing
                </Link>
              </li>
              <li>
                <Link to="/subscription" className="text-sm text-card-foreground/70 hover:text-accent transition-colors">
                  Subscription Packages
                </Link>
              </li>
              <li>
                <Link to="/food-tourism" className="text-sm text-card-foreground/70 hover:text-accent transition-colors">
                  Food Tourism
                </Link>
              </li>
              <li>
                <Link to="/advertise" className="text-sm text-card-foreground/70 hover:text-accent transition-colors">
                  Advertise with us
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="font-body text-xs font-semibold uppercase tracking-wider text-card-foreground/50 mb-3">
              Legal
            </h4>
            <ul className="space-y-2">
              <li>
                <Link to="/about" className="text-sm text-card-foreground/70 hover:text-accent transition-colors">
                  About
                </Link>
              </li>
              <li>
                <Link to="/contact" className="text-sm text-card-foreground/70 hover:text-accent transition-colors">
                  Contact
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="text-sm text-card-foreground/70 hover:text-accent transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="text-sm text-card-foreground/70 hover:text-accent transition-colors">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link to="/terms#payments" className="text-sm text-card-foreground/70 hover:text-accent transition-colors">
                  Refunds &amp; Payments
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-10 pt-6 pb-16 sm:pb-12 border-t border-card-foreground/10 space-y-4">
          <p className="text-[10px] text-card-foreground/40 leading-relaxed max-w-3xl">
            <strong className="text-card-foreground/50">Disclaimer:</strong> All arrangements are exclusively between
            the trip author and the client. TravelogueX bears no responsibility for any outcomes, disputes, or issues
            arising from such consultancy or assistance. Our sole role is to display trips, present trip authors, and
            facilitate contact between them and other registered members. Members pay each other directly: TravelogueX
            takes no payments, deposits or fees between members.
          </p>
          <p className="text-xs text-card-foreground/40">© 2026 TravelogueX. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
};

export default SiteFooter;
