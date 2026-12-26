import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard, FileText, MessageSquare, Heart, ClipboardList, Image, MapPin, Star, Search,
  Users, User, DollarSign, Wallet, Crown, Lock, Menu, Moon, Sun, DoorOpen, Megaphone, Building2, LifeBuoy, Ticket, Banknote, Store, Receipt, Link2, PenLine, BadgePercent, Handshake,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";

export type DashboardSection =
  | "overview" | "trips" | "bookings" | "quotes" | "links" | "inquiries" | "favorites" | "reviews" | "gallery"
  | "browse" | "community" | "history" | "groups"
  | "profile" | "consultancy" | "wallet" | "subscription" | "security"
  | "portal" | "creator" | "payouts" | "business" | "listings" | "support" | "articles" | "advertising" | "partnerships";

type Item = { id: DashboardSection; label: string; icon: LucideIcon; hint: string; to?: string };

export const DASHBOARD_MENU: { title: string; items: Item[] }[] = [
  {
    title: "Start here",
    items: [
      { id: "overview", label: "Overview", icon: LayoutDashboard, hint: "Your summary and quick actions" },
      { id: "portal", label: "My portal", icon: DoorOpen, hint: "What your portal gives you and how you earn" },
      { id: "creator", label: "Creator Studio", icon: Megaphone, hint: "Your links, followers, tier and earnings" },
      { id: "payouts", label: "Partner payouts", icon: Banknote, hint: "What you've earned, your bank account and monthly statements" },
      { id: "listings", label: "My listings", icon: Store, hint: "Your stays, tours, restaurants and food experiences" },
      { id: "business", label: "Business tools", icon: Building2, hint: "Verified badge, marketing and your listings" },
      { id: "advertising", label: "Advertising", icon: BadgePercent, hint: "Make an ad, pay for it and see how it does" },
      { id: "partnerships", label: "Partnerships", icon: Handshake, hint: "Offers and agreements between community enterprises and companies" },
    ],
  },
  {
    title: "My travels",
    items: [
      { id: "trips", label: "My trips", icon: FileText, hint: "Trips you've shared or planned with AI" },
      { id: "articles", label: "My articles", icon: PenLine, hint: "Articles you've written, your drafts and how they do" },
      { id: "bookings", label: "My bookings", icon: Ticket, hint: "Your tickets, stays and tours, kept private" },
      { id: "quotes", label: "Quotes", icon: Receipt, hint: "Quotes you send or receive. Bookings and payments are arranged directly with the agent." },
      { id: "links", label: "Links & WhatsApp", icon: Link2, hint: "Your own affiliate links, and WhatsApp enquiries on the Travel Agent plan" },
      { id: "inquiries", label: "Trip inquiries", icon: MessageSquare, hint: "Questions about your trips" },
      { id: "favorites", label: "Favourites", icon: Heart, hint: "Trips and articles you've saved" },
      { id: "reviews", label: "Experience reports", icon: ClipboardList, hint: "Report on places you've been" },
      { id: "gallery", label: "Photo gallery", icon: Image, hint: "Your trip photos" },
    ],
  },
  {
    title: "Explore",
    items: [
      { id: "browse", label: "Browse trips", icon: MapPin, hint: "Trips from other members" },
      { id: "community", label: "Community reviews", icon: Star, hint: "What members are saying" },
      { id: "history", label: "Search history", icon: Search, hint: "Your recent searches" },
    ],
  },
  {
    title: "Connect",
    items: [
      { id: "groups", label: "Messages & groups", icon: Users, hint: "Chats and travel groups" },
    ],
  },
  {
    title: "My account",
    items: [
      { id: "profile", label: "Profile", icon: User, hint: "Edit how others see you" },
      { id: "consultancy", label: "Consultancy", icon: DollarSign, hint: "Offer travel advice. Members pay you directly." },
      { id: "wallet", label: "Wallet", icon: Wallet, hint: "Earnings and payouts" },
      { id: "subscription", label: "Subscription", icon: Crown, hint: "Your plan and listings" },
      { id: "security", label: "Password & security", icon: Lock, hint: "Change your password" },
      { id: "support", label: "Help & support", icon: LifeBuoy, hint: "Ask our team for help" },
    ],
  },
];

