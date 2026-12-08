import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Link2, Menu, MessageSquare, Search, X } from "lucide-react";
import logo from "@/assets/traveloguex-logo.png";
import { live } from "./links";
import { Button } from "@/components/ui/button";

const nav = [
  { label: "Search Trips", href: "/site/search" },
  { label: "AI Trip Builder", href: "/site/ai-trip-builder" },
  { label: "Members", href: "/site/members" },
  { label: "Leaderboard", href: "/site/leaderboard" },
  { label: "Dashboard", href: "/site/dashboard" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <div className="flex items-center justify-between gap-4 border-b border-border py-2">
          <Link to="/" className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-cream p-1.5">
              <img
                src={logo}
                alt="TravelogueX logo"
                width={44}
                height={44}
                className="h-full w-full object-contain"
              />
            </span>
            <span className="font-serif text-xl font-bold text-primary">TravelogueX</span>
          </Link>
          <div className="hidden items-center gap-3 md:flex">
            <a
              href={live("/search")}
              aria-label="Search"
              className="p-2 text-muted-foreground hover:text-primary"
            >
              <Search className="h-4 w-4" />
            </a>
            <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
              <Link2 className="h-4 w-4" /> SEK
            </span>
            <a
              href={live("/login")}
              className="rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:text-primary"
            >
              Sign In
            </a>
            <a
              href={live("/register")}
              className="rounded-md bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-gold)] hover:opacity-90"
            >
              Register
            </a>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen(!open)}
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </Button>
        </div>
        <nav className="hidden items-center justify-center gap-6 py-3 text-sm text-muted-foreground md:flex">
          {nav.map((n) => (
            <a key={n.label} href={n.href} className="hover:text-primary">
              {n.label}
            </a>
          ))}
          <Link to="/food-tourism" className="text-primary hover:text-foreground">
            Food Tourism
          </Link>
          <Link to="/partnerships" className="hover:text-primary">
            Partnerships
          </Link>
          <Link to="/advertise" className="hover:text-primary">
            Advertise
          </Link>
          <a href="/site/messages" className="flex items-center gap-1.5 hover:text-primary">
            <MessageSquare className="h-4 w-4" /> Messages
          </a>
        </nav>
      </div>
      {open && (
        <div className="border-t border-border bg-background px-5 pb-6 md:hidden">
          <nav className="flex flex-col">
            {nav.map((n) => (
              <a key={n.label} href={n.href} className="border-b border-border py-3">
                {n.label}
              </a>
            ))}
            <Link
              to="/food-tourism"
              className="border-b border-border py-3 text-primary"
              onClick={() => setOpen(false)}
            >
              Food Tourism
            </Link>
            <Link
              to="/food-partners"
              className="border-b border-border py-3"
              onClick={() => setOpen(false)}
            >
              Food & Hospitality Partners
            </Link>
            <Link
              to="/visibility"
              className="border-b border-border py-3"
              onClick={() => setOpen(false)}
            >
              Partner Visibility
            </Link>
            <Link
              to="/partnerships"
              className="border-b border-border py-3"
              onClick={() => setOpen(false)}
            >
              Partnerships
            </Link>
            <Link
              to="/advertise"
              className="border-b border-border py-3"
              onClick={() => setOpen(false)}
            >
              Advertise with us
            </Link>
            <a href="/site/messages" className="border-b border-border py-3">
              Messages
            </a>
            <Link
              to="/subscription"
              className="border-b border-border py-3"
              onClick={() => setOpen(false)}
            >
              Subscription Packages
            </Link>
          </nav>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <a
              href={live("/login")}
              className="rounded-md border border-border py-3 text-center font-medium"
            >
              Sign In
            </a>
            <a
              href={live("/register")}
              className="rounded-md bg-primary py-3 text-center font-semibold text-primary-foreground"
            >
              Register
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
