import { useEffect, useState } from "react";
import AdminBusinessSection from "@/components/admin/AdminBusinessSection";
import AdminSupportSection from "@/components/admin/AdminSupportSection";
import { BadgeCheck, BadgePercent, Banknote, Handshake, LifeBuoy, PenLine, Receipt, Store } from "lucide-react";
import AdminAdsSection from "@/components/admin/AdminAdsSection";
import AdminArticlesSection from "@/components/admin/AdminArticlesSection";
import AdminAgentQuotesSection from "@/components/admin/AdminAgentQuotesSection";
import AdminListingsSection from "@/components/admin/AdminListingsSection";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Users, MapPin, MessageSquare, CreditCard, Shield, Loader2, Trash2, Ban,
  CheckCircle, Plus, Pencil, Package, DollarSign, Send, LayoutDashboard,
  FileText, Mail, ChevronLeft, ChevronRight, Search, Eye, Star, UserCog,
  Settings, Globe, Key, ToggleLeft, ToggleRight, Landmark, Upload, Download,
  XCircle, Clock, Menu, X, Activity, Wallet, Megaphone
} from "lucide-react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { supabase } from "@/integrations/supabase/client";
import { MEMBER_COLUMNS, TRIP_COLUMNS } from "@/lib/dbColumns";
import { toast } from "@/hooks/use-toast";
import { useUnreadInquiriesCount } from "@/hooks/useMessages";
import RouteHostingCheck from "@/components/admin/RouteHostingCheck";
import HealthWidget from "@/components/admin/HealthWidget";
import HealthSettingsCard from "@/components/admin/HealthSettingsCard";
import RecoveryDiagnosticsCard from "@/components/admin/RecoveryDiagnosticsCard";
import AdminPartnershipsSection from "@/components/admin/AdminPartnershipsSection";
import AdminWalletsSection from "@/components/admin/AdminWalletsSection";
import AdminCreatorsSection from "@/components/admin/AdminCreatorsSection";
import AdminCreatorPayoutsSection from "@/components/admin/AdminCreatorPayoutsSection";
import AdminWhatsAppSettingsCard from "@/components/admin/AdminWhatsAppSettingsCard";
import { useCurrency } from "@/contexts/CurrencyContext";
import { addTripStats } from "@/lib/memberStats";


type Section = "overview" | "members" | "trips" | "payments" | "wallets" | "creators" | "creatorpayouts" | "business" | "listings" | "advertising" | "partnerships" | "articles" | "quotes" | "support" | "messages" | "packages" | "gateway" | "eft" | "diagnostics";

interface Stats {
  totalMembers: number;
  freeMembers: number;
  subscribedMembers: number;
  totalTrips: number;
  totalAiTrips: number;
  totalMessages: number;
  totalSubscriptions: number;
  activeSubscriptions: number;
  totalRevenue: number;
  totalReviews: number;
}

const NAV_ITEMS: { key: Section | "profile"; label: string; icon: any }[] = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "members", label: "Members", icon: Users },
  { key: "trips", label: "Trip Posts", icon: FileText },
  { key: "payments", label: "Payments", icon: CreditCard },
  { key: "wallets", label: "Consultant Wallets", icon: Wallet },
  { key: "creators", label: "Blogger Partners", icon: Megaphone },
  { key: "creatorpayouts", label: "Creator Payouts", icon: Banknote },
  { key: "business", label: "Business Members", icon: BadgeCheck },
  { key: "listings", label: "Company Listings", icon: Store },
  { key: "advertising", label: "Advertising", icon: BadgePercent },
  { key: "partnerships", label: "Partnerships", icon: Handshake },
  { key: "articles", label: "Travel Articles", icon: PenLine },
  { key: "quotes", label: "Agent Quotes", icon: Receipt },
  { key: "support", label: "Support Inbox", icon: LifeBuoy },
  { key: "messages", label: "Chat", icon: Mail },
  { key: "packages", label: "Packages", icon: Package },
  { key: "gateway", label: "Payment Gateway", icon: Settings },
  { key: "eft", label: "EFT Settings", icon: Landmark },
  { key: "diagnostics", label: "Diagnostics", icon: Activity },
  { key: "profile", label: "My Profile", icon: UserCog },
];

