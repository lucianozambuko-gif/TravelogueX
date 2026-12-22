import { useState, useEffect, useRef, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { Check, Star, CreditCard, Plus, Trash2, Users, Landmark, Upload, Clock, ArrowLeft, Briefcase } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { TRIP_CLASSIFICATIONS } from "@/lib/mockData";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useSubscriptionStatus } from "@/hooks/useSubscriptionStatus";
import { useSubscriptionPackages } from "@/hooks/useSubscriptionPackages";
import ClassificationPicker from "@/components/ClassificationPicker";
import CountryPicker from "@/components/CountryPicker";
import PackageUpgradeConfirmDialog, { type UpgradeLineItem } from "@/components/PackageUpgradeConfirmDialog";
import { useCurrency } from "@/contexts/CurrencyContext";
import { MEMBERSHIP_PLANS, SLOT_BILLING, getPlan, perPeriod, planForPortal, planTotal, type MembershipPlan } from "@/lib/plans";
import { formatDay } from "@/lib/formatDay";

const AVAILABLE_COUNTRIES = [
  "Peru", "Colombia", "Ecuador", "Bolivia", "Thailand", "Vietnam", "Cambodia",
  "Laos", "Myanmar", "Indonesia", "Georgia", "Armenia", "Azerbaijan",
  "Uzbekistan", "Kyrgyzstan", "Kazakhstan", "Tajikistan", "Turkey", "Iran",
  "Japan", "South Korea", "Taiwan", "Italy", "Spain", "Greece", "Morocco",
  "Portugal", "France", "Kenya", "Tanzania", "Uganda", "Rwanda", "Ethiopia",
  "Malawi", "Mozambique", "Madagascar",
];

const MAX_COUNTRIES_PER_SLOT = 2;
const MAX_CLASSIFICATIONS_PER_SLOT = 2;

interface Slot {
  countries: string[];
  classifications: string[];
}

// Tabs: the plans (Traveler, Creator, Business, monthly Travel Agent) plus the
// "priority" add-on for extra slots. Old ?plan=subscription|priority|both
// deep links keep working.
const VALID_PLANS = ["subscription", "both", "agent", "business", "priority"] as const;
type PlanTab = (typeof VALID_PLANS)[number];

