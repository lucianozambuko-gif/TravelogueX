import { Link } from "@/companion/router";
import { useSessionUser } from "@/companion/lib/partnerships/auth-session";
import { ArrowUpRight, Compass } from "lucide-react";
import { SectionNav } from "@/companion/components/SectionNav";
import { Button } from "@/components/ui/button";

const links = [
  { to: "/partnerships/explore", label: "CBT enterprises" },
  { to: "/partnerships/companies", label: "Companies" },
  { to: "/partnerships/individuals", label: "Members" },
  { to: "/partnerships/opportunities", label: "Exchange" },
  { to: "/partnerships/certification", label: "Certification" },
  { to: "/partnerships/community", label: "Community" },
  { to: "/partnerships/learning", label: "Learning" },
  { to: "/partnerships/events", label: "Events" },
  { to: "/partnerships/stories", label: "Stories" },
  { to: "/partnerships/membership", label: "Membership" },
  { to: "/partnerships/about", label: "About" },
] as const;

export function PlatformHeader() {
  const user = useSessionUser();
  return (
    <SectionNav
      label="Partnerships"
      links={[{ to: "/partnerships", label: "Overview", exact: true }, ...links]}
      actions={
        user ? (
          <Button size="sm" asChild>
            <Link to="/partnerships/dashboard">
              My partnerships <ArrowUpRight />
            </Link>
          </Button>
        ) : (
          <>
            <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
              <Link to="/login">Sign in</Link>
            </Button>
            <Button size="sm" asChild>
              <Link to="/partnerships/join">
                Join <ArrowUpRight />
              </Link>
            </Button>
          </>
        )
      }
    />
  );
}

export function PlatformFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <Link to="/partnerships" className="brand">
            <Compass />
            <span>
              TravelogueX <span className="text-primary">Partnerships</span>
            </span>
          </Link>
          <p>
            Developing community-based tourism.
            <br />
            Strengthening tourism through equitable partnerships.
          </p>
        </div>
        <div>
          <h4>Directories</h4>
          <Link to="/partnerships/explore">CBT enterprises</Link>
          <Link to="/partnerships/companies">Tourism companies</Link>
          <Link to="/partnerships/individuals">Individual members</Link>
        </div>
        <div>
          <h4>Connect</h4>
          <Link to="/partnerships/auth" search={{ mode: "register", type: "cbt" }}>
            CBT registration
          </Link>
          <Link to="/partnerships/auth" search={{ mode: "register", type: "company" }}>
            Company registration
          </Link>
          <Link to="/partnerships/auth" search={{ mode: "register", type: "individual" }}>
            Individual registration
          </Link>
        </div>
        <div>
          <h4>The network</h4>
          <Link to="/partnerships/about">About TravelogueX Partnerships</Link>
          <Link to="/partnerships/opportunities">Partnership exchange</Link>
          <Link to="/partnerships/certification">GCBTAS & certification</Link>
          <Link to="/partnerships/certification-application">Apply for certification</Link>
          <Link to="/partnerships/stories">Stories & knowledge</Link>
          <Link to="/partnerships/community">Global community</Link>
          <Link to="/partnerships/learning">Learning hub</Link>
          <Link to="/partnerships/events">Events & activities</Link>
          <Link to="/partnerships/membership">Membership & pricing</Link>
          <Link to="/partnerships/membership" hash="commercial-enquiry">
            Company listings & sponsorship
          </Link>
          <Link to="/partnerships/dashboard">My dashboard</Link>
          <Link to="/partnerships/privacy">Privacy notice (POPIA)</Link>
          <Link to="/partnerships/terms">Terms & conditions</Link>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} TravelogueX Partnerships</span>
        <span>Community-led. Globally connected.</span>
        <span>Discovery & partnerships. Not travel bookings.</span>
      </div>
    </footer>
  );
}
