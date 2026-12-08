import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { clearSessionAndSignOut, useSessionUser } from "@/lib/partnerships/auth-session";
import { useState } from "react";
import { Globe2, Menu, X, ArrowUpRight, Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

const links = [
  { to: "/partnerships/explore", label: "CBT enterprises directory" },
  { to: "/partnerships/companies", label: "Tourism companies directory" },
  { to: "/partnerships/individuals", label: "Individual members directory" },
  { to: "/partnerships/opportunities", label: "Partnership exchange" },
  { to: "/partnerships/certification", label: "GCBTAS certification" },
  { to: "/partnerships/community", label: "Global community" },
  { to: "/partnerships/learning", label: "Learning hub" },
  { to: "/partnerships/events", label: "Events & activities" },
  { to: "/partnerships/stories", label: "Stories & knowledge" },
  { to: "/partnerships/membership", label: "Membership & pricing" },
  { to: "/partnerships/about", label: "About TravelogueX Partnerships" },
] as const;

export function PlatformHeader() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const user = useSessionUser();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  async function signOut() {
    setBusy(true);
    try {
      await clearSessionAndSignOut(
        queryClient,
        () => supabase.auth.signOut(),
        () => navigate({ to: "/partnerships/auth", replace: true }),
      );
      setOpen(false);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Unable to sign out. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <header className="site-header">
      <div className="header-inner">
        <Link to="/partnerships" className="brand">
          <span className="brand-symbol">
            <Globe2 size={25} />
          </span>
          <span>
            TravelogueX <span className="text-primary">Partnerships</span>
            <small>THE COMMUNITY TOURISM NETWORK</small>
          </span>
        </Link>
        <div className="header-actions">
          {user ? (
            <>
              <Button variant="ghost" className="desktop-signin" disabled={busy} onClick={signOut}>
                Sign out
              </Button>
              <Button asChild>
                <Link to="/partnerships/dashboard">
                  My dashboard <ArrowUpRight />
                </Link>
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" asChild className="desktop-signin">
                <Link to="/partnerships/auth">Sign in</Link>
              </Button>
              <Button asChild>
                <Link to="/partnerships/auth" search={{ mode: "register" }}>
                  Join the network <ArrowUpRight />
                </Link>
              </Button>
            </>
          )}
          <Button
            variant="ghost"
            size="icon"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen(!open)}
            className="mobile-menu"
          >
            {open ? <X /> : <Menu />}
          </Button>
        </div>
      </div>
      <nav className="desktop-nav" aria-label="Main menu">
        {links.map((link) => (
          <Link key={link.to} to={link.to} activeProps={{ className: "nav-active" }}>
            {link.label}
          </Link>
        ))}
      </nav>
      {open && (
        <nav className="mobile-nav" aria-label="Main menu">
          {links.map((link) => (
            <Link key={link.to} to={link.to} onClick={() => setOpen(false)}>
              {link.label}
            </Link>
          ))}
          {user ? (
            <>
              <Link to="/partnerships/dashboard" onClick={() => setOpen(false)}>
                My dashboard
              </Link>
              <Button variant="ghost" disabled={busy} onClick={signOut}>
                Sign out
              </Button>
            </>
          ) : (
            <Link to="/partnerships/auth" onClick={() => setOpen(false)}>
              Sign in
            </Link>
          )}
        </nav>
      )}
    </header>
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