export default function AdminDashboard() {
  const { isAdmin, loading: authLoading, userId } = useAdminAuth();
  const navigate = useNavigate();
  // Notifications link straight to a section, e.g. /admin?section=advertising.
  const [searchParams, setSearchParams] = useSearchParams();
  const wanted = searchParams.get("section");
  const section: Section = NAV_ITEMS.some((i) => i.key === wanted && i.key !== "profile") ? (wanted as Section) : "overview";
  const setSection = (key: Section) => setSearchParams(key === "overview" ? {} : { section: key });
  const isMobile = useIsMobile();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Auto-collapse to icon-only on tablet sizes (md but not lg)
  useEffect(() => {
    const updateCollapsed = () => {
      if (typeof window === "undefined") return;
      const w = window.innerWidth;
      // Tablet (768–1023): icon-only. Desktop (>=1024): expanded by default.
      if (w >= 768 && w < 1024) setCollapsed(true);
      else if (w >= 1024) setCollapsed(false);
    };
    updateCollapsed();
    window.addEventListener("resize", updateCollapsed);
    return () => window.removeEventListener("resize", updateCollapsed);
  }, []);
  const [stats, setStats] = useState<Stats | null>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [trips, setTrips] = useState<any[]>([]);
  const [aiTrips, setAiTrips] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [planMemberIds, setPlanMemberIds] = useState<Set<string>>(new Set());
  const [reviews, setReviews] = useState<any[]>([]);
  const [packages, setPackages] = useState<any[]>([]);
  const [userRoles, setUserRoles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [memberMap, setMemberMap] = useState<Record<string, string>>({});
  const [userMemberMap, setUserMemberMap] = useState<Record<string, string>>({});
  const [searchQuery, setSearchQuery] = useState("");
  // Bumped whenever an admin saves Health monitor settings so dependent
  // components reload from the database.
  const [healthSettingsVersion, setHealthSettingsVersion] = useState(0);

  // Chat state
  const [chatTarget, setChatTarget] = useState<any>(null);
  const [chatMessage, setChatMessage] = useState("");
  const [bulkMessage, setBulkMessage] = useState("");
  const [adminMemberId, setAdminMemberId] = useState<string | null>(null);
  const { data: adminUnread = 0 } = useUnreadInquiriesCount(adminMemberId ?? undefined);

  // Role dialog state
  const [roleDialogOpen, setRoleDialogOpen] = useState(false);
  const [roleTargetMember, setRoleTargetMember] = useState<any>(null);
  const [selectedRole, setSelectedRole] = useState<string>("user");

  useEffect(() => {
    if (!authLoading && !isAdmin && !loading) navigate("/");
  }, [authLoading, isAdmin, loading, navigate]);

  useEffect(() => {
    if (!isAdmin) return;
    fetchAllData();

    // Subscribe to realtime changes on all admin-relevant tables
    const channel = supabase
      .channel('admin-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'members' }, () => fetchAllData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'trips' }, () => fetchAllData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ai_trips' }, () => fetchAllData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'private_messages' }, () => fetchAllData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'priority_subscriptions' }, () => fetchAllData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'member_subscriptions' }, () => fetchAllData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'trip_reviews' }, () => fetchAllData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'subscription_packages' }, () => fetchAllData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_roles' }, () => fetchAllData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'eft_payments' }, () => fetchAllData())
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isAdmin]);

  // Get admin's member ID
  useEffect(() => {
    if (!userId) return;
    supabase.from("members").select("id").eq("user_id", userId).maybeSingle().then(({ data }) => {
      if (data) setAdminMemberId(data.id);
    });
  }, [userId]);

  const fetchAllData = async () => {
    setLoading(true);
    const [membersRes, tripsRes, aiTripsRes, messagesRes, subsRes, reviewsRes, pkgsRes, rolesRes, contactsRes, plansRes] = await Promise.all([
      supabase.from("members").select(MEMBER_COLUMNS).order("created_at", { ascending: false }).limit(500),
      supabase.from("trips").select(TRIP_COLUMNS).order("created_at", { ascending: false }).limit(500),
      supabase.from("ai_trips").select("*").order("created_at", { ascending: false }).limit(500),
      supabase.from("private_messages").select("*").order("created_at", { ascending: false }).limit(200),
      supabase.from("priority_subscriptions").select("*").order("created_at", { ascending: false }).limit(500),
      supabase.from("trip_reviews").select("*").order("created_at", { ascending: false }).limit(200),
      supabase.from("subscription_packages").select("*").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("*"),
      (supabase.rpc as any)("admin_member_contacts"),
      // Membership plans (Plan 1-3, free week, complimentary) live in member_subscriptions,
      // separate from the priority slots above.
      supabase.from("member_subscriptions").select("member_id, status, expires_at"),
    ]);

    // Contact details come from admin_member_contacts (not readable directly).
    const contactById = new Map<string, any>(((contactsRes as any).data || []).map((c: any) => [c.member_id, c]));
    const mems = await addTripStats(((membersRes.data || []) as any[]).map((m) => ({ ...m, ...(contactById.get(m.id) ?? {}) })));
    const trps = tripsRes.data || [];
    const aiTrps = aiTripsRes.data || [];
    const msgs = messagesRes.data || [];
    const subs = subsRes.data || [];
    const revs = reviewsRes.data || [];
    const pkgs = pkgsRes.data || [];
    const roles = rolesRes.data || [];

    const mMap: Record<string, string> = {};
    const uMap: Record<string, string> = {};
    mems.forEach((m: any) => {
      mMap[m.id] = m.full_name;
      uMap[m.user_id] = m.full_name;
    });
    setMemberMap(mMap);
    setUserMemberMap(uMap);
    setMembers(mems);
    setTrips(trps);
    setAiTrips(aiTrps);
    setMessages(msgs);
    setSubscriptions(subs);
    setReviews(revs);
    setPackages(pkgs);
    setUserRoles(roles);

    const now = new Date().toISOString();
    const activeSubs = subs.filter((s: any) => s.expires_at > now && s.payment_status === "completed");
    const totalRevenue = subs.filter((s: any) => s.payment_status === "completed").reduce((sum: number, s: any) => sum + Number(s.amount_paid), 0);
    type PlanRow = { member_id: string; status: string; expires_at: string };
    const planRows = ((plansRes as { data: PlanRow[] | null }).data ?? []);
    const planIds = new Set<string>(
      planRows.filter((p) => p.status === "active" && p.expires_at > now).map((p) => p.member_id),
    );
    setPlanMemberIds(planIds);
    const subscribedMemberIds = new Set([...activeSubs.map((s: any) => s.member_id), ...planIds]);

    setStats({
      totalMembers: mems.length,
      freeMembers: mems.filter((m: any) => !subscribedMemberIds.has(m.id)).length,
      subscribedMembers: subscribedMemberIds.size,
      totalTrips: trps.length,
      totalAiTrips: aiTrps.length,
      totalMessages: msgs.length,
      totalSubscriptions: subs.length,
      activeSubscriptions: activeSubs.length,
      totalRevenue,
      totalReviews: revs.length,
    });
    setLoading(false);
  };

  const handleMemberStatus = async (memberId: string, status: string) => {
    const { error } = await supabase.from("members").update({ status }).eq("id", memberId);
    if (error) { toast({ title: "Failed", description: error.message, variant: "destructive" }); return; }
    setMembers((prev) => prev.map((m) => m.id === memberId ? { ...m, status } : m));
    toast({ title: `Member ${status}` });
  };

  // Confirmation dialog state for member/trip/review deletion
  const [deleteConfirm, setDeleteConfirm] = useState<{ type: string; id: string; label: string } | null>(null);

  const requestDelete = (type: string, id: string, label: string) => setDeleteConfirm({ type, id, label });

  const executeDelete = async () => {
    if (!deleteConfirm) return;
    const { type, id } = deleteConfirm;
    let error: any = null;

    if (type === "member") {
      ({ error } = await supabase.from("members").delete().eq("id", id));
      if (!error) setMembers((prev) => prev.filter((m) => m.id !== id));
    } else if (type === "trip") {
      ({ error } = await supabase.from("trips").delete().eq("id", id));
      if (!error) setTrips((prev) => prev.filter((t) => t.id !== id));
    } else if (type === "ai_trip") {
      ({ error } = await supabase.from("ai_trips").delete().eq("id", id));
      if (!error) setAiTrips((prev) => prev.filter((t) => t.id !== id));
    } else if (type === "review") {
      ({ error } = await (supabase.from("trip_reviews") as any).delete().eq("id", id));
      if (!error) setReviews((prev) => prev.filter((r) => r.id !== id));
    }

    if (error) {
      toast({ title: "Delete failed", description: error.message, variant: "destructive" });
    } else {
      toast({ title: `${deleteConfirm.label} deleted` });
    }
    setDeleteConfirm(null);
  };
  // Member edit state
  const [editMemberDialog, setEditMemberDialog] = useState(false);
  const [editMember, setEditMember] = useState<any>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editWebsite, setEditWebsite] = useState("");
  const [editStatus, setEditStatus] = useState("active");

  const openEditMember = (m: any) => {
    setEditMember(m);
    setEditName(m.full_name || "");
    setEditEmail(m.contact_email || "");
    setEditDesc(m.description || "");
    setEditWebsite(m.website || "");
    setEditStatus(m.status || "active");
    setEditMemberDialog(true);
  };

  const handleSaveMember = async () => {
    if (!editMember) return;
    const trimmedName = editName.trim();
    if (!trimmedName || trimmedName.length > 100) {
      toast({ title: "Name is required (max 100 chars)", variant: "destructive" });
      return;
    }
    if (editEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editEmail.trim())) {
      toast({ title: "Invalid email format", variant: "destructive" });
      return;
    }
    if (editDesc.trim().length > 2000) {
      toast({ title: "Description too long (max 2000 chars)", variant: "destructive" });
      return;
    }
    const payload = {
      full_name: trimmedName,
      contact_email: editEmail.trim() || null,
      description: editDesc.trim() || null,
      website: editWebsite.trim() || null,
      status: editStatus,
    };
    const { error } = await supabase.from("members").update(payload).eq("id", editMember.id);
    if (error) { toast({ title: "Update failed", description: error.message, variant: "destructive" }); return; }
    setMembers((prev) => prev.map((m) => m.id === editMember.id ? { ...m, ...payload } : m));
    toast({ title: "Member updated" });
    setEditMemberDialog(false);
  };

  const handleResetPassword = async (member: any) => {
    try {
      const { data, error } = await supabase.functions.invoke("admin-reset-password", {
        body: {
          userId: member.user_id,
          redirectUrl: `${window.location.origin}/reset-password`,
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast({ title: "Password reset sent", description: data.message || `Reset email sent to ${member.contact_email || "user"}` });
    } catch (err: any) {
      console.error("Reset password error:", err);
      toast({ title: "Reset failed", description: err.message || "Failed to send password reset", variant: "destructive" });
    }
  };

  const openRoleDialog = (member: any) => {
    setRoleTargetMember(member);
    const existing = userRoles.find((r: any) => r.user_id === member.user_id);
    setSelectedRole(existing?.role || "user");
    setRoleDialogOpen(true);
  };

  const handleSaveRole = async () => {
    if (!roleTargetMember) return;
    const existingRole = userRoles.find((r: any) => r.user_id === roleTargetMember.user_id);

    if (selectedRole === "user") {
      // Remove role entry if setting back to basic user
      if (existingRole) {
        const { error } = await supabase.from("user_roles").delete().eq("id", existingRole.id);
        if (error) { toast({ title: "Failed", description: error.message, variant: "destructive" }); return; }
        setUserRoles((prev) => prev.filter((r) => r.id !== existingRole.id));
      }
    } else if (existingRole) {
      const { error } = await supabase.from("user_roles").update({ role: selectedRole as any }).eq("id", existingRole.id);
      if (error) { toast({ title: "Failed", description: error.message, variant: "destructive" }); return; }
      setUserRoles((prev) => prev.map((r) => r.id === existingRole.id ? { ...r, role: selectedRole } : r));
    } else {
      const { data, error } = await supabase.from("user_roles").insert({
        user_id: roleTargetMember.user_id,
        role: selectedRole as any,
      }).select().single();
      if (error) { toast({ title: "Failed", description: error.message, variant: "destructive" }); return; }
      if (data) setUserRoles((prev) => [...prev, data]);
    }

    toast({ title: `Role updated to ${selectedRole}` });
    setRoleDialogOpen(false);
  };

  // Package CRUD
  const [pkgDialog, setPkgDialog] = useState(false);
  const [editPkg, setEditPkg] = useState<any>(null);
  const [pkgName, setPkgName] = useState("");
  const [pkgDesc, setPkgDesc] = useState("");
  const [pkgPrice, setPkgPrice] = useState("");
  const [pkgCurrency, setPkgCurrency] = useState("ZAR");
  const [pkgType, setPkgType] = useState("premium");
  const [pkgDuration, setPkgDuration] = useState("365");
  const [pkgFeatures, setPkgFeatures] = useState("");
  const [pkgActive, setPkgActive] = useState(true);

  const openPkgDialog = (pkg?: any) => {
    if (pkg) {
      setEditPkg(pkg);
      setPkgName(pkg.name);
      setPkgDesc(pkg.description || "");
      setPkgPrice(String(pkg.price));
      setPkgCurrency(pkg.currency);
      setPkgType(pkg.package_type);
      setPkgDuration(String(pkg.duration_days));
      setPkgFeatures((pkg.features || []).join("\n"));
      setPkgActive(pkg.is_active);
    } else {
      setEditPkg(null);
      setPkgName(""); setPkgDesc(""); setPkgPrice(""); setPkgCurrency("ZAR");
      setPkgType("premium"); setPkgDuration("365"); setPkgFeatures(""); setPkgActive(true);
    }
    setPkgDialog(true);
  };

  const handleSavePkg = async () => {
    if (!pkgName.trim() || !pkgPrice) { toast({ title: "Name and price required", variant: "destructive" }); return; }
    const featArr = pkgFeatures.split("\n").map((f) => f.trim()).filter(Boolean);
    const payload = {
      name: pkgName.trim(), description: pkgDesc.trim() || null, price: parseFloat(pkgPrice),
      currency: pkgCurrency, package_type: pkgType, duration_days: parseInt(pkgDuration),
      features: featArr, is_active: pkgActive,
    };
    if (editPkg) {
      const { error } = await (supabase.from("subscription_packages") as any).update(payload).eq("id", editPkg.id);
      if (error) { toast({ title: "Update failed", description: error.message, variant: "destructive" }); return; }
      setPackages((prev) => prev.map((p) => p.id === editPkg.id ? { ...p, ...payload } : p));
      toast({ title: "Package updated" });
    } else {
      const { data, error } = await (supabase.from("subscription_packages") as any).insert(payload).select().single();
      if (error) { toast({ title: "Create failed", description: error.message, variant: "destructive" }); return; }
      setPackages((prev) => [data, ...prev]);
      toast({ title: "Package created" });
    }
    setPkgDialog(false);
  };

  const [deletePkgId, setDeletePkgId] = useState<string | null>(null);
  const confirmDeletePkg = async () => {
    if (!deletePkgId) return;
    const { error } = await (supabase.from("subscription_packages") as any).delete().eq("id", deletePkgId);
    if (error) { toast({ title: "Delete failed", description: error.message, variant: "destructive" }); setDeletePkgId(null); return; }
    setPackages((prev) => prev.filter((p) => p.id !== deletePkgId));
    toast({ title: "Package deleted" });
    setDeletePkgId(null);
  };

  // Chat
  const handleSendMessage = async (receiverId: string, content: string) => {
    if (!adminMemberId || !content.trim()) return;
    const { error } = await supabase.from("private_messages").insert({
      sender_id: adminMemberId,
      receiver_id: receiverId,
      content: content.trim(),
    });
    if (error) { toast({ title: "Send failed", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Message sent" });
    setChatMessage("");
    setChatTarget(null);
    fetchAllData();
  };

  const handleBulkMessage = async () => {
    if (!adminMemberId || !bulkMessage.trim()) return;
    const otherMembers = members.filter((m) => m.id !== adminMemberId);
    if (otherMembers.length === 0) { toast({ title: "No members to message" }); return; }
    const inserts = otherMembers.map((m) => ({
      sender_id: adminMemberId,
      receiver_id: m.id,
      content: bulkMessage.trim(),
    }));
    const { error } = await supabase.from("private_messages").insert(inserts);
    if (error) { toast({ title: "Bulk send failed", description: error.message, variant: "destructive" }); return; }
    toast({ title: `Sent to ${otherMembers.length} members` });
    setBulkMessage("");
    fetchAllData();
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
      </div>
    );
  }

  const formatDate = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const getMemberName = (memberId: string) => memberMap[memberId] || memberId.slice(0, 8) + "…";
  const getUserName = (userId: string) => userMemberMap[userId] || userId.slice(0, 8) + "…";

  const now = new Date().toISOString();
  const subscribedMemberIds = new Set([
    ...subscriptions.filter((s) => s.expires_at > now && s.payment_status === "completed").map((s) => s.member_id),
    ...planMemberIds,
  ]);

  const filteredMembers = members.filter((m) =>
    m.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.contact_email?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getMemberRole = (userIdVal: string) => {
    const role = userRoles.find((r: any) => r.user_id === userIdVal);
    return role?.role || "user";
  };

  const handleSelectSection = (key: Section | "profile") => {
    if (key === "profile") {
      navigate("/dashboard");
    } else {
      setSection(key as Section);
    }
    setMobileOpen(false);
  };

  const renderNav = (compact: boolean) => (
    <ScrollArea className="flex-1 py-2">
      {NAV_ITEMS.map((item) => (
        <button
          key={item.key}
          onClick={() => handleSelectSection(item.key)}
          className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
            section === item.key
              ? "bg-sidebar-accent text-sidebar-primary font-medium"
              : "text-sidebar-foreground hover:bg-sidebar-accent/50"
          }`}
          aria-label={item.label}
          title={compact ? item.label : undefined}
        >
          <item.icon className="h-4 w-4 shrink-0" />
          {!compact && <span className="truncate">{item.label}</span>}
          {item.key === "messages" && adminUnread > 0 && (
            <span className="ml-auto min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold px-1">
              {adminUnread > 99 ? "99+" : adminUnread}
            </span>
          )}
        </button>
      ))}
    </ScrollArea>
  );

  return (
    <div className="min-h-screen bg-background flex flex-col dark">
      <SiteHeader />
      <div className="flex flex-1">
      {/* Desktop / tablet sidebar (hidden on mobile) */}
      <aside
        className={`hidden md:flex ${collapsed ? "w-16" : "w-60"} bg-sidebar-background border-r border-sidebar-border flex-col transition-all duration-200 shrink-0`}
        aria-label="Admin navigation"
      >
        <div className="p-4 flex items-center gap-2 border-b border-sidebar-border">
          <Shield className="h-5 w-5 text-sidebar-primary shrink-0" />
          {!collapsed && <span className="font-display text-sm font-bold text-sidebar-foreground truncate">Admin Panel</span>}
        </div>
        {renderNav(collapsed)}
        <div className="border-t border-sidebar-border p-2">
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="w-full flex justify-center py-1.5 text-sidebar-foreground/60 hover:text-sidebar-foreground"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="p-0 w-64 bg-sidebar-background border-r border-sidebar-border flex flex-col">
          <div className="p-4 flex items-center gap-2 border-b border-sidebar-border">
            <Shield className="h-5 w-5 text-sidebar-primary shrink-0" />
            <span className="font-display text-sm font-bold text-sidebar-foreground truncate">Admin Panel</span>
          </div>
          {renderNav(false)}
        </SheetContent>
      </Sheet>

      {/* Main Content */}
      <main className="flex-1 overflow-auto min-w-0">
        <header className="sticky top-0 z-10 bg-card border-b border-border px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="md:hidden p-2 -ml-2 rounded-md text-foreground hover:bg-muted/50 shrink-0"
              aria-label="Open admin menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-lg font-bold font-display text-foreground truncate">{NAV_ITEMS.find((n) => n.key === section)?.label}</h1>
          </div>
        </header>

        <div className="p-6">
          {loading ? (
            <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-accent" /></div>
          ) : (
            <>
              {section === "overview" && (
                <OverviewSection stats={stats} healthSettingsVersion={healthSettingsVersion} />
              )}
              {section === "members" && (
                <MembersSection
                  members={filteredMembers}
                  searchQuery={searchQuery}
                  setSearchQuery={setSearchQuery}
                  subscribedMemberIds={subscribedMemberIds}
                  formatDate={formatDate}
                  handleMemberStatus={handleMemberStatus}
                  onDeleteMember={(id: string, name: string) => requestDelete("member", id, name)}
                  navigate={navigate}
                  getMemberRole={getMemberRole}
                  openRoleDialog={openRoleDialog}
                  openEditMember={openEditMember}
                  onResetPassword={handleResetPassword}
                />
              )}
              {section === "trips" && (
                <TripsSection
                  trips={trips}
                  aiTrips={aiTrips}
                  reviews={reviews}
                  getUserName={getUserName}
                  getMemberName={getMemberName}
                  formatDate={formatDate}
                  onDeleteReview={(id: string) => requestDelete("review", id, "Review")}
                  onDeleteTrip={(id: string) => requestDelete("trip", id, "Trip")}
                  onDeleteAiTrip={(id: string) => requestDelete("ai_trip", id, "AI Trip")}
                  navigate={navigate}
                />
              )}
              {section === "payments" && (
                <PaymentsSection
                  subscriptions={subscriptions}
                  stats={stats}
                  getMemberName={getMemberName}
                  formatDate={formatDate}
                />
              )}
              {section === "wallets" && (
                <div className="space-y-6">
                  <AdminWhatsAppSettingsCard />
                  <AdminWalletsSection />
                </div>
              )}
              {section === "creators" && <AdminCreatorsSection />}
              {section === "creatorpayouts" && <AdminCreatorPayoutsSection />}
              {section === "business" && <AdminBusinessSection />}
              {section === "listings" && <AdminListingsSection />}
              {section === "advertising" && <AdminAdsSection />}
              {section === "partnerships" && <AdminPartnershipsSection />}
              {section === "articles" && <AdminArticlesSection />}
              {section === "quotes" && <AdminAgentQuotesSection />}
              {section === "support" && <AdminSupportSection />}
              {section === "messages" && (
                <MessagesSection
                  messages={messages}
                  members={members}
                  adminMemberId={adminMemberId}
                  getMemberName={getMemberName}
                  formatDate={formatDate}
                  chatTarget={chatTarget}
                  setChatTarget={setChatTarget}
                  chatMessage={chatMessage}
                  setChatMessage={setChatMessage}
                  handleSendMessage={handleSendMessage}
                  bulkMessage={bulkMessage}
                  setBulkMessage={setBulkMessage}
                  handleBulkMessage={handleBulkMessage}
                />
              )}
              {section === "packages" && (
                <PackagesSection
                  packages={packages}
                  openPkgDialog={openPkgDialog}
                  onDeletePkg={setDeletePkgId}
                />
              )}
              {section === "gateway" && (
                <PaymentGatewaySection userId={userId} />
              )}
              {section === "eft" && (
                <EftSettingsSection userId={userId} members={members} memberMap={memberMap} formatDate={formatDate} />
              )}
              {section === "diagnostics" && (
                <div className="space-y-6">
                  <HealthSettingsCard
                    userId={userId}
                    onSaved={() => setHealthSettingsVersion((v) => v + 1)}
                  />
                  <RouteHostingCheck settingsVersion={healthSettingsVersion} />
                  <RecoveryDiagnosticsCard />
                </div>
              )}
            </>
          )}
        </div>
      </main>
      </div>{/* end flex wrapper */}

      {/* Package Dialog */}
      <Dialog open={pkgDialog} onOpenChange={setPkgDialog}>
        <DialogContent className="max-w-lg bg-card">
          <DialogHeader>
            <DialogTitle className="font-display">{editPkg ? "Edit" : "Create"} Package</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-xs font-medium">Package Name *</Label>
              <Input value={pkgName} onChange={(e) => setPkgName(e.target.value)} placeholder="e.g. Premium Membership" className="mt-1" />
            </div>
            <div>
              <Label className="text-xs font-medium">Description</Label>
              <Textarea value={pkgDesc} onChange={(e) => setPkgDesc(e.target.value)} placeholder="What does this package include?" className="mt-1" rows={2} />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs font-medium">Price *</Label>
                <Input type="number" value={pkgPrice} onChange={(e) => setPkgPrice(e.target.value)} placeholder="5.00" className="mt-1" />
              </div>
              <div>
                <Label className="text-xs font-medium">Currency</Label>
                <Select value={pkgCurrency} onValueChange={setPkgCurrency}>
                  <SelectTrigger className="mt-1 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-popover z-50">
                    {["ZAR", "EUR", "USD", "GBP"].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs font-medium">Duration (days)</Label>
                <Input type="number" value={pkgDuration} onChange={(e) => setPkgDuration(e.target.value)} className="mt-1" />
              </div>
            </div>
            <div>
              <Label className="text-xs font-medium">Type</Label>
              <Select value={pkgType} onValueChange={setPkgType}>
                <SelectTrigger className="mt-1 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-popover z-50">
                  <SelectItem value="premium">Plan 1: Traveler (premium)</SelectItem>
                  <SelectItem value="priority">Extra priority slot</SelectItem>
                  <SelectItem value="bundle">Plan 2: Creator (bundle)</SelectItem>
                  <SelectItem value="business">Plan 3: Business</SelectItem>
                  <SelectItem value="agent">Plan 4: Travel Agent, monthly (agent)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs font-medium">Features (one per line)</Label>
              <Textarea value={pkgFeatures} onChange={(e) => setPkgFeatures(e.target.value)} placeholder="AI Trip Builder&#10;Community Posts" className="mt-1" rows={3} />
            </div>
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium">Active</Label>
              <Switch checked={pkgActive} onCheckedChange={setPkgActive} />
            </div>
            <Button onClick={handleSavePkg} className="w-full bg-accent text-accent-foreground hover:bg-accent/80">
              {editPkg ? "Update Package" : "Create Package"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Role Management Dialog */}
      <Dialog open={roleDialogOpen} onOpenChange={setRoleDialogOpen}>
        <DialogContent className="max-w-sm bg-card">
          <DialogHeader>
            <DialogTitle className="font-display flex items-center gap-2">
              <UserCog className="h-5 w-5 text-accent" />
              Manage Role
            </DialogTitle>
          </DialogHeader>
          {roleTargetMember && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Avatar className="h-10 w-10">
                  <AvatarImage src={roleTargetMember.avatar_url ?? undefined} className="object-cover" />
                  <AvatarFallback className="bg-muted">{roleTargetMember.full_name?.slice(0, 2).toUpperCase()}</AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-semibold text-sm text-foreground">{roleTargetMember.full_name}</p>
                  <p className="text-xs text-muted-foreground">{roleTargetMember.contact_email || "No contact email"}</p>
                </div>
              </div>
              <div>
                <Label className="text-xs font-medium">Role</Label>
                <Select value={selectedRole} onValueChange={setSelectedRole}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-popover z-50">
                    <SelectItem value="user">User</SelectItem>
                    <SelectItem value="moderator">Moderator</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleSaveRole} className="w-full bg-accent text-accent-foreground hover:bg-accent/80">
                Save Role
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Package Confirmation */}
      <Dialog open={!!deletePkgId} onOpenChange={(open) => !open && setDeletePkgId(null)}>
        <DialogContent className="max-w-sm bg-card">
          <DialogHeader>
            <DialogTitle className="font-display text-destructive">Delete Package</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">Are you sure you want to delete this package? This action cannot be undone.</p>
          <div className="flex gap-2 justify-end pt-2">
            <Button variant="outline" size="sm" onClick={() => setDeletePkgId(null)}>Cancel</Button>
            <Button variant="destructive" size="sm" onClick={confirmDeletePkg}>Delete</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Generic Delete Confirmation */}
      <Dialog open={!!deleteConfirm} onOpenChange={(open) => !open && setDeleteConfirm(null)}>
        <DialogContent className="max-w-sm bg-card">
          <DialogHeader>
            <DialogTitle className="font-display text-destructive">Delete {deleteConfirm?.label}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">Are you sure you want to delete this {deleteConfirm?.type?.replace("_", " ")}? This action cannot be undone.</p>
          <div className="flex gap-2 justify-end pt-2">
            <Button variant="outline" size="sm" onClick={() => setDeleteConfirm(null)}>Cancel</Button>
            <Button variant="destructive" size="sm" onClick={executeDelete}>Delete</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Member Dialog */}
      <Dialog open={editMemberDialog} onOpenChange={setEditMemberDialog}>
        <DialogContent className="max-w-md bg-card">
          <DialogHeader>
            <DialogTitle className="font-display flex items-center gap-2">
              <Pencil className="h-5 w-5 text-accent" />
              Edit Member
            </DialogTitle>
          </DialogHeader>
          {editMember && (
            <div className="space-y-4">
              <div>
                <Label className="text-xs font-medium">Full Name *</Label>
                <Input value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={100} className="mt-1" />
              </div>
              <div>
                <Label className="text-xs font-medium">Contact Email</Label>
                <Input type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} maxLength={255} className="mt-1" />
              </div>
              <div>
                <Label className="text-xs font-medium">Description</Label>
                <Textarea value={editDesc} onChange={(e) => setEditDesc(e.target.value)} maxLength={2000} className="mt-1" rows={3} />
                <p className="text-[10px] text-muted-foreground mt-1">{editDesc.length}/2000</p>
              </div>
              <div>
                <Label className="text-xs font-medium">Website</Label>
                <Input value={editWebsite} onChange={(e) => setEditWebsite(e.target.value)} maxLength={255} className="mt-1" placeholder="https://..." />
              </div>
              <div>
                <Label className="text-xs font-medium">Status</Label>
                <Select value={editStatus} onValueChange={setEditStatus}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-popover z-50">
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="verified">Verified</SelectItem>
                    <SelectItem value="suspended">Suspended</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleSaveMember} className="w-full bg-accent text-accent-foreground hover:bg-accent/80">
                Save Changes
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <SiteFooter />
    </div>
  );
}

/* === Pagination helper === */
const PAGE_SIZE = 12;

function usePagination<T>(items: T[], pageSize = PAGE_SIZE) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safeP = Math.min(page, totalPages);
  const paged = items.slice((safeP - 1) * pageSize, safeP * pageSize);
  return { page: safeP, setPage, totalPages, paged, total: items.length };
}

function PaginationBar({ page, totalPages, setPage, total, label }: { page: number; totalPages: number; setPage: (p: number) => void; total: number; label?: string }) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between pt-3 px-1">
      <span className="text-xs text-muted-foreground">{label ? `${total} ${label}` : `${total} items`} · Page {page}/{totalPages}</span>
      <div className="flex gap-1">
        <Button variant="outline" size="sm" className="h-7 px-2 text-xs" disabled={page <= 1} onClick={() => setPage(page - 1)}>
          <ChevronLeft className="h-3 w-3 mr-0.5" /> Prev
        </Button>
        <Button variant="outline" size="sm" className="h-7 px-2 text-xs" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
          Next <ChevronRight className="h-3 w-3 ml-0.5" />
        </Button>
      </div>
    </div>
  );
}

/* === Sub-sections === */

function OverviewSection({
  stats,
  healthSettingsVersion,
}: {
  stats: Stats | null;
  healthSettingsVersion: number;
}) {
  const cards = [
    { icon: Users, label: "Total Members", value: stats?.totalMembers ?? 0 },
    { icon: Users, label: "Free Members", value: stats?.freeMembers ?? 0 },
    { icon: Star, label: "Subscribers", value: stats?.subscribedMembers ?? 0, accent: true },
    { icon: MapPin, label: "Trips", value: stats?.totalTrips ?? 0 },
    { icon: MapPin, label: "AI Trips", value: stats?.totalAiTrips ?? 0 },
    { icon: MessageSquare, label: "Messages", value: stats?.totalMessages ?? 0 },
    { icon: CreditCard, label: "Priority slots", value: stats?.activeSubscriptions ?? 0, accent: true },
    { icon: DollarSign, label: "Revenue (€)", value: stats?.totalRevenue ?? 0, accent: true },
    { icon: FileText, label: "Reviews", value: stats?.totalReviews ?? 0 },
  ];
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
        {cards.map((c, i) => (
          <Card key={i} className={c.accent ? "border-accent/30 bg-accent/5" : ""}>
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`p-2 rounded-lg ${c.accent ? "bg-accent/10" : "bg-muted"}`}>
                <c.icon className={`h-5 w-5 ${c.accent ? "text-accent" : "text-muted-foreground"}`} />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{c.value}</p>
                <p className="text-xs text-muted-foreground">{c.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <HealthWidget settingsVersion={healthSettingsVersion} />
    </div>
  );
}

function MembersSection({ members, searchQuery, setSearchQuery, subscribedMemberIds, formatDate, handleMemberStatus, onDeleteMember, navigate, getMemberRole, openRoleDialog, openEditMember, onResetPassword }: any) {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const { convert: convertCcy, format: formatCcy } = useCurrency();

  const filtered = members.filter((m: any) => {
    if (statusFilter !== "all" && (m.status || "active") !== statusFilter) return false;
    if (typeFilter === "subscribed" && !subscribedMemberIds.has(m.id)) return false;
    if (typeFilter === "free" && subscribedMemberIds.has(m.id)) return false;
    return true;
  });
  // Hooks run at the top of the component, not inside the render callback below.
  const { page, setPage, totalPages, paged, total } = usePagination(filtered);

  const roleBadgeColor = (role: string) => {
    if (role === "admin") return "bg-destructive/10 text-destructive border-destructive/30";
    if (role === "moderator") return "bg-accent/10 text-accent border-accent/30";
    return "";
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search members..." value={searchQuery} onChange={(e: any) => setSearchQuery(e.target.value)} className="pl-9" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-36 text-sm"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent className="bg-popover z-50">
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="verified">Verified</SelectItem>
            <SelectItem value="suspended">Suspended</SelectItem>
          </SelectContent>
        </Select>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-36 text-sm"><SelectValue placeholder="Type" /></SelectTrigger>
          <SelectContent className="bg-popover z-50">
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="subscribed">Subscribed</SelectItem>
            <SelectItem value="free">Free</SelectItem>
          </SelectContent>
        </Select>
        <Badge variant="secondary">{filtered.length} members</Badge>
      </div>
      {(() => {
        return (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {paged.map((m: any) => {
                const isSubscribed = subscribedMemberIds.has(m.id);
                const countriesCount = (m.countries_visited || []).length;
                const isSuspended = m.status === "suspended";
                const role = getMemberRole(m.user_id);
                return (
                  <Card key={m.id} className={`overflow-hidden transition-colors ${isSuspended ? "opacity-60 border-destructive/30" : ""}`}>
                    <CardContent className="p-0">
                      <div className="h-16 bg-gradient-to-r from-accent/20 to-primary/10 relative">
                        <Avatar className="h-16 w-16 absolute -bottom-8 left-4 border-4 border-card shadow-lg">
                          <AvatarImage src={m.avatar_url ?? undefined} className="object-cover" />
                          <AvatarFallback className="text-lg font-bold bg-muted">{m.full_name?.slice(0, 2).toUpperCase()}</AvatarFallback>
                        </Avatar>
                        <div className="absolute top-2 right-2 flex gap-1">
                          {role !== "user" && (
                            <Badge className={`text-[10px] ${roleBadgeColor(role)}`}>{role}</Badge>
                          )}
                          <Badge variant={isSubscribed ? "default" : "secondary"} className="text-[10px]">{isSubscribed ? "Subscribed" : "Free"}</Badge>
                          <Badge variant={m.status === "active" ? "default" : m.status === "verified" ? "secondary" : "destructive"} className="text-[10px]">{m.status || "active"}</Badge>
                        </div>
                      </div>
                      <div className="pt-10 px-4 pb-4 space-y-3">
                        <div>
                          <h3 className="font-semibold text-sm text-foreground cursor-pointer hover:text-accent transition-colors" onClick={() => navigate(`/member/${m.id}`)}>{m.full_name}</h3>
                          <p className="text-xs text-muted-foreground truncate">{m.contact_email || "No contact email"}</p>
                        </div>
                        {m.description && <p className="text-xs text-muted-foreground line-clamp-2">{m.description}</p>}
                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="bg-muted/50 rounded-md py-1.5"><p className="text-sm font-bold text-foreground">{countriesCount}</p><p className="text-[10px] text-muted-foreground">Countries</p></div>
                          <div className="bg-muted/50 rounded-md py-1.5"><p className="text-sm font-bold text-foreground">{m.trip_count ?? 0}</p><p className="text-[10px] text-muted-foreground">Trips</p></div>
                          <div className="bg-muted/50 rounded-md py-1.5"><p className="text-sm font-bold text-foreground">{(m.classifications || []).length}</p><p className="text-[10px] text-muted-foreground">Skills</p></div>
                        </div>
                        {m.consultancy_available && (
                          <div className="flex items-center gap-1.5 text-xs text-accent" title={m.consultancy_rate ? `Native: ${m.consultancy_rate} ${m.consultancy_currency}` : undefined}><CheckCircle className="h-3 w-3" /><span>Consultancy: {formatCcy(convertCcy(Number(m.consultancy_rate || 0), m.consultancy_currency || "EUR"))}</span></div>
                        )}
                        {m.website && <p className="text-[11px] text-muted-foreground truncate">🌐 {m.website}</p>}
                        <div className="flex items-center justify-between pt-1 border-t border-border">
                          <span className="text-[10px] text-muted-foreground">Joined {formatDate(m.created_at)}</span>
                          <div className="flex gap-1">
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" title="View Profile" onClick={() => navigate(`/member/${m.id}`)}><Eye className="h-3.5 w-3.5 text-muted-foreground" /></Button>
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" title="Edit Member" onClick={() => openEditMember(m)}><Pencil className="h-3.5 w-3.5 text-muted-foreground" /></Button>
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" title="Manage Role" onClick={() => openRoleDialog(m)}><UserCog className="h-3.5 w-3.5 text-muted-foreground" /></Button>
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" title="Reset Password" onClick={() => onResetPassword(m)}><Key className="h-3.5 w-3.5 text-muted-foreground" /></Button>
                            {m.status !== "verified" && <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-accent" title="Verify" onClick={() => handleMemberStatus(m.id, "verified")}><CheckCircle className="h-3.5 w-3.5" /></Button>}
                            {!isSuspended ? (
                              <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive" title="Ban" onClick={() => handleMemberStatus(m.id, "suspended")}><Ban className="h-3.5 w-3.5" /></Button>
                            ) : (
                              <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-accent" title="Unban" onClick={() => handleMemberStatus(m.id, "active")}><CheckCircle className="h-3.5 w-3.5" /></Button>
                            )}
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive" title="Delete Member" onClick={() => onDeleteMember(m.id, m.full_name)}><Trash2 className="h-3.5 w-3.5" /></Button>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
              {filtered.length === 0 && <div className="col-span-full text-center text-muted-foreground py-12">No members found</div>}
            </div>
            <PaginationBar page={page} totalPages={totalPages} setPage={setPage} total={total} label="members" />
          </>
        );
      })()}
    </div>
  );
}

function TripsSection({ trips, aiTrips, reviews, getUserName, getMemberName, formatDate, onDeleteReview, onDeleteTrip, onDeleteAiTrip, navigate }: any) {
  const tripsPag = usePagination(trips, 15);
  const aiTripsPag = usePagination(aiTrips, 15);
  const reviewsPag = usePagination(reviews, 15);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle className="text-base">Published Trips ({trips.length})</CardTitle></CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow><TableHead>Title</TableHead><TableHead>Author</TableHead><TableHead>Countries</TableHead><TableHead>Status</TableHead><TableHead>Created</TableHead><TableHead></TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {tripsPag.paged.map((t: any) => (
                <TableRow key={t.id}>
                  <TableCell className="font-medium text-sm cursor-pointer hover:text-accent" onClick={() => navigate(`/trip/${t.id}`)}>{t.title}</TableCell>
                  <TableCell className="text-sm">{t.member_id ? getMemberName(t.member_id) : getUserName(t.user_id)}</TableCell>
                  <TableCell><Badge variant="secondary" className="text-[10px]">{(t.countries || []).join(", ") || "—"}</Badge></TableCell>
                  <TableCell><Badge variant={t.status === "published" ? "default" : "secondary"} className="text-[10px]">{t.status}</Badge></TableCell>
                  <TableCell className="text-muted-foreground text-xs">{formatDate(t.created_at)}</TableCell>
                  <TableCell>
                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive" title="Delete Trip" onClick={() => onDeleteTrip(t.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {trips.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">No trips</TableCell></TableRow>}
            </TableBody>
          </Table>
          <PaginationBar page={tripsPag.page} totalPages={tripsPag.totalPages} setPage={tripsPag.setPage} total={tripsPag.total} label="trips" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">AI Trip Posts ({aiTrips.length})</CardTitle></CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow><TableHead>Title</TableHead><TableHead>Author</TableHead><TableHead>Created</TableHead><TableHead></TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {aiTripsPag.paged.map((t: any) => (
                <TableRow key={t.id}>
                  <TableCell className="font-medium text-sm">{t.title}</TableCell>
                  <TableCell className="text-sm">{getUserName(t.user_id)}</TableCell>
                  <TableCell className="text-muted-foreground text-xs">{formatDate(t.created_at)}</TableCell>
                  <TableCell>
                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive" title="Delete AI Trip" onClick={() => onDeleteAiTrip(t.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {aiTrips.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-8">No AI trips</TableCell></TableRow>}
            </TableBody>
          </Table>
          <PaginationBar page={aiTripsPag.page} totalPages={aiTripsPag.totalPages} setPage={aiTripsPag.setPage} total={aiTripsPag.total} label="AI trips" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Trip Reviews ({reviews.length})</CardTitle></CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow><TableHead>Author</TableHead><TableHead>Title</TableHead><TableHead>Rating</TableHead><TableHead>Content</TableHead><TableHead>Date</TableHead><TableHead></TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {reviewsPag.paged.map((r: any) => (
                <TableRow key={r.id}>
                  <TableCell className="text-sm">{getUserName(r.user_id)}</TableCell>
                  <TableCell className="font-medium text-sm">{r.title}</TableCell>
                  <TableCell>{"⭐".repeat(r.rating)}</TableCell>
                  <TableCell className="max-w-[200px] truncate text-xs text-muted-foreground">{r.content}</TableCell>
                  <TableCell className="text-muted-foreground text-xs">{formatDate(r.created_at)}</TableCell>
                  <TableCell>
                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive" onClick={() => onDeleteReview(r.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {reviews.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">No reviews</TableCell></TableRow>}
            </TableBody>
          </Table>
          <PaginationBar page={reviewsPag.page} totalPages={reviewsPag.totalPages} setPage={reviewsPag.setPage} total={reviewsPag.total} label="reviews" />
        </CardContent>
      </Card>
    </div>
  );
}

function PaymentsSection({ subscriptions, stats, getMemberName, formatDate }: any) {
  const subsPag = usePagination(subscriptions, 15);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-accent/30 bg-accent/5">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total Revenue</p>
            <p className="text-2xl font-bold text-accent">€{stats?.totalRevenue ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Active priority slots</p>
            <p className="text-2xl font-bold text-foreground">{stats?.activeSubscriptions ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total Payments</p>
            <p className="text-2xl font-bold text-foreground">{stats?.totalSubscriptions ?? 0}</p>
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader><CardTitle className="text-base">Priority Listings & Subscriptions</CardTitle></CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow><TableHead>Member</TableHead><TableHead>Amount</TableHead><TableHead>Countries</TableHead><TableHead>Classifications</TableHead><TableHead>Status</TableHead><TableHead>Expires</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {subsPag.paged.map((s: any) => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium text-sm">{getMemberName(s.member_id)}</TableCell>
                  <TableCell className="font-medium">{s.currency} {s.amount_paid}</TableCell>
                  <TableCell><Badge variant="secondary" className="text-[10px]">{(s.countries || []).join(", ") || "—"}</Badge></TableCell>
                  <TableCell><Badge variant="secondary" className="text-[10px]">{(s.classifications || []).join(", ") || "—"}</Badge></TableCell>
                  <TableCell><Badge variant={s.payment_status === "completed" ? "default" : "destructive"} className="text-[10px]">{s.payment_status}</Badge></TableCell>
                  <TableCell className="text-muted-foreground text-xs">{formatDate(s.expires_at)}</TableCell>
                </TableRow>
              ))}
              {subscriptions.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">No subscriptions</TableCell></TableRow>}
            </TableBody>
          </Table>
          <PaginationBar page={subsPag.page} totalPages={subsPag.totalPages} setPage={subsPag.setPage} total={subsPag.total} label="subscriptions" />
        </CardContent>
      </Card>
    </div>
  );
}

function MessagesSection({ messages, members, adminMemberId, getMemberName, formatDate, chatTarget, setChatTarget, chatMessage, setChatMessage, handleSendMessage, bulkMessage, setBulkMessage, handleBulkMessage }: any) {
  const msgPag = usePagination(messages, 20);
  return (
    <div className="space-y-6">
      <Card className="border-accent/20">
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Send className="h-4 w-4 text-accent" /> Broadcast to All Members</CardTitle></CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Textarea value={bulkMessage} onChange={(e: any) => setBulkMessage(e.target.value)} placeholder="Type a message to all members..." className="flex-1" rows={2} />
            <Button onClick={handleBulkMessage} className="bg-accent text-accent-foreground hover:bg-accent/80 self-end" disabled={!bulkMessage.trim()}>
              <Send className="h-4 w-4 mr-1" /> Send
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Send Individual Message</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-3">
            <Select value={chatTarget?.id || ""} onValueChange={(val) => setChatTarget(members.find((m: any) => m.id === val))}>
              <SelectTrigger><SelectValue placeholder="Select member..." /></SelectTrigger>
              <SelectContent className="bg-popover z-50 max-h-60">
                {members.filter((m: any) => m.id !== adminMemberId).map((m: any) => (
                  <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {chatTarget && (
              <div className="flex gap-2">
                <Input value={chatMessage} onChange={(e: any) => setChatMessage(e.target.value)} placeholder={`Message ${chatTarget.full_name}...`} className="flex-1" onKeyDown={(e: any) => e.key === "Enter" && handleSendMessage(chatTarget.id, chatMessage)} />
                <Button onClick={() => handleSendMessage(chatTarget.id, chatMessage)} className="bg-accent text-accent-foreground hover:bg-accent/80" disabled={!chatMessage.trim()}>
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Recent Messages ({messages.length})</CardTitle></CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow><TableHead>From</TableHead><TableHead>To</TableHead><TableHead>Message</TableHead><TableHead>Status</TableHead><TableHead>Date</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {msgPag.paged.map((m: any) => (
                <TableRow key={m.id}>
                  <TableCell className="text-sm">{getMemberName(m.sender_id)}</TableCell>
                  <TableCell className="text-sm">{getMemberName(m.receiver_id)}</TableCell>
                  <TableCell className="max-w-[250px] truncate text-xs">{m.content}</TableCell>
                  <TableCell><Badge variant={m.read ? "secondary" : "destructive"} className="text-[10px]">{m.read ? "Read" : "Unread"}</Badge></TableCell>
                  <TableCell className="text-muted-foreground text-xs">{formatDate(m.created_at)}</TableCell>
                </TableRow>
              ))}
              {messages.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">No messages</TableCell></TableRow>}
            </TableBody>
          </Table>
          <PaginationBar page={msgPag.page} totalPages={msgPag.totalPages} setPage={msgPag.setPage} total={msgPag.total} label="messages" />
        </CardContent>
      </Card>
    </div>
  );
}

function PackagesSection({ packages, openPkgDialog, onDeletePkg }: any) {
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" className="bg-accent text-accent-foreground hover:bg-accent/80 text-xs gap-1.5" onClick={() => openPkgDialog()}>
          <Plus className="h-3 w-3" /> New Package
        </Button>
      </div>
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow><TableHead>Name</TableHead><TableHead>Type</TableHead><TableHead>Price</TableHead><TableHead>Duration</TableHead><TableHead>Active</TableHead><TableHead>Actions</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {packages.map((p: any) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell><Badge variant="secondary" className="text-[10px]">{p.package_type}</Badge></TableCell>
                  <TableCell className="font-medium">{p.currency} {p.price}</TableCell>
                  <TableCell className="text-sm">{p.duration_days}d</TableCell>
                  <TableCell><Badge variant={p.is_active ? "default" : "secondary"} className="text-[10px]">{p.is_active ? "Active" : "Off"}</Badge></TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => openPkgDialog(p)}><Pencil className="h-3.5 w-3.5" /></Button>
                      <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive" onClick={() => onDeletePkg(p.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {packages.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">No packages</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function PaymentGatewaySection({ userId }: { userId?: string }) {
  const [settings, setSettings] = useState<Record<string, string>>({
    merchant_id: "",
    merchant_key: "",
    passphrase: "",
    mode: "sandbox",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      const { data } = await supabase
        .from("payment_settings")
        .select("setting_key, setting_value");
      if (data) {
        const map: Record<string, string> = { ...settings };
        data.forEach((row: any) => {
          map[row.setting_key] = row.setting_value;
        });
        setSettings(map);
      }
      setLoading(false);
    };
    fetchSettings();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    const entries = Object.entries(settings);
    for (const [key, value] of entries) {
      const { data: existing } = await supabase
        .from("payment_settings")
        .select("id")
        .eq("setting_key", key)
        .maybeSingle();

      if (existing) {
        await supabase
          .from("payment_settings")
          .update({ setting_value: value, updated_by: userId })
          .eq("setting_key", key);
      } else {
        await (supabase.from("payment_settings") as any).insert({
          setting_key: key,
          setting_value: value,
          updated_by: userId,
        });
      }
    }
    // Consultancy platform fee has been deactivated — nothing to push.
    setSaving(false);
    toast({ title: "Payment gateway settings saved", description: "Configuration has been updated successfully." });
  };

  if (loading) {
    return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Settings className="h-4 w-4 text-accent" />
            PayFast Gateway Configuration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium flex items-center gap-1.5">
                <Key className="h-3.5 w-3.5 text-muted-foreground" />
                Merchant ID
              </Label>
              <Input
                value={settings.merchant_id}
                onChange={(e) => setSettings((s) => ({ ...s, merchant_id: e.target.value }))}
                placeholder="e.g. 10000100"
                className="font-mono text-sm"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium flex items-center gap-1.5">
                <Key className="h-3.5 w-3.5 text-muted-foreground" />
                Merchant Key
              </Label>
              <Input
                value={settings.merchant_key}
                onChange={(e) => setSettings((s) => ({ ...s, merchant_key: e.target.value }))}
                placeholder="e.g. 46f0cd694581a"
                type="password"
                className="font-mono text-sm"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-medium flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-muted-foreground" />
              Passphrase
            </Label>
            <Input
              value={settings.passphrase}
              onChange={(e) => setSettings((s) => ({ ...s, passphrase: e.target.value }))}
              placeholder="Your PayFast passphrase"
              type="password"
              className="font-mono text-sm max-w-md"
            />
            <p className="text-xs text-muted-foreground">Set in your PayFast dashboard under Security Settings</p>
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-medium flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-muted-foreground" />
              Environment Mode
            </Label>
            <div className="flex items-center gap-4">
              <button
                onClick={() => setSettings((s) => ({ ...s, mode: "sandbox" }))}
                className={`flex items-center gap-2 px-4 py-2 rounded-md border text-sm transition-colors ${
                  settings.mode === "sandbox"
                    ? "bg-accent/10 border-accent text-accent font-medium"
                    : "border-border text-muted-foreground hover:bg-muted"
                }`}
              >
                {settings.mode === "sandbox" ? <ToggleRight className="h-4 w-4" /> : <ToggleLeft className="h-4 w-4" />}
                Sandbox (Testing)
              </button>
              <button
                onClick={() => setSettings((s) => ({ ...s, mode: "production" }))}
                className={`flex items-center gap-2 px-4 py-2 rounded-md border text-sm transition-colors ${
                  settings.mode === "production"
                    ? "bg-destructive/10 border-destructive text-destructive font-medium"
                    : "border-border text-muted-foreground hover:bg-muted"
                }`}
              >
                {settings.mode === "production" ? <ToggleRight className="h-4 w-4" /> : <ToggleLeft className="h-4 w-4" />}
                Production (Live)
              </button>
            </div>
            {settings.mode === "production" && (
              <p className="text-xs text-destructive font-medium mt-1">⚠️ Production mode — real payments will be processed</p>
            )}
          </div>

          <div className="pt-2 border-t border-border">
            <Button
              onClick={handleSave}
              disabled={saving}
              className="bg-accent text-accent-foreground hover:bg-accent/80 text-sm gap-1.5"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle className="h-3.5 w-3.5" />}
              {saving ? "Saving…" : "Save Configuration"}
            </Button>
          </div>
        </CardContent>
      </Card>


      <Card>
        <CardHeader>
          <CardTitle className="text-base">Integration Info</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="text-sm space-y-1">
            <p className="text-muted-foreground">
              <span className="font-medium text-foreground">ITN Callback URL:</span>{" "}
              <code className="bg-muted px-1.5 py-0.5 rounded text-xs break-all">
                {import.meta.env.VITE_SUPABASE_URL}/functions/v1/payfast-itn
              </code>
            </p>
            <p className="text-xs text-muted-foreground">
              Add this URL to your PayFast dashboard under "Notify URL" for server-to-server payment confirmations.
            </p>
          </div>
          <div className="text-sm space-y-1">
            <p className="text-muted-foreground">
              <span className="font-medium text-foreground">Gateway:</span> PayFast ({settings.mode === "sandbox" ? "sandbox.payfast.co.za" : "www.payfast.co.za"})
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function EftSettingsSection({ userId, members, memberMap, formatDate }: { userId?: string; members: any[]; memberMap: Record<string, string>; formatDate: (d: string) => string }) {
  const [eftSettings, setEftSettings] = useState<Record<string, string>>({
    eft_enabled: "false",
    eft_bank_name: "",
    eft_account_number: "",
    eft_branch_code: "",
    eft_swift_code: "",
    eft_iban: "",
    eft_account_holder: "",
    eft_account_type: "Cheque",
    eft_reference_instructions: "Use your full name and email as reference",
    eft_payment_instructions: "",
  });
  const [eftPayments, setEftPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchData = async () => {
    const [settingsRes, paymentsRes] = await Promise.all([
      supabase.from("payment_settings").select("setting_key, setting_value"),
      supabase.from("eft_payments").select("*").order("created_at", { ascending: false }),
    ]);
    if (settingsRes.data) {
      const map: Record<string, string> = { ...eftSettings };
      settingsRes.data.forEach((row: any) => {
        if (row.setting_key.startsWith("eft_")) {
          map[row.setting_key] = row.setting_value;
        }
      });
      setEftSettings(map);
    }
    setEftPayments(paymentsRes.data || []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const handleSaveSettings = async () => {
    setSaving(true);
    for (const [key, value] of Object.entries(eftSettings)) {
      const { data: existing } = await supabase
        .from("payment_settings")
        .select("id")
        .eq("setting_key", key)
        .maybeSingle();
      if (existing) {
        await supabase.from("payment_settings").update({ setting_value: value, updated_by: userId }).eq("setting_key", key);
      } else {
        await (supabase.from("payment_settings") as any).insert({ setting_key: key, setting_value: value, updated_by: userId });
      }
    }
    setSaving(false);
    toast({ title: "EFT settings saved" });
  };

  const handleUpdatePaymentStatus = async (paymentId: string, status: string, adminNotes?: string) => {
    const updatePayload: any = { status };
    if (adminNotes !== undefined) updatePayload.admin_notes = adminNotes;
    const { error } = await supabase.from("eft_payments").update(updatePayload).eq("id", paymentId);
    if (error) {
      toast({ title: "Update failed", description: error.message, variant: "destructive" });
      return;
    }
    // If approved, create actual subscription
    if (status === "approved") {
      const payment = eftPayments.find((p) => p.id === paymentId);
      if (payment) {
        // For "agent" (monthly), the database sets the month's start and end.
        if (["premium", "bundle", "business", "agent"].includes(payment.package_type)) {
          await (supabase.from("member_subscriptions") as any).insert({
            user_id: payment.user_id,
            member_id: payment.member_id,
            package_id: null,
            plan: payment.package_type,
            status: "active",
            amount_paid: payment.amount,
            currency: payment.currency,
            payment_id: `eft_${payment.id}`,
          });
        }
        if (["priority", "bundle", "business"].includes(payment.package_type) && payment.slots) {
          const slotsArr = Array.isArray(payment.slots) ? payment.slots : [payment.slots];
          for (const slot of slotsArr) {
            await (supabase.from("priority_subscriptions") as any).insert({
              member_id: payment.member_id,
              countries: slot.countries || [],
              classifications: slot.classifications || [],
              amount_paid: payment.amount / slotsArr.length,
              currency: payment.currency,
              payment_id: `eft_${payment.id}`,
              payment_status: "completed",
            });
          }
        }
        if (payment.package_type === "consultancy_session" && (payment as any).consultancy_session_id) {
          // Marking the session paid triggers the wallet credit via the
          // credit_wallet_on_session_paid trigger.
          await (supabase.from("consultancy_sessions") as any)
            .update({ status: "paid", payment_id: `eft_${payment.id}`, paid_at: new Date().toISOString() })
            .eq("id", (payment as any).consultancy_session_id);
        }
      }
    }
    // If rejected, cancel any linked consultancy session so the consultant's slot is freed.
    if (status === "rejected") {
      const payment = eftPayments.find((p) => p.id === paymentId);
      if (payment && payment.package_type === "consultancy_session" && (payment as any).consultancy_session_id) {
        await (supabase.from("consultancy_sessions") as any)
          .update({ status: "cancelled" })
          .eq("id", (payment as any).consultancy_session_id);
      }
    }
    setEftPayments((prev) => prev.map((p) => p.id === paymentId ? { ...p, ...updatePayload } : p));
    toast({ title: `Payment ${status}` });
  };

  const [notesDialog, setNotesDialog] = useState<{ id: string; notes: string } | null>(null);
  const eftPag = usePagination(eftPayments, 15);

  if (loading) {
    return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="space-y-6">
      {/* EFT Bank Details Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Landmark className="h-4 w-4 text-accent" />
            EFT Bank Details & Configuration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between p-3 rounded-lg bg-secondary/50 border border-border">
            <div>
              <p className="text-sm font-medium text-foreground">Enable EFT Payments</p>
              <p className="text-xs text-muted-foreground">Show EFT as a payment option on the subscription page</p>
            </div>
            <Switch
              checked={eftSettings.eft_enabled === "true"}
              onCheckedChange={(v) => setEftSettings((s) => ({ ...s, eft_enabled: v ? "true" : "false" }))}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium">Bank Name</Label>
              <Input value={eftSettings.eft_bank_name} onChange={(e) => setEftSettings((s) => ({ ...s, eft_bank_name: e.target.value }))} placeholder="e.g. First National Bank" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium">Account Holder</Label>
              <Input value={eftSettings.eft_account_holder} onChange={(e) => setEftSettings((s) => ({ ...s, eft_account_holder: e.target.value }))} placeholder="e.g. TravelogueX (Pty) Ltd" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium">Account Number</Label>
              <Input value={eftSettings.eft_account_number} onChange={(e) => setEftSettings((s) => ({ ...s, eft_account_number: e.target.value }))} placeholder="e.g. 62123456789" className="font-mono" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium">Branch Code</Label>
              <Input value={eftSettings.eft_branch_code} onChange={(e) => setEftSettings((s) => ({ ...s, eft_branch_code: e.target.value }))} placeholder="e.g. 250655" className="font-mono" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium">SWIFT Code</Label>
              <Input value={eftSettings.eft_swift_code} onChange={(e) => setEftSettings((s) => ({ ...s, eft_swift_code: e.target.value }))} placeholder="e.g. FIRNZAJJ" className="font-mono" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium">IBAN</Label>
              <Input value={eftSettings.eft_iban} onChange={(e) => setEftSettings((s) => ({ ...s, eft_iban: e.target.value }))} placeholder="e.g. DE89370400440532013000" className="font-mono" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium">Account Type</Label>
              <Select value={eftSettings.eft_account_type} onValueChange={(v) => setEftSettings((s) => ({ ...s, eft_account_type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent className="bg-popover z-50">
                  <SelectItem value="Cheque">Cheque</SelectItem>
                  <SelectItem value="Savings">Savings</SelectItem>
                  <SelectItem value="Current">Current</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-medium">Reference Instructions</Label>
            <Input value={eftSettings.eft_reference_instructions} onChange={(e) => setEftSettings((s) => ({ ...s, eft_reference_instructions: e.target.value }))} placeholder="e.g. Use your full name as payment reference" />
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-medium">Additional Payment Instructions</Label>
            <Textarea value={eftSettings.eft_payment_instructions} onChange={(e: any) => setEftSettings((s) => ({ ...s, eft_payment_instructions: e.target.value }))} placeholder="Any additional instructions for the user..." rows={3} />
          </div>

          <div className="pt-2 border-t border-border">
            <Button onClick={handleSaveSettings} disabled={saving} className="bg-accent text-accent-foreground hover:bg-accent/80 text-sm gap-1.5">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle className="h-3.5 w-3.5" />}
              {saving ? "Saving…" : "Save EFT Settings"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* EFT Payments Management */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-accent" />
            EFT Payment Requests ({eftPayments.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Member</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead>Proof</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {eftPag.paged.map((p: any) => (
                <TableRow key={p.id}>
                  <TableCell className="text-sm font-medium">{memberMap[p.member_id] || p.member_id.slice(0, 8)}</TableCell>
                  <TableCell><Badge variant="secondary" className="text-[10px]">{p.package_type}</Badge></TableCell>
                  <TableCell className="font-medium">{p.currency} {p.amount}</TableCell>
                  <TableCell className="text-xs font-mono">{p.reference}</TableCell>
                  <TableCell>
                    {p.proof_url ? (
                      <a href={p.proof_url} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline text-xs flex items-center gap-1">
                        <Download className="h-3 w-3" /> View
                      </a>
                    ) : (
                      <span className="text-xs text-muted-foreground">None</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={p.status === "approved" ? "default" : p.status === "rejected" ? "destructive" : "secondary"} className="text-[10px]">
                      {p.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{formatDate(p.created_at)}</TableCell>
                  <TableCell>
                    {p.status === "pending" && (
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-green-600" title="Approve" onClick={() => handleUpdatePaymentStatus(p.id, "approved")}>
                          <CheckCircle className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive" title="Reject" onClick={() => setNotesDialog({ id: p.id, notes: "" })}>
                          <XCircle className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                    {p.status !== "pending" && p.admin_notes && (
                      <span className="text-[10px] text-muted-foreground" title={p.admin_notes}>Notes</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {eftPayments.length === 0 && (
                <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-8">No EFT payment requests</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
          <PaginationBar page={eftPag.page} totalPages={eftPag.totalPages} setPage={eftPag.setPage} total={eftPag.total} label="EFT payments" />
        </CardContent>
      </Card>

      {/* Reject with Notes Dialog */}
      <Dialog open={!!notesDialog} onOpenChange={(open) => !open && setNotesDialog(null)}>
        <DialogContent className="max-w-sm bg-card">
          <DialogHeader>
            <DialogTitle className="font-display text-destructive">Reject EFT Payment</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs font-medium">Reason (optional)</Label>
              <Textarea value={notesDialog?.notes || ""} onChange={(e: any) => setNotesDialog((prev) => prev ? { ...prev, notes: e.target.value } : null)} placeholder="Reason for rejection..." rows={3} className="mt-1" />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" size="sm" onClick={() => setNotesDialog(null)}>Cancel</Button>
              <Button variant="destructive" size="sm" onClick={() => { if (notesDialog) { handleUpdatePaymentStatus(notesDialog.id, "rejected", notesDialog.notes); setNotesDialog(null); } }}>Reject</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
