import { useState } from "react";
import TrialBanner from "@/components/TrialBanner";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Search, User, Globe, LogOut, Shield, Menu, X, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMyMember } from "@/hooks/useConnections";
import { useUnreadInquiriesCount } from "@/hooks/useMessages";
import CurrencySwitcher from "@/components/CurrencySwitcher";
import NotificationBell from "@/components/NotificationBell";

const SiteHeader = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const { data: member } = useQuery({
    queryKey: ["header-member", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("members")
        .select("full_name, avatar_url")
        .eq("user_id", user!.id)
        .maybeSingle();
      return data;
    },
    enabled: !!user?.id,
    staleTime: 60_000,
  });

  const { data: isAdmin } = useQuery({
    queryKey: ["header-admin", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user!.id)
        .eq("role", "admin")
        .maybeSingle();
      return !!data;
    },
    enabled: !!user?.id,
    staleTime: 120_000,
  });

  const { data: myMember } = useMyMember();
  const { data: unreadCount = 0 } = useUnreadInquiriesCount(myMember?.id);

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  const initials =
    member?.full_name
      ?.split(" ")
      .map((n: string) => n[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() ?? "";

  const navLinks = [
    { label: "Discover", href: "/discover" },
    { label: "Search Trips", href: "/search" },
    { label: "AI Trip Builder", href: "/ai-trip-builder" },
    { label: "Members", href: "/directory" },
    { label: "Local Tourism", href: "/community-tourism" },
    { label: "Articles", href: "/travel-articles" },
    { label: "Portals", href: "/portals" },
    { label: "Leaderboard", href: "/leaderboard" },
    { label: "Dashboard", href: "/dashboard" },
    { label: "Messages & Groups", href: "/messages" },
    ...(isAdmin ? [{ label: "Admin", href: "/admin" }] : []),
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80 shadow-sm">
      <TrialBanner />
      <div className="container flex h-20 md:h-24 items-center justify-between py-2">
        <Link to="/" className="flex flex-col items-center justify-center leading-none" aria-label="TravelogueX home">
          <img src="/brand/logo-mark-on-dark.png" alt="" className="h-10 md:h-12 w-auto object-contain" />
          <span className="mt-1 font-display text-base md:text-lg font-bold tracking-tight" style={{ color: "#F5B03B" }}>TravelogueX</span>
        </Link>


        <div className="flex items-center gap-2">
          <Link to="/search" className="hidden sm:inline-flex">
            <Button variant="ghost" size="icon" className="text-muted-foreground">
              <Search className="h-4 w-4" />
            </Button>
          </Link>
          <CurrencySwitcher />
          {user ? (
            <>
              <NotificationBell />
              <Link to="/dashboard" className="flex items-center gap-2">
                <Avatar className="h-7 w-7">
                  <AvatarImage src={member?.avatar_url ?? undefined} alt={member?.full_name ?? "User"} />
                  <AvatarFallback className="text-[10px] font-medium bg-primary text-primary-foreground">
                    {initials || <User className="h-3.5 w-3.5" />}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden sm:inline text-sm font-medium text-foreground max-w-[120px] truncate">
                  {member?.full_name ?? "My Account"}
                </span>
              </Link>
              <Button
                variant="outline"
                size="sm"
                onClick={handleSignOut}
                className="hidden sm:inline-flex font-body text-sm gap-1.5"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </Button>
            </>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <Link to="/login">
                <Button variant="outline" size="sm" className="font-body text-sm">
                  Sign In
                </Button>
              </Link>
              <Link to="/register">
                <Button size="sm" className="font-body text-sm bg-accent text-accent-foreground hover:bg-gold-dark">
                  Register
                </Button>
              </Link>
            </div>
          )}

          {/* Mobile hamburger */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden text-muted-foreground">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72 bg-card border-border p-0">
              <div className="flex items-center justify-between p-4 border-b border-border">
                <div className="flex flex-col items-center leading-none">
                  <img src="/brand/logo-mark-on-dark.png" alt="" className="h-9 w-auto object-contain" />
                  <span className="mt-1 font-display text-sm font-bold" style={{ color: "#F5B03B" }}>TravelogueX</span>
                </div>
              </div>

              {user && member && (
                <div className="p-4 border-b border-border">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-9 w-9">
                      <AvatarImage src={member.avatar_url ?? undefined} alt={member.full_name ?? "User"} />
                      <AvatarFallback className="text-xs font-medium bg-primary text-primary-foreground">
                        {initials || <User className="h-4 w-4" />}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{member.full_name}</p>
                      <p className="text-xs text-muted-foreground">Member</p>
                    </div>
                  </div>
                </div>
              )}

              <nav className="flex flex-col py-2">
                {navLinks.map((link) => (
                  <Link
                    key={link.href}
                    to={link.href}
                    onClick={() => setMobileOpen(false)}
                    className={`px-4 py-3 text-sm font-medium transition-colors flex items-center gap-2.5 relative ${
                      link.href === "/admin"
                        ? location.pathname === link.href
                          ? "text-accent bg-accent/10"
                          : "text-accent hover:bg-accent/10"
                        : location.pathname === link.href
                          ? "text-foreground bg-secondary"
                          : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                    }`}
                  >
                    {link.href === "/admin" && <Shield className="h-4 w-4" />}
                    {link.href === "/search" && <Search className="h-4 w-4" />}
                    {link.href === "/messages" && <MessageSquare className="h-4 w-4" />}
                    {link.label}
                    {(link.href === "/messages" || link.href === "/dashboard") && unreadCount > 0 && (
                      <span className="ml-auto min-w-[20px] h-[20px] flex items-center justify-center rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold px-1">
                        {unreadCount > 99 ? "99+" : unreadCount}
                      </span>
                    )}
                  </Link>
                ))}
                {/* About lives in the footer on desktop; on phones it's a small link here. */}
                <Link
                  to="/about"
                  onClick={() => setMobileOpen(false)}
                  className="px-4 py-2 text-xs text-muted-foreground hover:text-foreground"
                >
                  About TravelogueX
                </Link>
                <Link
                  to="/advertise"
                  onClick={() => setMobileOpen(false)}
                  className="px-4 py-2 text-xs text-muted-foreground hover:text-foreground"
                >
                  Advertise with us
                </Link>
              </nav>

              <div className="mt-auto border-t border-border p-4 space-y-2">
                {user ? (
                  <Button
                    variant="outline"
                    className="w-full font-body text-sm gap-1.5"
                    onClick={() => {
                      handleSignOut();
                      setMobileOpen(false);
                    }}
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </Button>
                ) : (
                  <>
                    <Link to="/login" onClick={() => setMobileOpen(false)}>
                      <Button variant="outline" className="w-full font-body text-sm">
                        Sign In
                      </Button>
                    </Link>
                    <Link to="/register" onClick={() => setMobileOpen(false)}>
                      <Button className="w-full font-body text-sm bg-accent text-accent-foreground hover:bg-gold-dark">
                        Register
                      </Button>
                    </Link>
                  </>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
        {/* Desktop nav */}
        <nav className="container hidden lg:flex items-center justify-center gap-1 border-t border-border py-2">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              to={link.href}
              className={`whitespace-nowrap px-2 py-2 text-[13px] xl:px-3 xl:text-sm font-medium rounded-md transition-colors flex items-center gap-1.5 relative ${
                link.href === "/admin"
                  ? location.pathname === link.href
                    ? "text-accent bg-accent/10 border border-accent/30"
                    : "text-accent hover:bg-accent/10 border border-accent/20"
                  : location.pathname === link.href
                    ? "text-foreground bg-secondary"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
              }`}
            >
              {link.href === "/admin" && <Shield className="h-3.5 w-3.5" />}
              {link.href === "/messages" && <MessageSquare className="h-3.5 w-3.5" />}
              {link.label}
              {(link.href === "/messages" || link.href === "/dashboard") && unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold px-1">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </Link>
          ))}
        </nav>
    </header>
  );
};

export default SiteHeader;
