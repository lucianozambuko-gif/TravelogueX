import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { LayoutDashboard, Menu, MessageSquare, Search, X } from "lucide-react";
import logo from "@/assets/traveloguex-logo.png";
import { live } from "./links";
import { Button } from "@/components/ui/button";

/** Pages of the live site, shown here as previews. */
const liveNav = [
  { label: "Search Trips", href: "/site/search" },
  { label: "AI Trip Builder", href: "/site/ai-trip-builder" },
  { label: "Members", href: "/site/members" },
  { label: "Leaderboard", href: "/site/leaderboard" },
];

/** Sections built in this app. */
const appNav = [
  { label: "Food Tourism", to: "/food-tourism" },
  { label: "Partnerships", to: "/partnerships" },
] as const;

const navLink =
  "rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground";
const navActive = "text-primary";

/**
 * The one TravelogueX header used on every page. Sections add their own links
 * underneath with <SectionNav>, never a second header.
 */
export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-5 py-3 md:px-8">
        <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="TravelogueX home">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-cream p-1">
            <img
              src={logo}
              alt=""
              width={36}
              height={36}
              className="h-full w-full object-contain"
            />
          </span>
          <span className="font-serif text-xl font-bold text-primary">TravelogueX</span>
        </Link>

        <nav aria-label="Main" className="hidden flex-1 items-center justify-center gap-1 lg:flex">
          {liveNav.map((n) => (
            <a key={n.label} href={n.href} className={navLink}>
              {n.label}
            </a>
          ))}
          {appNav.map((n) => (
            <Link key={n.to} to={n.to} className={navLink} activeProps={{ className: navActive }}>
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto hidden items-center gap-1 lg:ml-0 lg:flex">
          <a href={live("/search")} aria-label="Search trips" className={navLink}>
            <Search className="h-4 w-4" />
          </a>
          <a href="/site/messages" aria-label="Messages" className={navLink}>
            <MessageSquare className="h-4 w-4" />
          </a>
          <a href="/site/dashboard" aria-label="Dashboard" className={navLink}>
            <LayoutDashboard className="h-4 w-4" />
          </a>
          <span className="px-2 text-xs font-medium text-muted-foreground">ZAR</span>
          <a
            href={live("/login")}
            className="rounded-md border border-border px-3.5 py-2 text-sm font-medium hover:text-primary"
          >
            Sign in
          </a>
          <a
            href={live("/register")}
            className="rounded-md bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            Register
          </a>
        </div>

        <Button
          variant="ghost"
          size="icon"
          className="ml-auto lg:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </Button>
      </div>

      {open && (
        <div className="border-t border-border bg-background px-5 pb-6 lg:hidden">
          <nav aria-label="Main" className="flex flex-col">
            {liveNav.map((n) => (
              <a key={n.label} href={n.href} className="border-b border-border py-3">
                {n.label}
              </a>
            ))}
            <a href="/site/dashboard" className="border-b border-border py-3">
              Dashboard
            </a>
            <a href="/site/messages" className="border-b border-border py-3">
              Messages
            </a>
            {appNav.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                className="border-b border-border py-3"
                activeProps={{ className: navActive }}
                onClick={close}
              >
                {n.label}
              </Link>
            ))}
            <Link to="/advertise" className="border-b border-border py-3" onClick={close}>
              Advertise with us
            </Link>
            <Link to="/subscription" className="border-b border-border py-3" onClick={close}>
              Subscription packages
            </Link>
          </nav>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <a
              href={live("/login")}
              className="rounded-md border border-border py-3 text-center font-medium"
            >
              Sign in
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