export const ALL_SECTIONS = DASHBOARD_MENU.flatMap((g) => g.items);

/**
 * The menu for one portal: a first group named after the portal with Overview,
 * My portal and the portal's main sections, then the usual groups without them.
 */
export function buildMenu(portalTitle?: string, featured: DashboardSection[] = []): { title: string; items: Item[] }[] {
  if (!portalTitle) return DASHBOARD_MENU;
  const first: DashboardSection[] = ["overview", "portal", ...featured];
  const byId = new Map(ALL_SECTIONS.map((i) => [i.id, i]));
  const top = first.map((id) => byId.get(id)).filter((i): i is Item => !!i);
  const rest = DASHBOARD_MENU.map((g) => ({ ...g, items: g.items.filter((i) => !first.includes(i.id)) }))
    .filter((g) => g.items.length > 0);
  return [{ title: portalTitle, items: top }, ...rest];
}

type Props = {
  active: DashboardSection;
  onSelect: (s: DashboardSection) => void;
  badges?: Partial<Record<DashboardSection, number>>;
  darkMode: boolean;
  onToggleDark: () => void;
  /** Sections this member's portal doesn't use (e.g. Creator Studio for non-bloggers). */
  hidden?: DashboardSection[];
  /** Name of the portal, shown as the first menu group. */
  portalTitle?: string;
  /** The portal's main sections, listed first. */
  featured?: DashboardSection[];
};

const MenuList = ({ active, onSelect, badges, darkMode, onToggleDark, hidden, portalTitle, featured, onPicked }: Props & { onPicked?: () => void }) => (
  <nav aria-label="Dashboard menu" className="flex flex-col gap-4">
    {buildMenu(portalTitle, featured)
      .map((group) => ({ ...group, items: group.items.filter((it) => !hidden?.includes(it.id)) }))
      // A heading with nothing under it (Start here, once its items moved to the portal group) is left out.
      .filter((group) => group.items.length > 0)
      .map((group) => (
      <div key={group.title}>
        <p className="px-3 pb-1 text-[10px] font-body font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          {group.title}
        </p>
        <ul className="flex flex-col gap-0.5">
          {group.items.map(({ id, label, icon: Icon }) => {
            const isActive = active === id;
            const count = badges?.[id] ?? 0;
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => { onSelect(id); onPicked?.(); }}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-body transition-colors ${
                    isActive ? "bg-accent/15 text-accent font-semibold" : "text-foreground/80 hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="flex-1">{label}</span>
                  {count > 0 && (
                    <span className="rounded-full bg-destructive px-1.5 text-[10px] font-semibold leading-[18px] text-destructive-foreground">
                      {count}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    ))}
    <div className="border-t border-border pt-3 flex flex-col gap-1">
      <Link to="/trip/new" onClick={onPicked}>
        <Button className="w-full bg-accent text-accent-foreground hover:bg-gold-dark font-body text-sm">+ Share a new trip</Button>
      </Link>
      <button
        type="button"
        onClick={onToggleDark}
        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-body text-muted-foreground hover:bg-muted"
      >
        {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        {darkMode ? "Light mode" : "Dark mode"}
      </button>
    </div>
  </nav>
);

const DashboardSidebar = (props: Props) => {
  const [open, setOpen] = useState(false);
  const current = ALL_SECTIONS.find((s) => s.id === props.active);
  return (
    <>
      {/* Mobile and tablet: a menu button that opens a drawer */}
      <div className="lg:hidden mb-4">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" className="w-full justify-between font-body">
              <span className="flex items-center gap-2">
                {current && <current.icon className="h-4 w-4 text-accent" />}
                {current?.label ?? "Menu"}
              </span>
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Menu className="h-4 w-4" /> Menu
              </span>
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[290px] overflow-y-auto">
            <SheetHeader className="mb-4">
              <SheetTitle className="font-display">My TravelogueX</SheetTitle>
            </SheetHeader>
            <MenuList {...props} onPicked={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
      </div>
      {/* Desktop: a sticky side menu */}
      <aside className="hidden lg:block lg:sticky lg:top-32 self-start rounded-xl border border-border bg-card p-3 max-h-[calc(100vh-13rem)] overflow-y-auto">
        <MenuList {...props} />
      </aside>
    </>
  );
};

export default DashboardSidebar;
