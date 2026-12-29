import { useState } from "react";
import TrialBanner from "@/components/TrialBanner";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Search, User, LogOut, Shield, Menu, MessageSquare, ChevronDown, Compass, HandHeart, Newspaper, Users, Trophy,
  LayoutDashboard, MapPin, PenLine, BadgePercent, Crown, Sparkles, Building2, Handshake, Store, UtensilsCrossed, Bus, Ticket, type LucideIcon,
} from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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

  type NavItem = { label: string; href: string; icon: LucideIcon; desc: string };
  const exploreItems: NavItem[] = [
    { label: "Discover", href: "/discover", icon: Compass, desc: "Ideas, trending places and stories" },
    { label: "Search trips", href: "/search", icon: Search, desc: "Real trips shared by members" },
    { label: "Community-based tourism", href: "/community-tourism", icon: HandHeart, desc: "Stays and tours run by local communities" },
    { label: "Food tourism", href: "/food-tourism", icon: UtensilsCrossed, desc: "Restaurants, markets, wineries and cooking classes" },
    { label: "Things to do", href: "/things-to-do", icon: Ticket, desc: "Attractions, museums, shows, day trips and packages" },
    { label: "Transport", href: "/transport", icon: Bus, desc: "Car hire, transfers, buses, trains, ferries and flights" },
    { label: "Articles", href: "/travel-articles", icon: Newspaper, desc: "Travel guides written by members" },
  ];
  const communityItems: NavItem[] = [
    { label: "Members", href: "/directory", icon: Users, desc: "Find travellers, guides and agents" },
    { label: "Messages & groups", href: "/messages", icon: MessageSquare, desc: "Chats and community group chats" },
    { label: "Leaderboard", href: "/leaderboard", icon: Trophy, desc: "Top contributors" },
  ];
  const businessItems: NavItem[] = [
    { label: "Portals", href: "/portals", icon: Building2, desc: "For companies, agents and bloggers" },
    { label: "Partnerships", href: "/partnerships", icon: Handshake, desc: "Community enterprises and companies working together" },
    { label: "List your food business", href: "/food-partners", icon: Store, desc: "Restaurants, wineries, markets and classes" },
    { label: "Advertise with us", href: "/advertise", icon: BadgePercent, desc: "Put your business in front of travellers" },
  ];
  const accountItems: { label: string; href: string; icon: LucideIcon }[] = [
    { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { label: "Profile", href: "/dashboard?section=profile", icon: User },
    { label: "My trips", href: "/dashboard?section=trips", icon: MapPin },
    { label: "My articles", href: "/dashboard?section=articles", icon: PenLine },
    { label: "Advertising", href: "/dashboard?section=advertising", icon: BadgePercent },
    { label: "Plan & billing", href: "/dashboard?section=subscription", icon: Crown },
    ...(isAdmin ? [{ label: "Admin", href: "/admin", icon: Shield }] : []),
  ];

  const path = location.pathname;
  // Dashboard links differ only by their ?section=, so those compare the whole address.
  // The food pages sit side by side, so the group's own entry stands for all of them.
  const foodPage = path === "/restaurants" || path === "/food-experiences";
  const isActive = (href: string) =>
    (href === "/food-tourism" && foodPage) ||
    (    href.startsWith("/dashboard") ? path + location.search === href : path === href || path.startsWith(href + "/"));
  const groupActive = (items: NavItem[]) => items.some((i) => isActive(i.href));
  const unreadBadge = (cls: string) =>
    unreadCount > 0 ? (
      <span className={`min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold px-1 ${cls}`}>
        {unreadCount > 99 ? "99+" : unreadCount}
      </span>
    ) : null;

  const topLink = (active: boolean) =>
    `whitespace-nowrap px-3 py-2 text-sm font-medium rounded-md transition-colors flex items-center gap-1.5 relative outline-none ${
      active ? "text-foreground bg-secondary" : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
    }`;

  const groupMenu = (label: string, items: NavItem[]) => (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger className={topLink(groupActive(items))}>
        {label}
        {label === "Community" && unreadBadge("absolute -top-1 -right-1")}
        <ChevronDown className="h-3.5 w-3.5 opacity-70" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={8} className="w-80 p-2">
        {items.map((item) => (
          <DropdownMenuItem key={item.href} asChild className="p-0 focus:bg-secondary">
            <Link to={item.href} className={`flex items-start gap-3 rounded-md p-2.5 ${isActive(item.href) ? "bg-secondary" : ""}`}>
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-secondary text-accent">
                <item.icon className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  {item.label}
                  {item.href === "/messages" && unreadBadge("")}
                </span>
                <span className="block text-xs text-muted-foreground">{item.desc}</span>
              </span>
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const closeMobile = () => setMobileOpen(false);
  const mobileLink = (href: string, label: string, Icon: LucideIcon, badge = false) => (
    <Link
      key={href}
      to={href}
      onClick={closeMobile}
      className={`px-4 py-3 text-sm font-medium transition-colors flex items-center gap-2.5 min-h-[44px] ${
        isActive(href) ? "text-foreground bg-secondary" : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
      }`}
    >
      <Icon className="h-4 w-4" />
      {label}
      {badge && unreadBadge("ml-auto")}
    </Link>
  );
  const mobileHeading = (text: string) => (
    <p className="px-4 pt-4 pb-1 text-[11px] font-semibold uppercase tracking-wider text-accent">{text}</p>
  );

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
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger className="flex items-center gap-2 rounded-md px-1.5 py-1 outline-none hover:bg-secondary/50" aria-label="My account">
                  <Avatar className="h-7 w-7">
                    <AvatarImage src={member?.avatar_url ?? undefined} alt={member?.full_name ?? "User"} />
                    <AvatarFallback className="text-[10px] font-medium bg-primary text-primary-foreground">
                      {initials || <User className="h-3.5 w-3.5" />}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden sm:inline text-sm font-medium text-foreground max-w-[120px] truncate">
                    {member?.full_name ?? "My account"}
                  </span>
                  <ChevronDown className="hidden sm:inline h-3.5 w-3.5 text-muted-foreground" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" sideOffset={8} className="w-56">
                  <DropdownMenuLabel className="text-xs text-muted-foreground">My account</DropdownMenuLabel>
                  {accountItems.map((item) => (
                    <DropdownMenuItem key={item.href} asChild>
                      <Link to={item.href} className={`flex items-center gap-2.5 ${item.href === "/admin" ? "text-accent" : ""}`}>
                        <item.icon className="h-4 w-4" />
                        {item.label}
                        {item.href === "/dashboard" && unreadBadge("ml-auto")}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={handleSignOut} className="flex items-center gap-2.5">
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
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
            <SheetContent side="right" className="w-72 bg-card border-border p-0 overflow-y-auto">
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
                <div className="px-4 pt-2 pb-1">
                  <Link to="/ai-trip-builder" onClick={closeMobile}>
                    <Button className="w-full gap-2 bg-[#F97316] text-white hover:bg-[#EA580C]">
                      <Sparkles className="h-4 w-4" /> Plan a trip with AI
                    </Button>
                  </Link>
                </div>
                {mobileHeading("Explore")}
                {exploreItems.map((i) => mobileLink(i.href, i.label, i.icon))}
                {mobileHeading("Community")}
                {communityItems.map((i) => mobileLink(i.href, i.label, i.icon, i.href === "/messages"))}
                {mobileHeading("For business")}
                {businessItems.map((i) => mobileLink(i.href, i.label, i.icon))}
                {user && (
                  <>
                    {mobileHeading("My account")}
                    {accountItems.map((i) => mobileLink(i.href, i.label, i.icon, i.href === "/dashboard"))}
                  </>
                )}
                <Link to="/about" onClick={closeMobile} className="px-4 py-3 text-xs text-muted-foreground hover:text-foreground">
                  About TravelogueX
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
        {/* Desktop nav: grouped so the bar stays short */}
        <nav className="container hidden lg:flex items-center justify-center gap-1 border-t border-border py-2">
          {groupMenu("Explore", exploreItems)}
          {groupMenu("Community", communityItems)}
          {groupMenu("For business", businessItems)}
          <Link
            to="/ai-trip-builder"
            className={`ml-2 whitespace-nowrap px-4 py-2 text-sm font-semibold rounded-md flex items-center gap-1.5 text-white transition-colors ${
              isActive("/ai-trip-builder") ? "bg-[#EA580C]" : "bg-[#F97316] hover:bg-[#EA580C]"
            }`}
          >
            <Sparkles className="h-4 w-4" /> Plan a trip with AI
          </Link>
        </nav>
    </header>
  );
};

export default SiteHeader;
