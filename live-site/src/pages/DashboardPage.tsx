import { useState, useEffect, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import { RECOVERY_FLAG } from "@/lib/recoveryLockout";
import {
  FileText, User, MessageSquare, Settings, Plus, Star, TrendingUp,
  DollarSign, Users, Shield, Pencil, Package, Sparkles, Trash2,
  Calendar, Search, Image, ClipboardList, Moon, Sun, Globe, Lock, Crown, Award, MapPin, Heart, Wallet,
  Megaphone, DoorOpen, Ticket, Receipt, Store, Building2, BadgeCheck, Banknote, Link2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import SiteHeader from "@/components/SiteHeader";
import DashboardGroupsCard from "@/components/groups/DashboardGroupsCard";
import DashboardSidebar, { ALL_SECTIONS, type DashboardSection } from "@/components/dashboard/DashboardSidebar";
import SiteFooter from "@/components/SiteFooter";
import { addTripStats } from "@/lib/memberStats";
import type { DbMember } from "@/hooks/useMembers";
import TripCard from "@/components/TripCard";
import QuotesTab from "@/components/dashboard/QuotesTab";
import AgentLinksTab from "@/components/dashboard/AgentLinksTab";
import FreeWeekPlanCard from "@/components/dashboard/FreeWeekPlanCard";
import MemberAvatar from "@/components/MemberAvatar";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import SearchHistoryTab from "@/components/dashboard/SearchHistoryTab";
import TripReviewsTab from "@/components/dashboard/TripReviewsTab";
import TripGalleryTab from "@/components/dashboard/TripGalleryTab";
import CommunityReviewsTab from "@/components/dashboard/CommunityReviewsTab";
import CommunityTripsTab from "@/components/dashboard/CommunityTripsTab";
import TripInquiriesTab from "@/components/dashboard/TripInquiriesTab";
import FavoriteTripsTab from "@/components/dashboard/FavoriteTripsTab";
import ProfileEditCard from "@/components/dashboard/ProfileEditCard";
import WalletTab from "@/components/dashboard/WalletTab";
import MyBookingsTab from "@/components/dashboard/MyBookingsTab";
import PasswordChangeCard from "@/components/dashboard/PasswordChangeCard";
import CreatorStudioTab from "@/components/dashboard/CreatorStudioTab";
import CreatorPayoutsTab from "@/components/dashboard/CreatorPayoutsTab";
import MyPortalTab from "@/components/dashboard/MyPortalTab";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { PORTAL_FEATURED_SECTIONS, PORTAL_PLAN_RANK, effectivePortal, hiddenSectionsFor, isPortalId, portalActions, readAdminPortalView, saveAdminPortalView } from "@/lib/portalView";
import { PORTALS, getPortal } from "@/lib/portals";
import { getProfileCategoryLabel } from "@/lib/profileCategories";
import { useMyTrips, useDeleteTrip } from "@/hooks/useTrips";
import { useMyFavoriteTrips } from "@/hooks/useFavoriteTrips";
import { useUnreadInquiriesCount } from "@/hooks/useMessages";
import { useSubscriptionStatus } from "@/hooks/useSubscriptionStatus";
import { useSubscriptionPackages } from "@/hooks/useSubscriptionPackages";
import { MEMBER_COLUMNS } from "@/lib/dbColumns";
import { useMyPlan } from "@/hooks/usePlan";
import SupportTab from "@/components/dashboard/SupportTab";
import BusinessTab from "@/components/dashboard/BusinessTab";
import PrioritySlotsCard from "@/components/dashboard/PrioritySlotsCard";
import CompanyListingsTab from "@/components/dashboard/CompanyListingsTab";
import { useFormatFromEur, useCurrency } from "@/contexts/CurrencyContext";
import { getClassificationLabel } from "@/lib/mockData";
import {
  SUPPORTED_CONSULTANCY_CURRENCIES,
  CONSULTANCY_CURRENCY_LABELS,
  toConsultancyCurrency,
  formatFeePct,
  formatMoney,
  getConversionNote,
  getMinRate,
  getPayout,
  getPlatformFee,
  validateRate,
} from "@/lib/consultancyPricing";
import { useConsultationFeeRate } from "@/hooks/useWallet";
import { formatDay } from "@/lib/formatDay";

const MyTripsSection = ({ aiTrips, handleDeleteAiTrip, isPaidUser, userId }: { aiTrips: any[]; handleDeleteAiTrip: (id: string) => void; isPaidUser: boolean; userId?: string }) => {
  const { data: myTrips, isLoading } = useMyTrips();
  const { data: favoriteTrips } = useMyFavoriteTrips();
  const deleteTrip = useDeleteTrip();
  const queryClient = useQueryClient();
  const [showOnlyFavorites, setShowOnlyFavorites] = useState(false);
  const [aiQuery, setAiQuery] = useState("");

  const visibleAiTrips = useMemo(() => {
    const q = aiQuery.trim().toLowerCase();
    if (!q) return aiTrips;
    return aiTrips.filter((t) => {
      const countries: string[] = t.trip_data?.countries ?? [];
      const locations: string[] = t.trip_data?.locations ?? [];
      return (
        (t.title ?? "").toLowerCase().includes(q) ||
        countries.some((c) => (c ?? "").toLowerCase().includes(q)) ||
        locations.some((l) => (l ?? "").toLowerCase().includes(q))
      );
    });
  }, [aiTrips, aiQuery]);

  const favoriteIds = useMemo(
    () => new Set((favoriteTrips ?? []).map((t) => t.id)),
    [favoriteTrips]
  );

  const visibleTrips = useMemo(() => {
    if (!myTrips) return [];
    return showOnlyFavorites
      ? myTrips.filter((t) => favoriteIds.has(t.id))
      : myTrips;
  }, [myTrips, showOnlyFavorites, favoriteIds]);

  const favoritesCount = useMemo(
    () => (myTrips ?? []).filter((t) => favoriteIds.has(t.id)).length,
    [myTrips, favoriteIds]
  );

  const toggleFavorite = async (tripId: string, tripTitle: string) => {
    if (!userId) return;
    const isFav = favoriteIds.has(tripId);
    if (isFav) {
      await supabase.from("trip_bookmarks").delete().eq("trip_id", tripId).eq("user_id", userId);
    } else {
      await supabase.from("trip_bookmarks").insert({ trip_id: tripId, user_id: userId });
    }
    queryClient.invalidateQueries({ queryKey: ["my-favorite-trips"] });
    toast({
      title: isFav ? "Removed from favorites" : "Added to favorites",
      description: tripTitle,
    });
  };

  return (
    <div className="mt-4 space-y-8">
      {/* User-posted trips */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-accent" />
            <h2 className="font-display text-lg font-semibold text-foreground">Your Posted Trips</h2>
          </div>
          <div className="flex items-center gap-2">
            {/* Favorites filter */}
            <div className="flex items-center rounded-md border border-border bg-card overflow-hidden">
              <button
                type="button"
                onClick={() => setShowOnlyFavorites(false)}
                className={`text-[11px] font-body px-2.5 py-1 transition-colors ${
                  !showOnlyFavorites
                    ? "bg-accent/15 text-accent"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                aria-pressed={!showOnlyFavorites}
              >
                All ({myTrips?.length ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setShowOnlyFavorites(true)}
                className={`text-[11px] font-body px-2.5 py-1 flex items-center gap-1 transition-colors border-l border-border ${
                  showOnlyFavorites
                    ? "bg-accent/15 text-accent"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                aria-pressed={showOnlyFavorites}
              >
                <Star className={`h-3 w-3 ${showOnlyFavorites ? "fill-accent" : ""}`} />
                Favorites ({favoritesCount})
              </button>
            </div>
            <Link to="/trip/new">
              <Button size="sm" className="bg-accent text-accent-foreground hover:bg-gold-dark font-body text-xs gap-1.5">
                <Plus className="h-3 w-3" /> New Trip
              </Button>
            </Link>
          </div>
        </div>
        {isLoading ? (
          <p className="text-sm text-muted-foreground font-body py-4 text-center">Loading trips…</p>
        ) : visibleTrips.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleTrips.map((trip) => {
              const isFav = favoriteIds.has(trip.id);
              return (
                <div key={trip.id} className="bg-card border border-border rounded-lg p-5 relative group">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <Link to={`/trip/${trip.id}`} className="flex-1">
                      <h3 className="font-display text-sm font-semibold text-card-foreground hover:text-accent transition-colors">{trip.title}</h3>
                    </Link>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0"
                        onClick={() => toggleFavorite(trip.id, trip.title)}
                        aria-label={isFav ? "Remove from favorites" : "Add to favorites"}
                        title={isFav ? "Remove from favorites" : "Add to favorites"}
                      >
                        <Star className={`h-3.5 w-3.5 ${isFav ? "fill-accent text-accent" : "text-muted-foreground"}`} />
                      </Button>
                      <Badge variant={trip.is_public ? "secondary" : "outline"} className="text-[10px]">
                        {trip.is_public ? "Public" : "Private"}
                      </Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="opacity-0 group-hover:opacity-100 text-destructive h-7 w-7 p-0"
                        onClick={() => deleteTrip.mutate(trip.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  {trip.countries.length > 0 && (
                    <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                      <MapPin className="h-2.5 w-2.5" /> {trip.countries.join(", ")}
                    </p>
                  )}
                  <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                    <span>{trip.total_days} days</span>
                    {trip.classifications.length > 0 && (
                      <span>{trip.classifications.slice(0, 2).map(getClassificationLabel).join(", ")}</span>
                    )}
                    <span>{formatDay(trip.created_at)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : showOnlyFavorites ? (
          <div className="text-center py-8 bg-card border border-border rounded-lg">
            <Star className="h-5 w-5 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground font-body mb-1">No favorited trips in your posted list.</p>
            <p className="text-xs text-muted-foreground font-body mb-3">Tap the star on any trip above to favorite it.</p>
            <Button variant="outline" size="sm" className="font-body text-xs" onClick={() => setShowOnlyFavorites(false)}>Show all trips</Button>
          </div>
        ) : (
          <div className="text-center py-8 bg-card border border-border rounded-lg">
            <FileText className="h-5 w-5 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground font-body mb-3">No trips posted yet.</p>
            <Link to="/trip/new"><Button variant="outline" className="font-body text-sm"><Plus className="h-3.5 w-3.5 mr-1.5" /> Create Your First Trip</Button></Link>
          </div>
        )}
      </div>

      {/* AI trips */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-accent" />
            <h2 className="font-display text-lg font-semibold text-foreground">AI-Built Trips</h2>
            <Badge className="bg-primary/10 text-primary border-primary/20 text-[10px]">Private</Badge>
          </div>
          {aiTrips.length > 0 && (
            <div className="relative w-full sm:w-64">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
                placeholder="Search your AI trips…"
                aria-label="Search your AI-built trips"
                className="pl-8 h-8 text-xs font-body"
              />
            </div>
          )}
        </div>
        {visibleAiTrips.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleAiTrips.map((trip) => (
              <div key={trip.id} className="bg-card border border-border rounded-lg p-5 relative group">
                <div className="flex items-start justify-between gap-3 mb-2">
                  <Link to={`/ai-trip/${trip.id}`} className="flex items-center gap-2 min-w-0">
                    <Badge className="bg-primary/10 text-primary border-primary/20 text-[10px] gap-1 shrink-0"><Sparkles className="h-2.5 w-2.5" /> AI-Built</Badge>
                    <h3 className="font-display text-sm font-semibold text-card-foreground hover:text-accent transition-colors truncate">{trip.title}</h3>
                  </Link>
                  <Button variant="ghost" size="sm" className="opacity-0 group-hover:opacity-100 text-destructive h-7 w-7 p-0" onClick={() => handleDeleteAiTrip(trip.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
                {trip.trip_data?.countries && <p className="text-xs text-muted-foreground mb-1">{trip.trip_data.countries.join(", ")}</p>}
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                    <Calendar className="h-2.5 w-2.5" /> Generated {formatDay(trip.created_at)}
                  </p>
                  <Link to={`/ai-trip/${trip.id}`}>
                    <Button variant="outline" size="sm" className="h-7 text-[10px] font-body">View plan</Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        ) : aiTrips.length > 0 ? (
          <div className="text-center py-8 bg-card border border-border rounded-lg">
            <Search className="h-5 w-5 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground font-body mb-3">No AI trips match “{aiQuery}”.</p>
            <Button variant="outline" size="sm" className="font-body text-xs" onClick={() => setAiQuery("")}>Clear search</Button>
          </div>
        ) : (
          <div className="text-center py-8 bg-card border border-border rounded-lg">
            <Sparkles className="h-5 w-5 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground font-body mb-3">No AI-built trips yet.</p>
            {isPaidUser ? (
              <Link to="/ai-trip-builder"><Button variant="outline" className="font-body text-sm"><Sparkles className="h-3.5 w-3.5 mr-1.5" /> Build Your First AI Trip</Button></Link>
            ) : (
              <p className="text-xs text-muted-foreground font-body">Upgrade to premium to use the AI Trip Builder.</p>
            )}
          </div>
        )}
      </div>

    </div>
  );
};

/** Complimentary owner plans run for decades: say so instead of showing a date 100 years away. */
const planExpiryLabel = (expiresAt: string) => {
  const d = new Date(expiresAt);
  if (d.getFullYear() - new Date().getFullYear() > 20) return "No expiry";
  return `Expires ${d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
};

const PORTAL_ACTION_ICONS: Record<string, LucideIcon> = {
  plus: Plus, sparkles: Sparkles, search: Search, dollar: DollarSign, ticket: Ticket, users: Users,
  megaphone: Megaphone, banknote: Banknote, user: User, message: MessageSquare, receipt: Receipt,
  crown: Crown, store: Store, building: Building2, badge: BadgeCheck, link: Link2,
};

const DashboardPage = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const focusParam = searchParams.get("focus");
  const sectionParam = searchParams.get("section") as DashboardSection | null;
  const section: DashboardSection =
    focusParam === "password" ? "security"
    : sectionParam && ALL_SECTIONS.some((x) => x.id === sectionParam) ? sectionParam
    : "overview";
  // Admins can view the dashboard as any portal (?portal=travel_agent, or the switch below).
  const isAdmin = useIsAdmin();
  const portalParam = searchParams.get("portal");
  const [adminPortal, setAdminPortalState] = useState<string | null>(() => readAdminPortalView());
  const setAdminPortal = (p: string | null) => {
    setAdminPortalState(p);
    saveAdminPortalView(p);
  };
  useEffect(() => {
    if (isAdmin && isPortalId(portalParam) && portalParam !== adminPortal) setAdminPortal(portalParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, portalParam]);
  const goTo = (next: DashboardSection, extra?: Record<string, string>) => {
    const params = new URLSearchParams(extra);
    if (next !== "overview") params.set("section", next);
    setSearchParams(params);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  // Recovery-mode lock: when the user arrived via the password-reset link
  // auto-redirect (?focus=password + recovery flag), restrict the dashboard
  // to ONLY show the password card until they complete the change. The
  // PasswordChangeCard owns the enforcement (sign-out on unmount, etc.) —
  // we just render a stripped-down view so other UI doesn't tempt navigation.
  const [recoveryLock, setRecoveryLock] = useState(() => {
    if (focusParam !== "password") return false;
    if (typeof sessionStorage === "undefined") return false;
    return sessionStorage.getItem(RECOVERY_FLAG) === "1";
  });
  // Release the lock once the password is updated (the card clears the flag).
  useEffect(() => {
    if (!recoveryLock) return;
    const interval = window.setInterval(() => {
      if (sessionStorage.getItem(RECOVERY_FLAG) !== "1") {
        setRecoveryLock(false);
      }
    }, 500);
    return () => window.clearInterval(interval);
  }, [recoveryLock]);

  // Route guard: once the recovery lock is lifted (either by a successful
  // password update or by the flag being cleared elsewhere), strip the
  // ?focus=password query param so a refresh / back-navigation doesn't try
  // to re-enter recovery mode and so the URL accurately reflects state.
  // Runs on every render where focus=password is in the URL but the lock
  // is no longer active OR the recovery flag is gone.
  useEffect(() => {
    if (focusParam !== "password") return;
    const flagStillSet =
      typeof sessionStorage !== "undefined" &&
      sessionStorage.getItem(RECOVERY_FLAG) === "1";
    if (recoveryLock && flagStillSet) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("focus");
        return next;
      },
      { replace: true }
    );
  }, [focusParam, recoveryLock, setSearchParams]);

  const [member, setMember] = useState<any>(null);
  const [memberLoading, setMemberLoading] = useState(true);

  // Dark mode toggle
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("dashboard-dark-mode") === "true");
  useEffect(() => { localStorage.setItem("dashboard-dark-mode", String(darkMode)); }, [darkMode]);

  // Subscription & priority data
  // Premium status comes from the shared hook so every page agrees.
  const { isPaid: isPaidUser, subscription: activeSubscription } = useSubscriptionStatus();
  const [prioritySlots, setPrioritySlots] = useState<any[]>([]);
  const [packages, setPackages] = useState<any[]>([]);
  const fmtEur = useFormatFromEur();
  const { convert, format: fmtCcy, currency: displayCcy } = useCurrency();
  const { premium: premiumPrice, ready: premiumReady } = useSubscriptionPackages();
  const { rank: planRank } = useMyPlan();
  // The portal this dashboard shows: the member's own, or the one an admin chose to view.
  const portal = effectivePortal(member?.profile_category, isAdmin, adminPortal);
  // An admin looking at another portal sees exactly what that portal's members get on its plan.
  const viewingAs = isAdmin && !!member && portal !== member.profile_category;
  const hiddenSections = (
    viewingAs ? hiddenSectionsFor(portal, PORTAL_PLAN_RANK[portal] ?? 1)
    : isAdmin ? []
    : hiddenSectionsFor(member?.profile_category ?? "traveler", planRank)
  ) as DashboardSection[];
  const portalInfo = getPortal(portal);

  // Shield rating
  const [avgRating, setAvgRating] = useState<number>(0);
  const [ratingCount, setRatingCount] = useState(0);
  const [shieldScore, setShieldScore] = useState(0);

  // AI trips
  const [aiTrips, setAiTrips] = useState<any[]>([]);

  // Messages count
  const [unreadMessages, setUnreadMessages] = useState(0);
  const { data: realtimeUnread = 0 } = useUnreadInquiriesCount(member?.id);

  useEffect(() => {
    if (!user) return;
    const fetchAll = async () => {
      // Fetch member
      const { data: memberRow } = await supabase
        .from("members")
        .select(MEMBER_COLUMNS)
        .eq("user_id", user.id)
        .maybeSingle();
      // Contact details aren't readable directly; the owner gets them from get_member_contact.
      let memberData: any = memberRow ? (await addTripStats([memberRow as unknown as DbMember]))[0] : memberRow;
      if (memberRow) {
        try {
          const { data: contactRows } = await (supabase.rpc as any)("get_member_contact", { _member: (memberRow as any).id });
          memberData = { ...memberData, ...(contactRows?.[0] ?? {}) };
        } catch {
          // Contact details are optional here; the dashboard still works without them.
        }
      }
      setMember(memberData);
      setMemberLoading(false);

      if (!memberData) return;

      const now = new Date().toISOString();

      // Fetch priority listing slots (separate from premium)
      const { data: prioSubs } = await supabase
        .from("priority_subscriptions")
        .select("*")
        .eq("member_id", memberData.id)
        .eq("payment_status", "completed")
        .gte("expires_at", now)
        .order("created_at", { ascending: false });
      setPrioritySlots(prioSubs || []);

      // Fetch member ratings
      const { data: ratings } = await supabase
        .from("member_ratings")
        .select("rating")
        .eq("member_id", memberData.id);
      if (ratings && ratings.length > 0) {
        const avg = ratings.reduce((s: number, r: any) => s + r.rating, 0) / ratings.length;
        setAvgRating(Math.round(avg * 10) / 10);
        setRatingCount(ratings.length);
      }

      // Compute shield score (1-5): based on trip_count, countries, ratings
      const tripCount = memberData.trip_count || 0;
      const countryCount = (memberData.countries_visited || []).length;
      const rAvg = ratings && ratings.length > 0
        ? ratings.reduce((s: number, r: any) => s + r.rating, 0) / ratings.length
        : 0;
      const raw = Math.min(5, (tripCount * 0.3 + countryCount * 0.2 + rAvg * 0.5));
      setShieldScore(Math.max(1, Math.round(raw)));

      // Fetch AI trips
      const { data: trips } = await supabase
        .from("ai_trips")
        .select("*")
        .order("created_at", { ascending: false });
      setAiTrips(trips || []);

      // Unread messages count (initial, realtime hook takes over)
      const { data: msgs } = await supabase
        .from("private_messages")
        .select("id")
        .eq("receiver_id", memberData.id)
        .eq("read", false);
      setUnreadMessages(msgs?.length || 0);

      // Fetch packages
      const { data: pkgs } = await supabase
        .from("subscription_packages")
        .select("*")
        .eq("is_active", true)
        .order("price", { ascending: true });
      // Show the membership plans that fit this portal; extra priority slots are sold on /subscription.
      // Travel Agents see their monthly plan in place of the Creator plan.
      const isAgent = memberData.profile_category === "travel_agent";
      const types = isAgent ? ["premium", "agent", "business"] : ["premium", "bundle", "business"];
      setPackages((pkgs || []).filter((p: any) => types.includes(p.package_type) && Number(p.price) > 0));
    };
    fetchAll();
  }, [user]);

  const handleDeleteAiTrip = async (tripId: string) => {
    await (supabase.from("ai_trips") as any).delete().eq("id", tripId);
    setAiTrips((prev) => prev.filter((t) => t.id !== tripId));
    toast({ title: "AI trip deleted" });
  };

  // Consultancy state — paid-only on the platform.
  // Free / "Both" options were removed: every paid session goes through the
  // platform payment gateway. TravelogueX withholds a 2.5% transaction fee from
  // the session price; consultants receive the remainder in their wallet.
  const [isEditing, setIsEditing] = useState(false);
  const [consultancyAvailable, setConsultancyAvailable] = useState(false);
  const [consultancyRate, setConsultancyRate] = useState("");
  const [consultancyCurrency, setConsultancyCurrency] = useState("USD");
  const [consultancyDescription, setConsultancyDescription] = useState("");
  const [rateError, setRateError] = useState<string | null>(null);

  const feeRate = useConsultationFeeRate();
  const feePctLabel = formatFeePct(feeRate);
  const numericRate = consultancyRate ? parseFloat(consultancyRate) : NaN;
  const minRate = getMinRate(consultancyCurrency);
  const platformFee = !Number.isNaN(numericRate) ? getPlatformFee(numericRate, consultancyCurrency, feeRate) : 0;
  const payoutPreview = !Number.isNaN(numericRate) && numericRate >= minRate
    ? getPayout(numericRate, consultancyCurrency, feeRate)
    : null;

  useEffect(() => {
    if (!member) return;
    setConsultancyAvailable(member.consultancy_available ?? false);
    setConsultancyRate(member.consultancy_rate?.toString() ?? "");
    setConsultancyCurrency(toConsultancyCurrency(member.consultancy_currency, "USD"));
    setConsultancyDescription(member.consultancy_description ?? "");
    setRateError(null);
  }, [member]);

  const handleSaveConsultancy = async () => {
    if (!member) return;
    if (consultancyAvailable) {
      const err = validateRate(numericRate, consultancyCurrency);
      if (err) {
        setRateError(err);
        toast({ title: "Rate too low", description: err, variant: "destructive" });
        return;
      }
    }
    const updates = {
      consultancy_available: consultancyAvailable,
      // Always paid — the Free option is no longer offered on the platform.
      consultancy_type: "paid",
      consultancy_rate: consultancyAvailable ? numericRate : null,
      consultancy_currency: consultancyCurrency,
      consultancy_description: consultancyDescription.trim() || null,
    };
    const { error } = await supabase.from("members").update(updates).eq("id", member.id);
    if (error) {
      toast({ title: "Save failed", description: error.message, variant: "destructive" });
      return;
    }
    setMember({ ...member, ...updates });
    setIsEditing(false);
    setRateError(null);
    toast({ title: "Consultancy settings saved" });
  };

  // Recovery-lock view: short-circuit to a stripped-down dashboard that ONLY
  // exposes the password card. Prevents the user from navigating elsewhere
  // while their elevated recovery session is still active.
  if (recoveryLock) {
    return (
      <div className={`min-h-screen flex flex-col ${darkMode ? "dark" : ""}`}>
        <div className="bg-background text-foreground min-h-screen flex flex-col">
          <div className="container py-8 flex-1 max-w-xl mx-auto w-full">
            <div className="mb-6">
              <p className="text-xs font-body font-semibold uppercase tracking-[0.2em] text-accent mb-1">
                Reset Password
              </p>
              <h1 className="font-display text-2xl font-bold text-foreground">
                Finish setting your new password
              </h1>
              <p className="text-sm text-muted-foreground font-body mt-1">
                You're signed in via your reset email. Update your password to
                unlock the rest of your account.
              </p>
            </div>
            <PasswordChangeCard autoFocus />
          </div>
        </div>
      </div>
    );
  }

  const actionCard = (opts: { to?: string; section?: DashboardSection; icon: LucideIcon; title: string; text: string; locked?: boolean; highlight?: boolean; badge?: number }) => {
    const Icon = opts.icon;
    const inner = (
      <>
        <div className="flex items-center gap-2 mb-1">
          <span className={`flex h-8 w-8 items-center justify-center rounded-full ${opts.highlight ? "bg-accent text-accent-foreground" : "bg-accent/15 text-accent"}`}>
            {opts.locked ? <Lock className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
          </span>
          <h3 className="font-display text-sm font-semibold text-foreground flex-1">{opts.title}</h3>
          {!!opts.badge && <Badge className="bg-destructive text-destructive-foreground text-[10px]">{opts.badge}</Badge>}
        </div>
        <p className="text-xs text-muted-foreground font-body">{opts.locked ? "Premium feature. Upgrade to unlock." : opts.text}</p>
      </>
    );
    const cls = `block text-left w-full bg-card border rounded-xl p-4 transition-colors hover:border-accent/50 ${opts.highlight ? "border-accent/40" : "border-border"}`;
    if (opts.locked) return <Link to="/subscription" className={`${cls} opacity-70`}>{inner}</Link>;
    if (opts.to) return <Link to={opts.to} className={cls}>{inner}</Link>;
    return <button type="button" onClick={() => goTo(opts.section!)} className={cls}>{inner}</button>;
  };

  const sectionMeta = ALL_SECTIONS.find((s) => s.id === section);

  return (
    <div className={`min-h-screen flex flex-col ${darkMode ? "dark" : ""}`}>
      <div className="bg-background text-foreground min-h-screen flex flex-col">
      <SiteHeader />
      <div className="container py-8 flex-1">
        {memberLoading ? (
          <p className="text-sm text-muted-foreground font-body py-8 text-center">Loading your profile…</p>
        ) : !member ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground font-body">No member profile found. Complete your profile to participate as a member.</p>
            <Link to="/complete-profile"><Button className="mt-4 bg-accent text-accent-foreground hover:bg-gold-dark font-body text-sm">Complete Profile</Button></Link>
          </div>
        ) : (
        <>
        {isAdmin && (
          <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-accent/40 bg-accent/5 p-3 text-sm" data-testid="admin-portal-switch">
            <span className="font-semibold text-foreground">Admin: view the dashboard as</span>
            {PORTALS.map((p) => (
              <Button
                key={p.id}
                size="sm"
                variant={portal === p.id ? "default" : "outline"}
                className={portal === p.id ? "bg-accent text-accent-foreground hover:bg-gold-dark" : ""}
                onClick={() => setAdminPortal(p.id === member.profile_category ? null : p.id)}
              >
                {p.name}
              </Button>
            ))}
            <span className="text-xs text-muted-foreground">Only your view changes. Your own account stays {getProfileCategoryLabel(member.profile_category)}.</span>
          </div>
        )}
        {/* Header: photo banner */}
        <div className="relative mb-6 overflow-hidden rounded-2xl">
          <img
            src="/images/halong.jpg"
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[hsl(210,25%,8%)]/95 via-[hsl(210,25%,8%)]/75 to-[hsl(210,25%,8%)]/30" />
        <div className="relative flex flex-col gap-4 p-6 md:flex-row md:items-end md:justify-between md:p-7 md:pt-10 text-white">
          <div className="flex items-start gap-4">
            <MemberAvatar
              currentUrl={member.avatar_url}
              memberId={member.id}
              fallbackInitials={member.full_name?.split(" ").map((n: string) => n[0]).join("").slice(0, 2) || "?"}
              size="lg"
              editable
              onUploaded={async (url) => {
                await supabase.from("members").update({ avatar_url: url }).eq("id", member.id);
                setMember({ ...member, avatar_url: url });
                toast({ title: "Photo updated" });
              }}
            />
            <div>
              <p className="text-xs font-body font-semibold uppercase tracking-[0.2em] text-accent mb-1">My TravelogueX</p>
              <h1 className="font-display text-3xl md:text-4xl font-bold text-white">Welcome, {member.full_name?.split(" ")[0]}</h1>
              <p className="text-sm text-white/80 font-body mt-1">
                Member since {new Date(member.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
              </p>
              <div className="flex items-center gap-2 mt-2">
                <Badge className={isPaidUser ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground"}>
                  {isPaidUser ? <><Crown className="h-3 w-3 mr-1" /> Subscriber</> : "Free Member"}
                </Badge>
                <button type="button" onClick={() => goTo("portal")}>
                  <Badge variant="outline" className="border-white/40 text-white hover:bg-white/10">{getProfileCategoryLabel(portal)} portal{portal !== member.profile_category ? " (admin view)" : ""}</Badge>
                </button>
                {member.status === "suspended" && <Badge variant="destructive">Suspended</Badge>}
              </div>
            </div>
          </div>
          <Button
            variant="outline"
            onClick={() => goTo("profile", { edit: "1" })}
            className="border-white/40 bg-white/10 text-white hover:bg-white/20 font-body text-sm"
          >
            <Pencil className="h-4 w-4 mr-1.5" /> Edit my profile
          </Button>
        </div>
        </div>

        <div className="lg:grid lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-6">
          <DashboardSidebar
            active={section}
            onSelect={goTo}
            badges={{ inquiries: realtimeUnread, groups: (realtimeUnread || unreadMessages) }}
            darkMode={darkMode}
            onToggleDark={() => setDarkMode(!darkMode)}
            hidden={hiddenSections}
            portalTitle={`${portalInfo.name} portal`}
            featured={(PORTAL_FEATURED_SECTIONS[portal] ?? []).filter((x) => !hiddenSections.includes(x as DashboardSection)) as DashboardSection[]}
          />

          <main className="min-w-0">
            {section !== "overview" && sectionMeta && (
              <div className="mb-4">
                <h2 className="font-display text-2xl font-bold text-foreground">{sectionMeta.label}</h2>
                <p className="text-sm text-muted-foreground font-body">{sectionMeta.hint}</p>
              </div>
            )}

            {section === "overview" && (
              <div className="space-y-6">
                {/* Shield Rating & Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 mb-6">
          <div className="bg-card border border-border rounded-lg p-4 text-center">
            <Shield className="h-5 w-5 text-accent mx-auto mb-1" />
            <p className="font-display text-xl font-bold text-foreground">{shieldScore}/5</p>
            <p className="text-xs text-muted-foreground font-body">Shield Score</p>
            <div className="flex justify-center mt-1 gap-0.5">
              {[1, 2, 3, 4, 5].map((s) => (
                <Shield key={s} className={`h-3 w-3 ${s <= shieldScore ? "text-accent fill-accent" : "text-muted-foreground/30"}`} />
              ))}
            </div>
          </div>
          <div className="bg-card border border-border rounded-lg p-4 text-center">
            <FileText className="h-4 w-4 text-accent mx-auto mb-1" />
            <p className="font-display text-xl font-bold text-foreground">{(member.trip_count ?? 0) + aiTrips.length}</p>
            <p className="text-xs text-muted-foreground font-body">Total Trips</p>
          </div>
          <div className="bg-card border border-border rounded-lg p-4 text-center">
            <Globe className="h-4 w-4 text-accent mx-auto mb-1" />
            <p className="font-display text-xl font-bold text-foreground">{member.countries_visited?.length ?? 0}</p>
            <p className="text-xs text-muted-foreground font-body">Countries</p>
          </div>
          <div className="bg-card border border-border rounded-lg p-4 text-center">
            <Star className="h-4 w-4 text-accent mx-auto mb-1" />
            <p className="font-display text-xl font-bold text-foreground">{avgRating || "—"}</p>
            <p className="text-xs text-muted-foreground font-body">Avg Rating ({ratingCount})</p>
          </div>
          <div className="bg-card border border-border rounded-lg p-4 text-center">
            <Settings className="h-4 w-4 text-accent mx-auto mb-1" />
            <p className="font-display text-xl font-bold text-foreground">{member.classifications?.length ?? 0}</p>
            <p className="text-xs text-muted-foreground font-body">Specializations</p>
          </div>
          <div className="bg-card border border-border rounded-lg p-4 text-center">
            <MessageSquare className="h-4 w-4 text-accent mx-auto mb-1" />
            <p className="font-display text-xl font-bold text-foreground">{realtimeUnread || unreadMessages}</p>
            <p className="text-xs text-muted-foreground font-body">Unread Messages</p>
          </div>
        </div>

        <div>
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: portalInfo.color }} />
                    <h2 className="font-display text-lg font-semibold text-foreground">Your {portalInfo.name} portal</h2>
                    <span className="text-xs text-muted-foreground">{portalInfo.tagline}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                    {portalActions(portal).map((a) => (
                      <div key={a.title}>
                        {actionCard({
                          to: a.to,
                          section: a.section as DashboardSection | undefined,
                          icon: PORTAL_ACTION_ICONS[a.icon] ?? DoorOpen,
                          title: a.title,
                          text: a.text,
                          highlight: a.highlight,
                          locked: a.to === "/ai-trip-builder" && !isPaidUser,
                          badge: a.section === "groups" ? (realtimeUnread || unreadMessages) : undefined,
                        })}
                      </div>
                    ))}
                  </div>
                </div>
                {/* Subscription Status Banner */}
        {!isPaidUser && (
          <div className="bg-accent/10 border border-accent/30 rounded-lg p-5 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-foreground flex items-center gap-2">
                <Crown className="h-4 w-4 text-accent" /> Upgrade to Premium — {premiumReady ? fmtEur(premiumPrice) : "…"}/year
              </h3>
              <p className="text-sm text-muted-foreground font-body mt-1">
                Unlock AI Trip Builder, community posts, private messaging, and full member profiles.
              </p>
            </div>
            <Link to="/subscription">
              <Button className="bg-accent text-accent-foreground hover:bg-gold-dark font-body text-sm">Upgrade Now</Button>
            </Link>
          </div>
        )}
        {isPaidUser && !activeSubscription && <FreeWeekPlanCard />}
        {isPaidUser && activeSubscription && (
          <div className="bg-accent/5 border border-accent/20 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Crown className="h-5 w-5 text-accent" />
                <div>
                  <p className="text-sm font-semibold text-foreground font-body">Premium Subscriber</p>
                  <p className="text-xs text-muted-foreground font-body">
                    {planExpiryLabel(activeSubscription.expires_at)}
                  </p>
                </div>
              </div>
              <Link to="/subscription"><Button variant="outline" size="sm" className="font-body text-xs">Manage</Button></Link>
            </div>
          </div>
        )}

        <DashboardGroupsCard />
              </div>
            )}

            {section === "portal" && (
              <MyPortalTab
                category={portal}
                goTo={goTo}
                adminSwitch={isAdmin ? (p) => setAdminPortal(p === member.profile_category ? null : p) : undefined}
              />
            )}
            {section === "creator" && (
              <CreatorStudioTab
                member={member}
                onMemberUpdated={(patch) => setMember({ ...member, ...patch })}
                goTo={goTo}
              />
            )}
            {section === "payouts" && <CreatorPayoutsTab memberId={member.id} />}
            {section === "trips" && <MyTripsSection aiTrips={aiTrips} handleDeleteAiTrip={handleDeleteAiTrip} isPaidUser={isPaidUser} userId={user?.id} />}
            {section === "bookings" && <MyBookingsTab />}
            {section === "quotes" && <QuotesTab memberId={member.id} />}
            {section === "links" && <AgentLinksTab memberId={member.id} />}
            {section === "inquiries" && <TripInquiriesTab memberId={member.id} />}
            {section === "favorites" && <FavoriteTripsTab />}
            {section === "reviews" && <TripReviewsTab />}
            {section === "gallery" && <TripGalleryTab />}
            {section === "browse" && <CommunityTripsTab isPaidUser={isPaidUser} currentUserId={user?.id} />}
            {section === "community" && <CommunityReviewsTab isPaidUser={isPaidUser} />}
            {section === "history" && <SearchHistoryTab />}
            {section === "groups" && (
              <div className="space-y-4">
                <Link to="/messages" className="flex items-center justify-between bg-card border border-border rounded-xl p-4 hover:border-accent/50 transition-colors">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-foreground flex items-center gap-2"><MessageSquare className="h-4 w-4 text-accent" /> Open Messages and Community Group Chats</h3>
                    <p className="text-xs text-muted-foreground font-body mt-1">{isPaidUser ? "Private messages and all your group chats." : "Group chats are free. Private messages need Premium."}</p>
                  </div>
                  {(realtimeUnread || unreadMessages) > 0 && <Badge className="bg-destructive text-destructive-foreground">{(realtimeUnread || unreadMessages)}</Badge>}
                </Link>
                <DashboardGroupsCard />
              </div>
            )}
            {section === "profile" && (
              <ProfileEditCard
                member={member}
                onUpdated={(updated) => setMember(updated)}
                startEditing={searchParams.get("edit") === "1"}
              />
            )}
            {section === "consultancy" && (
              <>
              {/* Consultancy Settings */}
        <div className="bg-card border border-border rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-accent" />
              <h2 className="font-display text-base font-semibold text-foreground">Consultancy & Assistance</h2>
            </div>
            {!isEditing && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setIsEditing(true)} className="text-xs font-body gap-1">
                <Pencil className="h-3 w-3" /> Edit
              </Button>
            )}
          </div>
          {isEditing ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-xs font-medium">Available for Consultancy</Label>
                  <p className="text-[10px] text-muted-foreground">Let travellers contact you for trip guidance</p>
                </div>
                <Switch
                  checked={consultancyAvailable}
                  onCheckedChange={setConsultancyAvailable}
                  disabled={planRank < 1 && !consultancyAvailable}
                />
              </div>
              {planRank < 1 && (
                <p className="text-[11px] text-muted-foreground font-body">
                  Offering paid consultancy comes with every plan.{" "}
                  <Link to="/subscription" className="text-accent hover:underline">See the plans</Link>
                </p>
              )}
              {consultancyAvailable && (
                <>
                  <div className="rounded-md border border-accent/30 bg-accent/5 p-3 text-[11px] font-body text-muted-foreground leading-relaxed">
                    Consultancy on TravelogueX is <strong className="text-foreground">paid only</strong>.
                    Minimum charge is <strong className="text-foreground">{formatMoney(minRate, consultancyCurrency)}</strong> per session (= €3.00 in EUR).
                    TravelogueX withholds a <strong className="text-foreground">{feePctLabel} transaction fee</strong> from the session price; the remainder is credited to your wallet.
                    
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs font-medium">Rate per Session</Label>
                      <Input
                        type="number"
                        min={minRate}
                        step="0.01"
                        value={consultancyRate}
                        onChange={(e) => {
                          setConsultancyRate(e.target.value);
                          setRateError(null);
                        }}
                        placeholder={`min ${minRate}`}
                        className="mt-1 font-body"
                        aria-invalid={!!rateError}
                      />
                    </div>
                    <div>
                      <Label className="text-xs font-medium">Currency</Label>
                      <Select value={consultancyCurrency} onValueChange={(v) => { setConsultancyCurrency(v); setRateError(null); }}>
                        <SelectTrigger className="mt-1 font-body text-sm"><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-popover z-50">
                          {SUPPORTED_CONSULTANCY_CURRENCIES.map((c) => (
                            <SelectItem key={c} value={c}>{CONSULTANCY_CURRENCY_LABELS[c]}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  {rateError && (
                    <p className="text-[11px] text-destructive font-body">{rateError}</p>
                  )}
                  {payoutPreview !== null && (
                    <div className="rounded-md bg-muted/40 p-3 text-[11px] font-body text-muted-foreground space-y-1">
                      <div className="flex items-center justify-between">
                        <span>Session price</span>
                        <span className="text-foreground font-medium">{formatMoney(numericRate, consultancyCurrency)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Transaction fee ({feePctLabel})</span>
                        <span className="text-foreground">−{formatMoney(platformFee, consultancyCurrency)}</span>
                      </div>
                      <div className="flex items-center justify-between border-t border-border pt-1 mt-1">
                        <span className="text-foreground">You receive</span>
                        <span className="text-foreground font-semibold">{formatMoney(payoutPreview, consultancyCurrency)}</span>
                      </div>
                      {getConversionNote(consultancyCurrency, feeRate) && (
                        <p className="text-[10px] text-muted-foreground/80 leading-relaxed border-t border-border/60 pt-1.5">
                          {getConversionNote(consultancyCurrency, feeRate)}
                        </p>
                      )}
                    </div>
                  )}
                  <div>
                    <Label className="text-xs font-medium">Description</Label>
                    <Textarea value={consultancyDescription} onChange={(e) => setConsultancyDescription(e.target.value)} placeholder="Describe your expertise…" className="mt-1 font-body" rows={2} />
                  </div>
                </>
              )}
              <div className="flex gap-2 pt-1">
                <Button onClick={handleSaveConsultancy} className="bg-accent text-accent-foreground hover:bg-gold-dark font-body text-xs">Save Changes</Button>
                <Button variant="outline" onClick={() => setIsEditing(false)} className="font-body text-xs">Cancel</Button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {consultancyAvailable ? (
                <>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="secondary" className="text-[10px]">Paid</Badge>
                    {consultancyRate && (
                      <span className="text-xs font-medium text-foreground font-body">
                        {formatMoney(parseFloat(consultancyRate), consultancyCurrency)}/session
                      </span>
                    )}
                    {consultancyRate && (
                      <span className="text-[10px] text-muted-foreground font-body">
                        (you receive {formatMoney(getPayout(parseFloat(consultancyRate), consultancyCurrency, feeRate), consultancyCurrency)} after {feePctLabel} transaction fee)
                      </span>
                    )}
                  </div>
                  {consultancyDescription && <p className="text-xs text-muted-foreground font-body leading-relaxed">{consultancyDescription}</p>}
                </>
              ) : (
                <p className="text-xs text-muted-foreground font-body">Create your own consulting opportunities, please <button type="button" onClick={() => { setIsEditing(true); setConsultancyAvailable(true); }} className="text-accent underline underline-offset-2 hover:text-accent/80">set your price</button>.</p>
              )}
            </div>
          )}
        </div>

        </>
            )}
            {section === "wallet" && <WalletTab memberId={member.id} />}
            {section === "subscription" && (
              <div className="space-y-6">
                <PrioritySlotsCard />
                {/* Subscription Status Banner */}
        {!isPaidUser && (
          <div className="bg-accent/10 border border-accent/30 rounded-lg p-5 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-foreground flex items-center gap-2">
                <Crown className="h-4 w-4 text-accent" /> Upgrade to Premium — {premiumReady ? fmtEur(premiumPrice) : "…"}/year
              </h3>
              <p className="text-sm text-muted-foreground font-body mt-1">
                Unlock AI Trip Builder, community posts, private messaging, and full member profiles.
              </p>
            </div>
            <Link to="/subscription">
              <Button className="bg-accent text-accent-foreground hover:bg-gold-dark font-body text-sm">Upgrade Now</Button>
            </Link>
          </div>
        )}
        {isPaidUser && !activeSubscription && <FreeWeekPlanCard />}
        {isPaidUser && activeSubscription && (
          <div className="bg-accent/5 border border-accent/20 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Crown className="h-5 w-5 text-accent" />
                <div>
                  <p className="text-sm font-semibold text-foreground font-body">Premium Subscriber</p>
                  <p className="text-xs text-muted-foreground font-body">
                    {planExpiryLabel(activeSubscription.expires_at)}
                  </p>
                </div>
              </div>
              <Link to="/subscription"><Button variant="outline" size="sm" className="font-body text-xs">Manage</Button></Link>
            </div>
          </div>
        )}

        {/* Priority Listing Management */}
        {prioritySlots.length > 0 && (
          <div className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center gap-2 mb-3">
              <Award className="h-4 w-4 text-accent" />
              <h2 className="font-display text-base font-semibold text-foreground">Your Priority Listings</h2>
            </div>
            <div className="space-y-3">
              {prioritySlots.map((slot: any) => (
                <div key={slot.id} className="bg-muted/50 border border-border rounded-lg p-4 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      {(slot.countries || []).map((c: string) => (
                        <Badge key={c} variant="secondary" className="text-[10px]">{c}</Badge>
                      ))}
                      {(slot.classifications || []).map((c: string) => (
                        <Badge key={c} variant="outline" className="text-[10px]">{c}</Badge>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground font-body">
                      {slot.currency} {slot.amount_paid} · Expires {new Date(slot.expires_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                    </p>
                  </div>
                  <Badge className={new Date(slot.expires_at) > new Date() ? "bg-accent/10 text-accent border-accent/20" : "bg-destructive/10 text-destructive"}>
                    {new Date(slot.expires_at) > new Date() ? "Active" : "Expired"}
                  </Badge>
                </div>
              ))}
            </div>
            <div className="mt-3">
              <Link to="/subscription">
                <Button variant="outline" size="sm" className="font-body text-xs gap-1.5">
                  <Plus className="h-3 w-3" /> Purchase New Slot
                </Button>
              </Link>
            </div>
          </div>
        )}

        {/* Available Packages (for non-subscribers) */}
        {!isPaidUser && packages.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
            {packages.map((pkg: any) => (
              <div key={pkg.id} className={`bg-card border rounded-lg p-5 ${pkg.package_type === "bundle" ? "border-accent/50 border-2 relative" : "border-border"}`}>
                {pkg.package_type === "bundle" && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge className="bg-accent text-accent-foreground font-body text-[10px]">Best Value</Badge>
                  </div>
                )}
                <h3 className="font-display text-sm font-bold text-foreground mb-1">{pkg.name}</h3>
                <p className="text-lg font-bold text-accent mb-2">
                  {fmtCcy(convert(Number(pkg.price) || 0, pkg.currency || "EUR"))}
                  <span className="text-xs text-muted-foreground font-normal">{pkg.duration_days < 60 ? "/month" : `/${Math.round(pkg.duration_days / 365)}yr`}</span>
                  {(pkg.currency || "EUR").toUpperCase() !== displayCcy && (
                    <span className="block text-[10px] text-muted-foreground font-normal mt-0.5">
                      Billed {pkg.currency} {pkg.price} · live FX
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground font-body mb-3">{pkg.description}</p>
                <ul className="space-y-1 mb-4">
                  {(pkg.features || []).map((f: string, i: number) => (
                    <li key={i} className="text-xs text-muted-foreground font-body flex items-center gap-1.5">
                      <Star className="h-2.5 w-2.5 text-accent" /> {f}
                    </li>
                  ))}
                </ul>
                <Link to={`/subscription?plan=${pkg.package_type === "premium" ? "subscription" : pkg.package_type === "bundle" ? "both" : "business"}`}>
                  <Button className="w-full bg-accent text-accent-foreground hover:bg-gold-dark font-body text-xs">Get {pkg.name}</Button>
                </Link>
              </div>
            ))}
          </div>
        )}

        </div>
            )}
            {section === "security" && <PasswordChangeCard autoFocus={focusParam === "password"} />}
            {section === "support" && <SupportTab />}
            {section === "business" && <BusinessTab goTo={goTo} />}
            {section === "listings" && <CompanyListingsTab />}
          </main>
        </div>
        </>
        )}
      </div>
      <SiteFooter />
      </div>
    </div>
  );
};

export default DashboardPage;