const SubscriptionPage = () => {
  const { user } = useAuth();
  const { isPaid: alreadySubscribed, subscription: existingSub, loading: subLoading } = useSubscriptionStatus();
  const { currency: activeCurrency, convert, format, toZar } = useCurrency();
  // Helper: format a plan or slot price (priced in planCurrency, rand since
  // 22 Dec 2026) in the visitor's active currency. Until the real prices have
  // loaded, show a placeholder instead of the hook's starting numbers.
  const eur = (amount: number) => (packagesReady ? format(convert(amount, planCurrency)) : "…");
  const [searchParams] = useSearchParams();

  // Deep-link: ?plan=subscription|priority|both pre-selects the tab and
  // scrolls the upgrade section into view so locked-feature CTAs can route
  // members straight to the relevant package.
  const initialPlan = useMemo<PlanTab>(() => {
    const requested = searchParams.get("plan");
    return (VALID_PLANS as readonly string[]).includes(requested ?? "")
      ? (requested as PlanTab)
      : "subscription";
  }, [searchParams]);

  const [activePlan, setActivePlan] = useState<PlanTab>(initialPlan);
  const upgradeSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActivePlan(initialPlan);
  }, [initialPlan]);

  useEffect(() => {
    if (!searchParams.get("plan")) return;
    // Wait a tick so the tab content has mounted before scrolling.
    const t = window.setTimeout(() => {
      upgradeSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 150);
    return () => window.clearTimeout(t);
  }, [searchParams]);


  // Live package prices — sourced from a shared hook so the About page and
  // checkout always show identical numbers (single source of truth: the
  // `subscription_packages` table).
  const {
    premium: subscriptionCost,
    priority: costPerSlot,
    bundle: bundleCost,
    business: businessCost,
    agent: agentCost,
    agentCurrency,
    agentOnSale,
    planCurrency,
    ready: packagesReady,
  } = useSubscriptionPackages();
  // The monthly Travel Agent plan has its own currency (usually ZAR).
  const agentPrice = (amount: number) => (packagesReady ? format(convert(amount, agentCurrency)) : "…");

  // Which portal the signed-in member has: the Travel Agent plan is only for Travel Agents.
  const [myPortal, setMyPortal] = useState<string | null>(null);
  useEffect(() => {
    if (!user) return;
    supabase.from("members").select("profile_category").eq("user_id", user.id).maybeSingle()
      .then(({ data }) => setMyPortal((data as { profile_category?: string } | null)?.profile_category ?? null));
  }, [user]);
  // With no ?plan= in the address, open on the plan that fits the member's portal.
  useEffect(() => {
    if (!myPortal || searchParams.get("plan")) return;
    setActivePlan(planForPortal(myPortal).tab);
  }, [myPortal, searchParams]);

  const SUBSCRIPTION_COST = subscriptionCost;
  const COST_PER_SLOT = costPerSlot;

  // Subscription state
  const [isProcessingSubscription, setIsProcessingSubscription] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);

  // Sync from hook
  useEffect(() => {
    if (!subLoading) setIsSubscribed(alreadySubscribed);
  }, [alreadySubscribed, subLoading]);

  // Priority listing state
  const [slots, setSlots] = useState<Slot[]>([{ countries: [], classifications: [] }]);
  const [isProcessingPriority, setIsProcessingPriority] = useState(false);
  const [isPriorityActive, setIsPriorityActive] = useState(false);

  // Plans 2 and 3 (Creator, Business) include priority slots, so
  // each keeps its own slot picker. Business starts with its 3 included slots.
  const emptySlot = (): Slot => ({ countries: [], classifications: [] });
  const [isProcessingBoth, setIsProcessingBoth] = useState(false);
  const [creatorSlots, setCreatorSlots] = useState<Slot[]>([emptySlot()]);
  const [businessSlots, setBusinessSlots] = useState<Slot[]>(() =>
    Array.from({ length: getPlan("business").includedSlots }, emptySlot),
  );

  const priorityCost = slots.length * COST_PER_SLOT;

  // ── Upgrade confirmation dialog ──────────────────────────────────────
  // A single confirm gate is shown before the user is redirected to
  // PayFast. We capture the plan being purchased plus its line items so
  // the dialog can render an accurate breakdown + immediate-vs-renewal
  // explanation regardless of which tab the user came from.
  interface PendingConfirm {
    planType: "subscription" | "priority" | "bundle" | "business" | "agent";
    period?: "year" | "month";
    amountCurrency?: string;
    planName: string;
    lineItems: UpgradeLineItem[];
    total: number;
    onProceed: () => Promise<void>;
  }
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const nextBillingDate = useMemo(() => {
    const d = new Date();
    if (pendingConfirm?.period === "month") d.setDate(d.getDate() + 30);
    else d.setFullYear(d.getFullYear() + 1);
    return d;
  }, [confirmOpen, pendingConfirm?.period]);

  // EFT state
  const [eftEnabled, setEftEnabled] = useState(false);
  const [eftSettings, setEftSettings] = useState<Record<string, string>>({});
  const [eftDialogOpen, setEftDialogOpen] = useState(false);
  const [eftPaymentType, setEftPaymentType] = useState("");
  const [eftAmount, setEftAmount] = useState(0);
  const [eftAmountCurrency, setEftAmountCurrency] = useState("EUR");
  const [eftItemName, setEftItemName] = useState("");
  const [eftSlots, setEftSlots] = useState<Slot[] | null>(null);
  const [eftReference, setEftReference] = useState("");
  const [eftProofFile, setEftProofFile] = useState<File | null>(null);
  const [isSubmittingEft, setIsSubmittingEft] = useState(false);
  const [myEftPayments, setMyEftPayments] = useState<any[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const fetchEftSettings = async () => {
      const { data } = await supabase.from("payment_settings").select("setting_key, setting_value");
      if (data) {
        const map: Record<string, string> = {};
        data.forEach((row: any) => {
          if (row.setting_key.startsWith("eft_")) map[row.setting_key] = row.setting_value;
        });
        setEftSettings(map);
        setEftEnabled(map.eft_enabled === "true");
      }
    };
    fetchEftSettings();
  }, []);

  // Fetch user's EFT payments
  useEffect(() => {
    if (!user) return;
    supabase.from("eft_payments").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).then(({ data }) => {
      setMyEftPayments(data || []);
    });
  }, [user]);

  const openEftDialog = (paymentType: string, amount: number, itemName: string, paymentSlots?: Slot[], amountCurrency = planCurrency) => {
    if (!packagesReady) {
      toast({ title: "Prices are still loading", description: "Please wait a moment and try again.", variant: "destructive" });
      return;
    }
    if (!user) {
      toast({ title: "Please log in", variant: "destructive" });
      return;
    }
    setEftPaymentType(paymentType);
    setEftAmount(amount);
    setEftAmountCurrency(amountCurrency);
    setEftItemName(itemName);
    setEftSlots(paymentSlots || null);
    setEftReference("");
    setEftProofFile(null);
    setEftDialogOpen(true);
  };

  const handleSubmitEft = async () => {
    if (!user || !eftReference.trim()) {
      toast({ title: "Reference is required", variant: "destructive" });
      return;
    }
    if (!eftProofFile) {
      toast({
        title: "Proof of payment required",
        description: "Please upload a screenshot or PDF of your EFT transfer before submitting.",
        variant: "destructive",
      });
      return;
    }
    setIsSubmittingEft(true);

    const { data: memberData } = await supabase.from("members").select("id").eq("user_id", user.id).maybeSingle();
    if (!memberData) {
      toast({ title: "Profile required", description: "Please complete your member profile first.", variant: "destructive" });
      setIsSubmittingEft(false);
      return;
    }

    let proofUrl: string | null = null;
    if (eftProofFile) {
      const ext = eftProofFile.name.split(".").pop();
      const path = `${user.id}/${Date.now()}.${ext}`;
      const { error: uploadErr } = await supabase.storage.from("eft-proofs").upload(path, eftProofFile);
      if (uploadErr) {
        toast({ title: "Upload failed", description: uploadErr.message, variant: "destructive" });
        setIsSubmittingEft(false);
        return;
      }
      const { data: urlData } = supabase.storage.from("eft-proofs").getPublicUrl(path);
      proofUrl = urlData.publicUrl;
    }

    // Store EFT request in the visitor's active currency (converted from the
    // list price). Admin sees what the visitor actually transferred.
    const userCurrencyAmount = Number(convert(eftAmount, eftAmountCurrency).toFixed(2));
    const { error } = await (supabase.from("eft_payments") as any).insert({
      user_id: user.id,
      member_id: memberData.id,
      package_type: eftPaymentType,
      amount: userCurrencyAmount,
      currency: activeCurrency,
      reference: eftReference.trim(),
      proof_url: proofUrl,
      slots: eftSlots,
    });

    if (error) {
      toast({ title: "Failed to submit", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "EFT payment submitted!", description: "Your payment is pending admin approval." });
      setEftDialogOpen(false);
      // Refresh
      const { data: updated } = await supabase.from("eft_payments").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
      setMyEftPayments(updated || []);
    }
    setIsSubmittingEft(false);
  };

  const toggleCountry = (slotIndex: number, country: string) => {
    setSlots((prev) =>
      prev.map((slot, i) => {
        if (i !== slotIndex) return slot;
        const has = slot.countries.includes(country);
        if (has) return { ...slot, countries: slot.countries.filter((c) => c !== country) };
        if (slot.countries.length >= MAX_COUNTRIES_PER_SLOT) return slot;
        return { ...slot, countries: [...slot.countries, country] };
      })
    );
  };

  const toggleClassification = (slotIndex: number, value: string) => {
    setSlots((prev) =>
      prev.map((slot, i) => {
        if (i !== slotIndex) return slot;
        const has = slot.classifications.includes(value);
        if (has) return { ...slot, classifications: slot.classifications.filter((c) => c !== value) };
        if (slot.classifications.length >= MAX_CLASSIFICATIONS_PER_SLOT) return slot;
        return { ...slot, classifications: [...slot.classifications, value] };
      })
    );
  };

  const addSlot = () => {
    setSlots((prev) => [...prev, { countries: [], classifications: [] }]);
  };

  const removeSlot = (index: number) => {
    if (slots.length <= 1) return;
    setSlots((prev) => prev.filter((_, i) => i !== index));
  };

  const initiatePayFastPayment = async (
    paymentType: string,
    amount: number,
    itemName: string,
    paymentSlots?: Slot[],
    amountCurrency = planCurrency,
  ) => {
    if (!packagesReady) {
      toast({ title: "Prices are still loading", description: "Please wait a moment and try again.", variant: "destructive" });
      return;
    }
    if (!user) {
      toast({ title: "Please log in", description: "You need to be logged in to subscribe.", variant: "destructive" });
      return;
    }

    // Get member profile
    const { data: memberData } = await supabase
      .from("members")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!memberData) {
      toast({ title: "Profile required", description: "Please complete your member profile first.", variant: "destructive" });
      return;
    }

    try {
      const currentUrl = window.location.origin;
      // PayFast is a ZAR-only merchant. A list price in another currency is
      // converted to rand at live rates. For plans and priority slots this is
      // only a hint: payfast-payment prices them itself from the database.
      const zarAmount = Number(toZar(amount, amountCurrency).toFixed(2));
      const { data, error } = await supabase.functions.invoke("payfast-payment", {
        body: {
          paymentType,
          amount: zarAmount,
          itemName,
          userId: user.id,
          memberId: memberData.id,
          slots: paymentSlots || null,
          returnUrl: `${currentUrl}/subscription?payment=success&type=${paymentType}`,
          cancelUrl: `${currentUrl}/subscription?payment=cancelled`,
        },
      });

      if (error) throw error;

      // Create a hidden form and submit to PayFast
      const form = document.createElement("form");
      form.method = "POST";
      form.action = data.paymentUrl;
      form.target = "_self";

      Object.entries(data.paymentData).forEach(([key, value]) => {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = key;
        input.value = value as string;
        form.appendChild(input);
      });

      document.body.appendChild(form);
      form.submit();
    } catch (error: any) {
      console.error("Payment error:", error);
      toast({ title: "Payment error", description: error.message || "Failed to initiate payment.", variant: "destructive" });
    }
  };

  const openConfirm = (cfg: PendingConfirm) => {
    setPendingConfirm(cfg);
    setConfirmOpen(true);
  };

  const handleSubscriptionPayment = () => {
    openConfirm({
      planType: "subscription",
      period: "year",
      amountCurrency: planCurrency,
      planName: "Plan 1: Traveler",
      lineItems: [
        {
          label: "Traveler plan — 1 year",
          amount: SUBSCRIPTION_COST,
          detail: "Full access to profiles, itineraries, maps & messaging",
        },
      ],
      total: SUBSCRIPTION_COST,
      onProceed: async () => {
        setIsProcessingSubscription(true);
        await initiatePayFastPayment("subscription", SUBSCRIPTION_COST, "Traveler Plan — 1 Year");
        setIsProcessingSubscription(false);
      },
    });
  };

  const handlePriorityPayment = () => {
    const hasEmpty = slots.some((s) => s.countries.length === 0 && s.classifications.length === 0);
    if (hasEmpty) {
      toast({
        title: "Selection required",
        description: "Each slot must have at least one country or classification selected.",
        variant: "destructive",
      });
      return;
    }
    openConfirm({
      planType: "priority",
      period: SLOT_BILLING,
      amountCurrency: planCurrency,
      planName: "Priority Listing",
      lineItems: slots.map((s, i) => ({
        label: `Priority slot ${i + 1} — 1 month`,
        amount: COST_PER_SLOT,
        detail:
          [
            s.countries.length ? `${s.countries.length} country(ies)` : null,
            s.classifications.length ? `${s.classifications.length} classification(s)` : null,
          ]
            .filter(Boolean)
            .join(" · ") || "Empty slot",
      })),
      total: priorityCost,
      onProceed: async () => {
        setIsProcessingPriority(true);
        await initiatePayFastPayment("priority", priorityCost, `Priority Listing — ${slots.length} Slot(s)`, slots);
        setIsProcessingPriority(false);
      },
    });
  };

  /** Checkout for the monthly Travel Agent plan (package "agent"). */
  const handleAgentPayment = () => {
    if (!agentOnSale) return;
    openConfirm({
      planType: "agent",
      period: "month",
      amountCurrency: agentCurrency,
      planName: "Travel Agent (monthly)",
      lineItems: [
        {
          label: "Travel Agent plan — 1 month",
          amount: agentCost,
          detail: "Organised trips, enquiries, quotes and your own booking links",
        },
      ],
      total: agentCost,
      onProceed: async () => {
        setIsProcessingBoth(true);
        await initiatePayFastPayment("agent", agentCost, "Travel Agent Plan — 1 Month", undefined, agentCurrency);
        setIsProcessingBoth(false);
      },
    });
  };

  const renderAgentPlan = () => {
    const plan = getPlan("agent");
    const notAgent = !!myPortal && myPortal !== "travel_agent";
    const agentSub = existingSub?.plan === "agent" && existingSub?.expires_at ? new Date(existingSub.expires_at) : null;
    return (
      <div className="space-y-6">
        <div className="bg-card border-2 border-accent/30 rounded-lg p-6">
          <div className="flex items-center gap-2 mb-1">
            <Briefcase className="h-5 w-5 text-accent" />
            <span className="font-display text-lg font-semibold text-foreground">Plan {plan.number}: {plan.name}</span>
          </div>
          <p className="text-sm text-muted-foreground font-body mb-4">
            {plan.forWho}. {plan.summary}
          </p>

          <div className="text-center p-4 bg-secondary/50 rounded-lg mb-4">
            <p className="font-display text-3xl font-bold text-foreground">
              {agentOnSale ? agentPrice(agentCost) : packagesReady ? "Coming soon" : "…"}
            </p>
            <p className="text-xs text-muted-foreground font-body">
              {agentOnSale ? "/month · Pay month by month · No auto-renewal" : "The monthly price will be published here shortly."}
            </p>
          </div>

          <ul className="text-xs text-muted-foreground font-body space-y-1.5 mb-4">
            {plan.features.map((f) => (
              <li key={f} className="flex items-start gap-2">
                <Check className="h-3.5 w-3.5 text-accent mt-0.5 shrink-0" />
                {f}
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-muted-foreground font-body mb-4">
            TravelogueX doesn't sell flights, stays or tours and takes no deposits. Your quotes are offers between you
            and your client, who book and pay as you agree. Need a top spot in search? Add priority slots any time.
          </p>
          <p className="text-[11px] text-foreground font-body mb-4 rounded-md border border-border p-2.5">
            <span className="font-semibold">Free Starter plan:</span> every Travel Agent account keeps its profile in
            the directory, receives enquiries, and can send 3 quotes a month with up to 3 booking links, without paying.
          </p>

          {agentSub && agentSub > new Date() && (
            <p className="text-xs font-body text-foreground bg-accent/10 border border-accent/30 rounded-md p-2.5 mb-4">
              Your current month runs until {formatDay(agentSub.toISOString())}. Paying now adds the next month after that.
            </p>
          )}
          {notAgent && (
            <p className="text-xs font-body text-foreground bg-muted rounded-md p-2.5 mb-4">
              This plan is for Travel Agent accounts. Your account is a different portal, so choose the plan for your portal.
            </p>
          )}

          {eftEnabled && agentOnSale && !notAgent && (
            <p className="text-xs font-body font-semibold uppercase tracking-wider text-muted-foreground text-center mb-2">
              Choose your payment method
            </p>
          )}
          <Button
            onClick={handleAgentPayment}
            disabled={isProcessingBoth || !agentOnSale || notAgent}
            className="w-full bg-accent text-accent-foreground hover:bg-gold-dark font-body text-sm h-11"
          >
            {isProcessingBoth ? (
              "Processing payment..."
            ) : (
              <>
                <CreditCard className="h-4 w-4 mr-2" />
                {agentOnSale ? `Pay ${agentPrice(agentCost)} for one month with PayFast` : "Not on sale yet"}
              </>
            )}
          </Button>
          {eftEnabled && agentOnSale && !notAgent && (
            <>
              <Button
                variant="outline"
                onClick={() => openEftDialog("agent", agentCost, "Travel Agent Plan — 1 Month", undefined, agentCurrency)}
                className="w-full font-body text-sm h-11 mt-2 border-accent/30"
              >
                <Landmark className="h-4 w-4 mr-2" />
                Pay {agentPrice(agentCost)} via EFT
              </Button>
              <p className="text-[11px] text-accent font-body text-center mt-2">
                EFT: you'll need to upload proof of payment on the next step.
              </p>
            </>
          )}
        </div>
      </div>
    );
  };

  const planPrice = (plan: MembershipPlan) => (plan.id === "business" ? businessCost : bundleCost);
  const planSlots = (plan: MembershipPlan) => (plan.id === "business" ? businessSlots : creatorSlots);
  const setPlanSlots = (plan: MembershipPlan) => (plan.id === "business" ? setBusinessSlots : setCreatorSlots);
  const planCheckoutName = (plan: MembershipPlan, n: number) =>
    `${plan.name} Plan — 1 ${plan.billing === "month" ? "Month" : "Year"}, ${n} Priority Slot${n > 1 ? "s" : ""}`;

  const slotDetail = (s: Slot) =>
    [
      s.countries.length ? `${s.countries.length} country(ies)` : null,
      s.classifications.length ? `${s.classifications.length} classification(s)` : null,
    ]
      .filter(Boolean)
      .join(" · ") || "Empty slot";

  const checkSlotsFilled = (list: Slot[]) => {
    const hasEmpty = list.some((s) => s.countries.length === 0 && s.classifications.length === 0);
    if (hasEmpty) {
      toast({
        title: "Selection required",
        description: "Each slot must have at least one country or trip type selected.",
        variant: "destructive",
      });
    }
    return !hasEmpty;
  };

  /** Checkout for Plan 2 (package "bundle") and Plan 3 (package "business"). */
  const handlePlanPayment = (plan: MembershipPlan) => {
    const list = planSlots(plan);
    if (!checkSlotsFilled(list)) return;
    const price = planPrice(plan);
    const total = planTotal(plan, price, COST_PER_SLOT, list.length);
    const extra = list.slice(plan.includedSlots);
    openConfirm({
      planType: plan.packageType as "bundle" | "business",
      period: plan.billing,
      amountCurrency: planCurrency,
      planName: `Plan ${plan.number}: ${plan.name}`,
      lineItems: [
        {
          label: `${plan.name} plan — 1 ${plan.billing}`,
          amount: price,
          detail: `Includes ${plan.includedSlots} priority slot${plan.includedSlots > 1 ? "s" : ""}`,
        },
        ...extra.map((s, i) => ({
          label: `Extra priority slot ${plan.includedSlots + i + 1} — 1 ${SLOT_BILLING}`,
          amount: COST_PER_SLOT,
          detail: slotDetail(s),
        })),
      ],
      total,
      onProceed: async () => {
        setIsProcessingBoth(true);
        await initiatePayFastPayment(plan.packageType, total, planCheckoutName(plan, list.length), list);
        setIsProcessingBoth(false);
      },
    });
  };

  // Handle return from PayFast
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const payment = params.get("payment");
    const type = params.get("type");

    if (payment === "success") {
      toast({
        title: "Payment submitted!",
        description: "Your payment is being processed. Your subscription will be activated shortly.",
      });
      // Clean URL
      window.history.replaceState({}, "", "/subscription");
    } else if (payment === "cancelled") {
      toast({
        title: "Payment cancelled",
        description: "Your payment was cancelled. No charges were made.",
        variant: "destructive",
      });
      window.history.replaceState({}, "", "/subscription");
    }
  }, []);

  const togglePlanSlot = (
    plan: MembershipPlan,
    slotIndex: number,
    key: "countries" | "classifications",
    value: string,
  ) => {
    const max = key === "countries" ? MAX_COUNTRIES_PER_SLOT : MAX_CLASSIFICATIONS_PER_SLOT;
    setPlanSlots(plan)((prev) =>
      prev.map((slot, i) => {
        if (i !== slotIndex) return slot;
        const list = slot[key];
        if (list.includes(value)) return { ...slot, [key]: list.filter((c) => c !== value) };
        if (list.length >= max) return slot;
        return { ...slot, [key]: [...list, value] };
      }),
    );
  };

  /** Plans 2 and 3: plan summary, slot pickers and checkout. */
  const renderPlanWithSlots = (plan: MembershipPlan) => {
    const list = planSlots(plan);
    const price = planPrice(plan);
    const total = planTotal(plan, price, COST_PER_SLOT, list.length);
    const extraCount = Math.max(0, list.length - plan.includedSlots);
    const Icon = plan.icon;
    return (
      <div className="space-y-6">
        <div className="bg-card border-2 border-accent/30 rounded-lg p-6">
          <div className="flex items-center gap-2 mb-1">
            <Icon className="h-5 w-5 text-accent" />
            <span className="font-display text-lg font-semibold text-foreground">
              Plan {plan.number}: {plan.name}
            </span>
          </div>
          <p className="text-sm text-muted-foreground font-body mb-4">
            {plan.forWho}. {plan.summary}
          </p>

          <div className="text-center p-4 bg-secondary/50 rounded-lg mb-4">
            <p className="font-display text-3xl font-bold text-foreground">{eur(price)}</p>
            <p className="text-xs text-muted-foreground font-body">
              {perPeriod(plan)} · includes {plan.includedSlots} priority slot{plan.includedSlots > 1 ? "s" : ""} ·{" "}
              {plan.billing === "month" ? "Pay month by month" : "One payment a year"} · No auto-renewal
            </p>
          </div>

          <ul className="text-xs text-muted-foreground font-body space-y-1.5">
            {plan.features.map((f) => (
              <li key={f} className="flex items-start gap-2">
                <Check className="h-3.5 w-3.5 text-accent mt-0.5 shrink-0" />
                {f}
              </li>
            ))}
          </ul>
          {plan.id === "business" && (
            <p className="text-[11px] text-muted-foreground font-body mt-3">
              Add your company listings from your dashboard. Our team checks each one before it goes live, and
              contacts you after payment to plan your marketing features.
            </p>
          )}
        </div>

        <p className="text-sm font-body text-foreground">
          Choose where your trips get top placement. Each slot covers up to {MAX_COUNTRIES_PER_SLOT} countries and{" "}
          {MAX_CLASSIFICATIONS_PER_SLOT} trip types.
        </p>

        <div className="space-y-6">
          {list.map((slot, slotIndex) => {
            const included = slotIndex < plan.includedSlots;
            return (
              <div key={slotIndex} className="bg-card border border-border rounded-lg p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-base font-semibold text-foreground">
                    Slot {slotIndex + 1}
                    <span className="text-sm font-normal text-muted-foreground ml-2">
                      — {included ? "included" : `+${eur(COST_PER_SLOT)}/month`}
                    </span>
                  </h2>
                  {!included && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setPlanSlots(plan)((prev) => prev.filter((_, i) => i !== slotIndex))}
                      className="text-destructive h-7 w-7 p-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>

                <div className="mb-4">
                  <h3 className="text-xs font-semibold text-foreground mb-1">
                    Countries{" "}
                    <span className="text-muted-foreground font-normal">
                      ({slot.countries.length}/{MAX_COUNTRIES_PER_SLOT})
                    </span>
                  </h3>
                  <CountryPicker
                    selected={slot.countries}
                    onToggle={(country) => togglePlanSlot(plan, slotIndex, "countries", country)}
                    max={MAX_COUNTRIES_PER_SLOT}
                    countries={AVAILABLE_COUNTRIES.sort()}
                  />
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-foreground mb-1">
                    Trip types{" "}
                    <span className="text-muted-foreground font-normal">
                      ({slot.classifications.length}/{MAX_CLASSIFICATIONS_PER_SLOT})
                    </span>
                  </h3>
                  <ClassificationPicker
                    selected={slot.classifications}
                    onToggle={(value) => togglePlanSlot(plan, slotIndex, "classifications", value)}
                    max={MAX_CLASSIFICATIONS_PER_SLOT}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="text-center">
          <Button
            type="button"
            variant="outline"
            onClick={() => setPlanSlots(plan)((prev) => [...prev, emptySlot()])}
            className="font-body text-sm"
          >
            <Plus className="h-3.5 w-3.5 mr-1.5" />
            Add an extra slot (+{eur(COST_PER_SLOT)}/month)
          </Button>
        </div>

        <div className="border-t border-border pt-6">
          <div className="space-y-1 mb-4">
            <div className="flex items-center justify-between text-sm font-body text-muted-foreground">
              <span>
                {plan.name} plan (incl. {plan.includedSlots} slot{plan.includedSlots > 1 ? "s" : ""})
              </span>
              <span>{eur(price)}</span>
            </div>
            {extraCount > 0 && (
              <div className="flex items-center justify-between text-sm font-body text-muted-foreground">
                <span>
                  {extraCount} extra slot{extraCount > 1 ? "s" : ""} × {eur(COST_PER_SLOT)}
                </span>
                <span>{eur(extraCount * COST_PER_SLOT)}</span>
              </div>
            )}
            <Separator className="my-2" />
            <div className="flex items-center justify-between">
              <span className="text-sm font-body font-medium text-foreground">Total</span>
              <p className="font-display text-xl font-bold text-foreground">
                {eur(total)}
                <span className="text-sm font-normal text-muted-foreground">{perPeriod(plan)}</span>
              </p>
            </div>
          </div>

          {eftEnabled && (
            <p className="text-xs font-body font-semibold uppercase tracking-wider text-muted-foreground text-center mb-2">
              Choose your payment method
            </p>
          )}
          <Button
            onClick={() => handlePlanPayment(plan)}
            disabled={isProcessingBoth || !packagesReady}
            className="w-full bg-accent text-accent-foreground hover:bg-gold-dark font-body text-sm h-11"
          >
            {isProcessingBoth ? (
              "Processing payment..."
            ) : (
              <>
                <CreditCard className="h-4 w-4 mr-2" />
                Pay {eur(total)} with PayFast
              </>
            )}
          </Button>
          {eftEnabled && (
            <>
              <Button
                variant="outline"
                onClick={() => {
                  if (!checkSlotsFilled(list)) return;
                  openEftDialog(plan.packageType, total, planCheckoutName(plan, list.length), list);
                }}
                className="w-full font-body text-sm h-11 mt-2 border-accent/30"
              >
                <Landmark className="h-4 w-4 mr-2" />
                Pay {eur(total)} via EFT
              </Button>
              <p className="text-[11px] text-accent font-body text-center mt-2">
                EFT: you'll need to upload proof of payment on the next step.
              </p>
            </>
          )}
          <p className="text-[10px] text-muted-foreground font-body text-center mt-3">
            Secure payment via PayFast{eftEnabled ? " or EFT bank transfer" : ""}.
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />

      <div className="container py-8 flex-1">
        <div className="max-w-2xl mx-auto">
          <div className="text-center mb-8">
            <p className="text-xs font-body font-semibold uppercase tracking-[0.2em] text-accent mb-1">
              Membership Plans
            </p>
            <h1 className="font-display text-2xl md:text-3xl font-bold text-foreground mb-2">
              Choose the plan that fits your portal
            </h1>
            <p className="text-sm text-muted-foreground font-body max-w-md mx-auto">
              Plan 1 for travellers, Plan 2 for travel bloggers, Plan 3 for tourism companies and agencies who want our
              help with marketing, and Plan 4 for travel agents, paid monthly. New members get 7 days free. No plan
              renews by itself.
            </p>
          </div>

          <Tabs value={activePlan} onValueChange={(v) => setActivePlan(v as PlanTab)} className="w-full" >
            <div ref={upgradeSectionRef} className="scroll-mt-24" />
            {activePlan === "priority" ? (
              <button
                type="button"
                onClick={() => setActivePlan("subscription")}
                className="mb-4 inline-flex items-center gap-1.5 text-sm text-accent font-body hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to the plans
              </button>
            ) : (
              <TabsList className="grid w-full grid-cols-4 mb-2 h-auto">
                {MEMBERSHIP_PLANS.map((plan) => {
                  const Icon = plan.icon;
                  return (
                    <TabsTrigger
                      key={plan.id}
                      value={plan.tab}
                      className="font-body text-xs sm:text-sm flex-col sm:flex-row gap-0.5 py-1.5 whitespace-normal"
                    >
                      <Icon className="h-3.5 w-3.5 sm:mr-1.5" />
                      <span>
                        <span className="hidden sm:inline">{plan.number}. </span>
                        {plan.name}
                      </span>
                    </TabsTrigger>
                  );
                })}
              </TabsList>
            )}
            {activePlan !== "priority" && (
              <p className="text-center text-xs text-muted-foreground font-body mb-6">
                Already a member and need more reach?{" "}
                <button type="button" onClick={() => setActivePlan("priority")} className="text-accent hover:underline">
                  Buy extra priority slots
                </button>
              </p>
            )}

            {/* ─── SUBSCRIPTION TAB ─── */}
            <TabsContent value="subscription">
              {isSubscribed ? (
                <div className="max-w-lg mx-auto text-center py-8">
                  <div className="w-16 h-16 bg-accent/10 rounded-full flex items-center justify-center mx-auto mb-6">
                    <Check className="h-8 w-8 text-accent" />
                  </div>
                  <h2 className="font-display text-2xl font-bold text-foreground mb-3">
                    Subscription Active
                  </h2>
                  <p className="text-sm text-muted-foreground font-body mb-4">
                    Your premium membership is active. Enjoy full access to member profiles, detailed itineraries, travel maps, contact information, and private messaging.
                  </p>
                  <p className="text-sm text-muted-foreground font-body">
                    Paid: <span className="font-semibold text-foreground">{eur(SUBSCRIPTION_COST)}</span> · Valid for 1 year
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="bg-card border-2 border-accent/30 rounded-lg p-6">
                    <div className="flex items-center gap-2 mb-3">
                      <Users className="h-5 w-5 text-accent" />
                      <span className="font-display text-lg font-semibold text-foreground">Plan 1: Traveler</span>
                    </div>
                    <p className="text-sm text-muted-foreground font-body mb-4">
                      {getPlan("traveler").forWho}. {getPlan("traveler").summary}
                    </p>

                    <div className="text-center p-4 bg-secondary/50 rounded-lg mb-4">
                      <p className="font-display text-3xl font-bold text-foreground">{eur(SUBSCRIPTION_COST)}</p>
                      <p className="text-xs text-muted-foreground font-body">/year · One-time annual payment · No auto-renewal</p>
                    </div>

                    <ul className="text-xs text-muted-foreground font-body space-y-1.5 mb-6">
                      {getPlan("traveler").features.map((f) => (
                        <li key={f} className="flex items-start gap-2">
                          <Check className="h-3.5 w-3.5 text-accent mt-0.5 shrink-0" />
                          {f}
                        </li>
                      ))}
                    </ul>

                    {eftEnabled && (
                      <p className="text-xs font-body font-semibold uppercase tracking-wider text-muted-foreground text-center mb-2">
                        Choose your payment method
                      </p>
                    )}
                    <Button
                      onClick={handleSubscriptionPayment}
                      disabled={isProcessingSubscription || !packagesReady}
                      className="w-full bg-accent text-accent-foreground hover:bg-gold-dark font-body text-sm h-11"
                    >
                      {isProcessingSubscription ? (
                        "Processing payment..."
                      ) : (
                        <>
                          <CreditCard className="h-4 w-4 mr-2" />
                          Pay with PayFast — {eur(SUBSCRIPTION_COST)}/year
                        </>
                      )}
                    </Button>
                    {eftEnabled && (
                      <>
                        <Button
                          variant="outline"
                          onClick={() => openEftDialog("premium", SUBSCRIPTION_COST, "Traveler Plan — 1 Year")}
                          className="w-full font-body text-sm h-11 mt-2 border-accent/30"
                        >
                          <Landmark className="h-4 w-4 mr-2" />
                          Pay via EFT — {eur(SUBSCRIPTION_COST)}/year
                        </Button>
                        <p className="text-[11px] text-accent font-body text-center mt-2">
                          EFT: you'll need to upload proof of payment on the next step.
                        </p>
                      </>
                    )}
                    <p className="text-[10px] text-muted-foreground font-body text-center mt-3">
                      Secure payment via PayFast{eftEnabled ? " or EFT bank transfer" : ""}.
                    </p>

                  </div>
                </div>
              )}
            </TabsContent>

            {/* ─── PRIORITY LISTING TAB ─── */}
            <TabsContent value="priority">
              {isPriorityActive ? (
                <div className="max-w-lg mx-auto text-center py-8">
                  <div className="w-16 h-16 bg-accent/10 rounded-full flex items-center justify-center mx-auto mb-6">
                    <Check className="h-8 w-8 text-accent" />
                  </div>
                  <h2 className="font-display text-2xl font-bold text-foreground mb-3">
                    Priority Listing Active
                  </h2>
                  <p className="text-sm text-muted-foreground font-body mb-6">
                    Your trips are now prioritised in search results for the selected criteria. Valid for one month.
                  </p>

                  <div className="space-y-4 text-left mb-6">
                    {slots.map((slot, i) => (
                      <div key={i} className="bg-card border border-border rounded-lg p-5">
                        <h3 className="font-display text-sm font-semibold text-foreground mb-2">
                          Slot {i + 1} — {eur(COST_PER_SLOT)}/month
                        </h3>
                        {slot.countries.length > 0 && (
                          <div className="mb-2">
                            <p className="text-xs text-muted-foreground mb-1">Countries</p>
                            <div className="flex flex-wrap gap-1.5">
                              {slot.countries.map((c) => (
                                <Badge key={c} variant="secondary" className="text-[10px]">{c}</Badge>
                              ))}
                            </div>
                          </div>
                        )}
                        {slot.classifications.length > 0 && (
                          <div>
                            <p className="text-xs text-muted-foreground mb-1">Classifications</p>
                            <div className="flex flex-wrap gap-1.5">
                              {slot.classifications.map((cls) => (
                                <Badge key={cls} variant="secondary" className="text-[10px]">
                                  {TRIP_CLASSIFICATIONS.find((c) => c.value === cls)?.label ?? cls}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  <p className="text-sm text-muted-foreground font-body">
                    Total paid: <span className="font-semibold text-foreground">{eur(priorityCost)}</span> · {slots.length} slot{slots.length > 1 ? "s" : ""} × {eur(COST_PER_SLOT)} · Valid for 1 month
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Explanation */}
                  <div className="bg-card border-2 border-accent/30 rounded-lg p-6">
                    <div className="flex items-center gap-2 mb-3">
                      <Star className="h-5 w-5 text-accent" />
                      <span className="font-display text-lg font-semibold text-foreground">Priority Listing</span>
                    </div>

                    <div className="text-center p-4 bg-secondary/50 rounded-lg mb-4">
                      <p className="font-display text-3xl font-bold text-foreground">{eur(COST_PER_SLOT)}</p>
                      <p className="text-xs text-muted-foreground font-body">/slot/month · Pay month by month · No auto-renewal</p>
                    </div>

                    <ul className="text-xs text-muted-foreground font-body space-y-1.5">
                      <li className="flex items-start gap-2">
                        <Check className="h-3.5 w-3.5 text-accent mt-0.5 shrink-0" />
                        Each slot includes up to <strong className="text-foreground">2 countries</strong> and <strong className="text-foreground">2 trip classifications</strong>
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="h-3.5 w-3.5 text-accent mt-0.5 shrink-0" />
                        Your trips appear <strong className="text-foreground">at the top</strong> of relevant search results
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="h-3.5 w-3.5 text-accent mt-0.5 shrink-0" />
                        Add as many slots as you need to cover all your destinations
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="h-3.5 w-3.5 text-accent mt-0.5 shrink-0" />
                        Independent from subscription — purchase either or both
                      </li>
                    </ul>
                  </div>

                  {/* Slots */}
                  <div className="space-y-6">
                    {slots.map((slot, slotIndex) => (
                      <div key={slotIndex} className="bg-card border border-border rounded-lg p-5">
                        <div className="flex items-center justify-between mb-4">
                          <h2 className="font-display text-base font-semibold text-foreground">
                            Slot {slotIndex + 1}
                            <span className="text-sm font-normal text-muted-foreground ml-2">— {eur(COST_PER_SLOT)}/month</span>
                          </h2>
                          {slots.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => removeSlot(slotIndex)}
                              className="text-destructive h-7 w-7 p-0"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>

                        {/* Country selection */}
                        <div className="mb-4">
                          <h3 className="text-xs font-semibold text-foreground mb-1">
                            Countries <span className="text-muted-foreground font-normal">({slot.countries.length}/{MAX_COUNTRIES_PER_SLOT})</span>
                          </h3>
                          <p className="text-[10px] text-muted-foreground font-body mb-2">
                            Select up to {MAX_COUNTRIES_PER_SLOT} countries for this slot.
                          </p>
                          <CountryPicker
                            selected={slot.countries}
                            onToggle={(country) => toggleCountry(slotIndex, country)}
                            max={MAX_COUNTRIES_PER_SLOT}
                            countries={AVAILABLE_COUNTRIES.sort()}
                          />
                        </div>

                        {/* Classification selection */}
                        <div>
                          <h3 className="text-xs font-semibold text-foreground mb-1">
                            Classifications <span className="text-muted-foreground font-normal">({slot.classifications.length}/{MAX_CLASSIFICATIONS_PER_SLOT})</span>
                          </h3>
                          <p className="text-[10px] text-muted-foreground font-body mb-2">
                            Select up to {MAX_CLASSIFICATIONS_PER_SLOT} classifications for this slot.
                          </p>
                          <ClassificationPicker
                            selected={slot.classifications}
                            onToggle={(value) => toggleClassification(slotIndex, value)}
                            max={MAX_CLASSIFICATIONS_PER_SLOT}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Add slot button */}
                  <div className="text-center">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={addSlot}
                      className="font-body text-sm"
                    >
                      <Plus className="h-3.5 w-3.5 mr-1.5" />
                      Add Another Slot (+{eur(COST_PER_SLOT)}/month)
                    </Button>
                    <p className="text-[10px] text-muted-foreground font-body mt-2">
                      Each additional slot grants 2 more countries and 2 more classifications.
                    </p>
                  </div>

                  {/* Summary & payment */}
                  <div className="border-t border-border pt-6">
                    <div className="space-y-1 mb-4">
                      <div className="flex items-center justify-between text-sm font-body text-muted-foreground">
                        <span>{slots.length} priority slot{slots.length > 1 ? "s" : ""} × {eur(COST_PER_SLOT)}</span>
                        <span>{eur(priorityCost)}</span>
                      </div>
                      <Separator className="my-2" />
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-body font-medium text-foreground">Total</span>
                        <p className="font-display text-xl font-bold text-foreground">
                          {eur(priorityCost)}<span className="text-sm font-normal text-muted-foreground">/month</span>
                        </p>
                      </div>
                    </div>

                    {eftEnabled && (
                      <p className="text-xs font-body font-semibold uppercase tracking-wider text-muted-foreground text-center mb-2">
                        Choose your payment method
                      </p>
                    )}
                    <Button
                      onClick={handlePriorityPayment}
                      disabled={isProcessingPriority || !packagesReady}
                      className="w-full bg-accent text-accent-foreground hover:bg-gold-dark font-body text-sm h-11"
                    >
                      {isProcessingPriority ? "Processing payment..." : (
                        <><CreditCard className="h-4 w-4 mr-2" />Pay {eur(priorityCost)} with PayFast</>
                      )}
                    </Button>
                    {eftEnabled && (
                      <>
                        <Button variant="outline" onClick={() => {
                          const hasEmpty = slots.some((s) => s.countries.length === 0 && s.classifications.length === 0);
                          if (hasEmpty) { toast({ title: "Selection required", description: "Each slot needs at least one country or classification.", variant: "destructive" }); return; }
                          openEftDialog("priority", priorityCost, `Priority Listing — ${slots.length} Slot(s)`, slots);
                        }} className="w-full font-body text-sm h-11 mt-2 border-accent/30">
                          <Landmark className="h-4 w-4 mr-2" />Pay {eur(priorityCost)} via EFT
                        </Button>
                        <p className="text-[11px] text-accent font-body text-center mt-2">
                          EFT: you'll need to upload proof of payment on the next step.
                        </p>
                      </>
                    )}
                    <p className="text-[10px] text-muted-foreground font-body text-center mt-3">
                      Secure payment via PayFast{eftEnabled ? " or EFT bank transfer" : ""}.
                    </p>
                  </div>
                </div>
              )}
            </TabsContent>

            {/* ─── BOTH TAB ─── */}
            <TabsContent value="both">{renderPlanWithSlots(getPlan("creator"))}</TabsContent>

            <TabsContent value="agent">{renderAgentPlan()}</TabsContent>

            <TabsContent value="business">{renderPlanWithSlots(getPlan("business"))}</TabsContent>
          </Tabs>

          {/* ─── DETAILED EXPLANATIONS ─── */}
          <Separator className="my-10" />

          <div className="space-y-8">
            {/* What a plan unlocks */}
            <section className="bg-card border border-border rounded-lg p-6">
              <div className="flex items-center gap-2 mb-3">
                <Users className="h-5 w-5 text-accent" />
                <h2 className="font-display text-lg font-semibold text-foreground">What does a plan unlock?</h2>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed font-body mb-4">
                Every plan unlocks full access to TravelogueX's content and communication features. Plan 1: Traveler is paid once a year; Plans 2 to 4 (Creator, Business and Travel Agent) are paid month by month. Plan 1: Traveler is the simplest; Plans 2 and 3 add priority listing slots and tools for creators and tourism companies, and Plan 4 adds the travel agent tools.
              </p>
              <h3 className="font-body text-sm font-semibold text-foreground mb-2">What You Get</h3>
              <ul className="space-y-2 text-sm text-muted-foreground font-body mb-4">
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[6px]">•</span>
                  <span><strong className="text-foreground">Full member profiles</strong> — See members' contact details, so you can reach trip authors and advisers outside TravelogueX too.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[6px]">•</span>
                  <span><strong className="text-foreground">Detailed itineraries</strong> — Open the full day-by-day plan of every shared trip: where to stay, what to do and how to get around.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[6px]">•</span>
                  <span><strong className="text-foreground">Unlimited AI trip plans</strong> — Build as many full plans as you like with the AI Trip Builder. Without a plan you get 2.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[6px]">•</span>
                  <span><strong className="text-foreground">Travel groups</strong> — Create and post in community travel groups.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[6px]">•</span>
                  <span><strong className="text-foreground">Private messaging</strong> — Contact trip authors and other members directly through the platform's messaging system.</span>
                </li>
              </ul>
              <h3 className="font-body text-sm font-semibold text-foreground mb-2">Key Details</h3>
              <ul className="space-y-2 text-sm text-muted-foreground font-body">
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[6px]">•</span>
                  <span>Plan 1 costs <strong className="text-foreground">{eur(SUBSCRIPTION_COST)}/year</strong> — a single annual payment with <strong className="text-foreground">no auto-renewal</strong>.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[6px]">•</span>
                  <span>Plan 2: Creator costs <strong className="text-foreground">{eur(bundleCost)}/month</strong> and Plan 3: Business <strong className="text-foreground">{eur(businessCost)}/month</strong>, paid one month at a time with <strong className="text-foreground">no auto-renewal</strong>.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[6px]">•</span>
                  <span>Plan 4: Travel Agent costs <strong className="text-foreground">{agentOnSale ? `${agentPrice(agentCost)}/month` : "…"}</strong>, paid one month at a time with <strong className="text-foreground">no auto-renewal</strong>. Travel Agents who don't pay keep the free Starter plan.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[6px]">•</span>
                  <span>Plan 1 includes <strong className="text-foreground">no priority slots</strong>; Plan 2 includes 1 and Plan 3 includes 3. You can add more slots to any plan.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[6px]">•</span>
                  <span>Does not affect your trips, ratings, or search placement — it only unlocks viewing and messaging features.</span>
                </li>
              </ul>
            </section>

            {/* What is Priority Listing */}
            <section className="bg-card border border-border rounded-lg p-6">
              <div className="flex items-center gap-2 mb-3">
                <Star className="h-5 w-5 text-accent" />
                <h2 className="font-display text-lg font-semibold text-foreground">What is Priority Listing?</h2>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed font-body mb-4">
                Priority Listing is a voluntary, paid feature that boosts the visibility of your documented trips in search results. It is designed for serious travel documentarians and consultants who want their expertise to be discovered more easily.
              </p>

              <h3 className="font-body text-sm font-semibold text-foreground mb-2">How It Works</h3>
              <ol className="space-y-2 text-sm text-muted-foreground font-body mb-4 list-none">
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[24px]">1.</span>
                  <span>Purchase one or more <strong className="text-foreground">Priority Slots</strong> at <strong className="text-foreground">{eur(COST_PER_SLOT)}/month each</strong>.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[24px]">2.</span>
                  <span>Each slot lets you select up to <strong className="text-foreground">{MAX_COUNTRIES_PER_SLOT} countries</strong> and <strong className="text-foreground">{MAX_CLASSIFICATIONS_PER_SLOT} trip classifications</strong>.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[24px]">3.</span>
                  <span>All your trips matching the selected criteria appear <strong className="text-foreground">at the top of search results</strong>, marked with a subtle priority indicator.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[24px]">4.</span>
                  <span>Purchase <strong className="text-foreground">additional slots</strong> to cover more countries and classifications.</span>
                </li>
              </ol>

              <h3 className="font-body text-sm font-semibold text-foreground mb-2">Ranking Among Priority Members</h3>
              <p className="text-sm text-muted-foreground leading-relaxed font-body mb-3">
                When multiple members target the same search criteria, all their priority trips appear above standard results. The order among them is determined by:
              </p>
              <ol className="space-y-2 text-sm text-muted-foreground font-body mb-4 list-none">
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[24px]">1.</span>
                  <span><strong className="text-foreground">Shield Rating</strong> — higher shield ratings rank first.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[24px]">2.</span>
                  <span><strong className="text-foreground">Trip Count</strong> — more documented trips rank higher if shield ratings are equal.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[24px]">3.</span>
                  <span><strong className="text-foreground">Member Rating</strong> — average rating from other members as a tiebreaker.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[24px]">4.</span>
                  <span><strong className="text-foreground">Subscription Date</strong> — earlier subscribers rank first as a final tiebreaker.</span>
                </li>
              </ol>

              <h3 className="font-body text-sm font-semibold text-foreground mb-2">Key Details</h3>
              <ul className="space-y-2 text-sm text-muted-foreground font-body">
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[6px]">•</span>
                  <span><strong className="text-foreground">Flat-rate pricing</strong> — {eur(COST_PER_SLOT)}/month per slot. No auction, no pay-per-click, no variable pricing.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[6px]">•</span>
                  <span><strong className="text-foreground">No exclusivity</strong> — multiple members can hold priority for the same countries and classifications.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[6px]">•</span>
                  <span><strong className="text-foreground">Slot independence</strong> — each slot operates separately with its own matching criteria.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[6px]">•</span>
                  <span><strong className="text-foreground">No auto-renewal</strong> — each slot runs for one month. Pay again to keep it.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[6px]">•</span>
                  <span><strong className="text-foreground">With or without a plan</strong>: anyone can buy slots. Plan 2: Creator includes 1 slot and Plan 3: Business includes 3.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[6px]">•</span>
                  <span>Does not affect trip content, ratings, or shield scores — it only boosts <strong className="text-foreground">placement in search results</strong>.</span>
                </li>
              </ul>
            </section>
          </div>
        </div>
      </div>

      {/* Pending EFT Payments */}
      {myEftPayments.length > 0 && (
        <div className="container pb-8">
          <div className="max-w-2xl mx-auto">
            <h3 className="font-display text-lg font-semibold text-foreground mb-3 flex items-center gap-2">
              <Clock className="h-4 w-4 text-accent" />
              Your EFT Payment Requests
            </h3>
            <div className="space-y-2">
              {myEftPayments.map((p) => (
                <div key={p.id} className="flex items-center justify-between p-3 bg-card border border-border rounded-lg">
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {p.package_type} — {format(convert(Number(p.amount) || 0, p.currency || "EUR"))}
                      {(p.currency || "EUR").toUpperCase() !== activeCurrency && (
                        <span className="text-xs text-muted-foreground font-normal ml-1">(billed {p.currency} {p.amount})</span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">Ref: {p.reference} · {formatDay(p.created_at)}</p>
                  </div>
                  <Badge variant={p.status === "approved" ? "default" : p.status === "rejected" ? "destructive" : "secondary"} className="text-xs">
                    {p.status}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* EFT Payment Dialog */}
      <Dialog open={eftDialogOpen} onOpenChange={setEftDialogOpen}>
        <DialogContent className="max-w-md bg-card">
          <DialogHeader>
            <DialogTitle className="font-display flex items-center gap-2">
              <Landmark className="h-5 w-5 text-accent" />
              Pay via EFT Bank Transfer
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-lg border border-accent/40 bg-accent/10 p-3 flex items-start gap-2">
              <Upload className="h-4 w-4 text-accent mt-0.5 shrink-0" />
              <div className="text-xs font-body text-foreground leading-relaxed">
                <p className="font-semibold mb-0.5">Proof of payment is required</p>
                <p className="text-muted-foreground">
                  After making your EFT transfer, upload a screenshot or PDF of the
                  bank confirmation below. Your package will be activated once an
                  admin verifies the payment.
                </p>
              </div>
            </div>

            <div className="bg-secondary/50 rounded-lg p-4 space-y-2">
              <p className="text-sm font-semibold text-foreground mb-2">Bank Details</p>
              {eftSettings.eft_bank_name && <p className="text-xs text-muted-foreground"><span className="font-medium text-foreground">Bank:</span> {eftSettings.eft_bank_name}</p>}
              {eftSettings.eft_account_holder && <p className="text-xs text-muted-foreground"><span className="font-medium text-foreground">Account Holder:</span> {eftSettings.eft_account_holder}</p>}
              {eftSettings.eft_account_number && <p className="text-xs text-muted-foreground"><span className="font-medium text-foreground">Account Number:</span> <span className="font-mono">{eftSettings.eft_account_number}</span></p>}
              {eftSettings.eft_branch_code && <p className="text-xs text-muted-foreground"><span className="font-medium text-foreground">Branch Code:</span> <span className="font-mono">{eftSettings.eft_branch_code}</span></p>}
              {eftSettings.eft_swift_code && <p className="text-xs text-muted-foreground"><span className="font-medium text-foreground">SWIFT Code:</span> <span className="font-mono">{eftSettings.eft_swift_code}</span></p>}
              {eftSettings.eft_iban && <p className="text-xs text-muted-foreground"><span className="font-medium text-foreground">IBAN:</span> <span className="font-mono">{eftSettings.eft_iban}</span></p>}
              {eftSettings.eft_account_type && <p className="text-xs text-muted-foreground"><span className="font-medium text-foreground">Account Type:</span> {eftSettings.eft_account_type}</p>}
              <Separator className="my-2" />
              <p className="text-xs text-muted-foreground"><span className="font-medium text-foreground">Amount:</span> {eur(eftAmount)}</p>
              <p className="text-xs text-muted-foreground"><span className="font-medium text-foreground">For:</span> {eftItemName}</p>
            </div>

            {eftSettings.eft_reference_instructions && (
              <p className="text-xs text-accent font-medium">{eftSettings.eft_reference_instructions}</p>
            )}
            {eftSettings.eft_payment_instructions && (
              <p className="text-xs text-muted-foreground">{eftSettings.eft_payment_instructions}</p>
            )}

            <div>
              <Label className="text-xs font-medium">Payment Reference *</Label>
              <Input value={eftReference} onChange={(e) => setEftReference(e.target.value)} placeholder="Your payment reference" className="mt-1" maxLength={100} />
            </div>

            <div>
              <Label className="text-xs font-medium">Proof of Payment <span className="text-destructive">*</span></Label>
              <div className="mt-1">
                <input type="file" ref={fileInputRef} accept="image/*,.pdf" className="hidden" onChange={(e) => setEftProofFile(e.target.files?.[0] || null)} />
                <Button variant="outline" size="sm" className="text-xs gap-1.5" onClick={() => fileInputRef.current?.click()}>
                  <Upload className="h-3 w-3" />
                  {eftProofFile ? eftProofFile.name : "Upload proof of payment"}
                </Button>
              </div>
              <p className="text-[10px] text-muted-foreground mt-1">
                Required — screenshot or PDF of your bank transfer confirmation.
              </p>
            </div>

            <Button onClick={handleSubmitEft} disabled={isSubmittingEft || !eftReference.trim() || !eftProofFile} className="w-full bg-accent text-accent-foreground hover:bg-accent/80">
              {isSubmittingEft ? "Submitting..." : "Submit EFT Payment"}
            </Button>
            <p className="text-[10px] text-muted-foreground text-center">Your payment will be verified by an admin before activation.</p>
          </div>
        </DialogContent>
      </Dialog>

      {pendingConfirm && (
        <PackageUpgradeConfirmDialog
          open={confirmOpen}
          onOpenChange={(open) => {
            setConfirmOpen(open);
            if (!open) setPendingConfirm(null);
          }}
          planType={pendingConfirm.planType}
          period={pendingConfirm.period ?? "year"}
          amountCurrency={pendingConfirm.amountCurrency ?? planCurrency}
          planName={pendingConfirm.planName}
          lineItems={pendingConfirm.lineItems}
          total={pendingConfirm.total}
          nextBillingDate={nextBillingDate}
          isUpgrade={
            pendingConfirm.planType !== "priority" &&
            isSubscribed
          }
          currentExpiresAt={
            existingSub?.expires_at ? new Date(existingSub.expires_at) : undefined
          }
          isProcessing={
            isProcessingSubscription ||
            isProcessingPriority ||
            isProcessingBoth
          }
          onConfirm={async () => {
            await pendingConfirm.onProceed();
          }}
        />
      )}

      <SiteFooter />
    </div>
  );
};

export default SubscriptionPage;
