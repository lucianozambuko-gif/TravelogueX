import { useState, useEffect, useRef, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { Check, Star, CreditCard, Plus, Trash2, Users, Package, Landmark, Upload, Clock } from "lucide-react";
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

const VALID_PLANS = ["subscription", "priority", "both"] as const;
type PlanTab = (typeof VALID_PLANS)[number];

const SubscriptionPage = () => {
  const { user } = useAuth();
  const { isPaid: alreadySubscribed, subscription: existingSub, loading: subLoading } = useSubscriptionStatus();
  const { currency: activeCurrency, convert, format, toZar } = useCurrency();
  // Helper: format an EUR-priced amount in the visitor's active currency.
  const eur = (amount: number) => format(convert(amount, "EUR"));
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
    loading: packagesLoading,
  } = useSubscriptionPackages();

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

  // Combined state
  const [isProcessingBoth, setIsProcessingBoth] = useState(false);
  const [isBothActive, setIsBothActive] = useState(false);
  const [bothSlots, setBothSlots] = useState<Slot[]>([{ countries: [], classifications: [] }]);

  const priorityCost = slots.length * COST_PER_SLOT;
  const bothPriorityCost = bothSlots.length * COST_PER_SLOT;
  const bothTotalCost = bundleCost + (bothSlots.length > 1 ? (bothSlots.length - 1) * COST_PER_SLOT : 0);

  // ── Upgrade confirmation dialog ──────────────────────────────────────
  // A single confirm gate is shown before the user is redirected to
  // PayFast. We capture the plan being purchased plus its line items so
  // the dialog can render an accurate breakdown + immediate-vs-renewal
  // explanation regardless of which tab the user came from.
  interface PendingConfirm {
    planType: "subscription" | "priority" | "bundle";
    planName: string;
    lineItems: UpgradeLineItem[];
    total: number;
    onProceed: () => Promise<void>;
  }
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const nextBillingDate = useMemo(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d;
  }, [confirmOpen]);

  // EFT state
  const [eftEnabled, setEftEnabled] = useState(false);
  const [eftSettings, setEftSettings] = useState<Record<string, string>>({});
  const [eftDialogOpen, setEftDialogOpen] = useState(false);
  const [eftPaymentType, setEftPaymentType] = useState("");
  const [eftAmount, setEftAmount] = useState(0);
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

  const openEftDialog = (paymentType: string, amount: number, itemName: string, paymentSlots?: Slot[]) => {
    if (!user) {
      toast({ title: "Please log in", variant: "destructive" });
      return;
    }
    setEftPaymentType(paymentType);
    setEftAmount(amount);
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
    // EUR list price). Admin sees what the visitor actually transferred.
    const userCurrencyAmount = Number(convert(eftAmount, "EUR").toFixed(2));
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

  const initiatePayFastPayment = async (paymentType: string, amount: number, itemName: string, paymentSlots?: Slot[]) => {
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
      // PayFast is a ZAR-only merchant. We convert the EUR list price to its
      // ZAR equivalent at live rates so the visitor pays exactly the amount
      // they saw in their detected currency (translated via EUR -> ZAR).
      const zarAmount = Number(toZar(amount, "EUR").toFixed(2));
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
      planName: "Premium Membership",
      lineItems: [
        {
          label: "Premium Membership — 1 year",
          amount: SUBSCRIPTION_COST,
          detail: "Full access to profiles, itineraries, maps & messaging",
        },
      ],
      total: SUBSCRIPTION_COST,
      onProceed: async () => {
        setIsProcessingSubscription(true);
        await initiatePayFastPayment("subscription", SUBSCRIPTION_COST, "Premium Membership — 1 Year");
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
      planName: "Priority Listing",
      lineItems: slots.map((s, i) => ({
        label: `Priority slot ${i + 1}`,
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

  const handleBothPayment = () => {
    const hasEmpty = bothSlots.some((s) => s.countries.length === 0 && s.classifications.length === 0);
    if (hasEmpty) {
      toast({
        title: "Selection required",
        description: "Each slot must have at least one country or classification selected.",
        variant: "destructive",
      });
      return;
    }
    const slotLines: UpgradeLineItem[] = bothSlots.map((s, i) => ({
      label: `Priority slot ${i + 1}`,
      amount: COST_PER_SLOT,
      detail:
        [
          s.countries.length ? `${s.countries.length} country(ies)` : null,
          s.classifications.length ? `${s.classifications.length} classification(s)` : null,
        ]
          .filter(Boolean)
          .join(" · ") || "Empty slot",
    }));
    // Bundle pricing: bundleCost already includes the first priority slot.
    const bundleLineAmount = bundleCost - COST_PER_SLOT;
    openConfirm({
      planType: "bundle",
      planName: "Premium + Priority Bundle",
      lineItems: [
        {
          label: "Premium Membership — 1 year",
          amount: bundleLineAmount,
          detail: "Bundled with priority listing for a discount",
        },
        ...slotLines,
      ],
      total: bothTotalCost,
      onProceed: async () => {
        setIsProcessingBoth(true);
        await initiatePayFastPayment("bundle", bothTotalCost, `Premium + Priority Bundle — ${bothSlots.length} Slot(s)`, bothSlots);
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

  const toggleBothCountry = (slotIndex: number, country: string) => {
    setBothSlots((prev) =>
      prev.map((slot, i) => {
        if (i !== slotIndex) return slot;
        const has = slot.countries.includes(country);
        if (has) return { ...slot, countries: slot.countries.filter((c) => c !== country) };
        if (slot.countries.length >= MAX_COUNTRIES_PER_SLOT) return slot;
        return { ...slot, countries: [...slot.countries, country] };
      })
    );
  };

  const toggleBothClassification = (slotIndex: number, value: string) => {
    setBothSlots((prev) =>
      prev.map((slot, i) => {
        if (i !== slotIndex) return slot;
        const has = slot.classifications.includes(value);
        if (has) return { ...slot, classifications: slot.classifications.filter((c) => c !== value) };
        if (slot.classifications.length >= MAX_CLASSIFICATIONS_PER_SLOT) return slot;
        return { ...slot, classifications: [...slot.classifications, value] };
      })
    );
  };

  const addBothSlot = () => {
    setBothSlots((prev) => [...prev, { countries: [], classifications: [] }]);
  };

  const removeBothSlot = (index: number) => {
    if (bothSlots.length <= 1) return;
    setBothSlots((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />

      <div className="container py-8 flex-1">
        <div className="max-w-2xl mx-auto">
          <div className="text-center mb-8">
            <p className="text-xs font-body font-semibold uppercase tracking-[0.2em] text-accent mb-1">
              Membership Options
            </p>
            <h1 className="font-display text-2xl md:text-3xl font-bold text-foreground mb-2">
              Subscription & Priority Listing
            </h1>
            <p className="text-sm text-muted-foreground font-body max-w-md mx-auto">
              Choose one or both — subscribe for premium access and/or purchase priority slots to boost your trips. They are fully independent.
            </p>
          </div>

          <Tabs value={activePlan} onValueChange={(v) => setActivePlan(v as PlanTab)} className="w-full" >
            <div ref={upgradeSectionRef} className="scroll-mt-24" />
            <TabsList className="grid w-full grid-cols-3 mb-6">
              <TabsTrigger value="subscription" className="font-body text-sm">
                <Users className="h-3.5 w-3.5 mr-1.5" />
                Subscription
              </TabsTrigger>
              <TabsTrigger value="priority" className="font-body text-sm">
                <Star className="h-3.5 w-3.5 mr-1.5" />
                Priority Listing
              </TabsTrigger>
              <TabsTrigger value="both" className="font-body text-sm">
                <Package className="h-3.5 w-3.5 mr-1.5" />
                Both
              </TabsTrigger>
            </TabsList>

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
                      <span className="font-display text-lg font-semibold text-foreground">Premium Membership</span>
                    </div>

                    <div className="text-center p-4 bg-secondary/50 rounded-lg mb-4">
                      <p className="font-display text-3xl font-bold text-foreground">{eur(SUBSCRIPTION_COST)}</p>
                      <p className="text-xs text-muted-foreground font-body">/year · One-time annual payment · No auto-renewal</p>
                    </div>

                    <ul className="text-xs text-muted-foreground font-body space-y-1.5 mb-6">
                      <li className="flex items-start gap-2">
                        <Check className="h-3.5 w-3.5 text-accent mt-0.5 shrink-0" />
                        Full access to <strong className="text-foreground">member profiles</strong> and <strong className="text-foreground">contact details</strong>
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="h-3.5 w-3.5 text-accent mt-0.5 shrink-0" />
                        Complete <strong className="text-foreground">itineraries</strong>, travel maps, and trip documentation
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="h-3.5 w-3.5 text-accent mt-0.5 shrink-0" />
                        <strong className="text-foreground">Private messaging</strong> with trip authors and members
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="h-3.5 w-3.5 text-accent mt-0.5 shrink-0" />
                        Independent from priority listing — purchase either or both
                      </li>
                    </ul>

                    {eftEnabled && (
                      <p className="text-xs font-body font-semibold uppercase tracking-wider text-muted-foreground text-center mb-2">
                        Choose your payment method
                      </p>
                    )}
                    <Button
                      onClick={handleSubscriptionPayment}
                      disabled={isProcessingSubscription}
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
                          onClick={() => openEftDialog("premium", SUBSCRIPTION_COST, "Premium Membership — 1 Year")}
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
                    Your trips are now prioritised in search results for the selected criteria. Valid for one year.
                  </p>

                  <div className="space-y-4 text-left mb-6">
                    {slots.map((slot, i) => (
                      <div key={i} className="bg-card border border-border rounded-lg p-5">
                        <h3 className="font-display text-sm font-semibold text-foreground mb-2">
                          Slot {i + 1} — {eur(COST_PER_SLOT)}/year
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
                    Total paid: <span className="font-semibold text-foreground">{eur(priorityCost)}</span> · {slots.length} slot{slots.length > 1 ? "s" : ""} × {eur(COST_PER_SLOT)} · Valid for 1 year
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
                      <p className="text-xs text-muted-foreground font-body">/slot/year · One-time annual payment · No auto-renewal</p>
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
                            <span className="text-sm font-normal text-muted-foreground ml-2">— {eur(COST_PER_SLOT)}/year</span>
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
                      Add Another Slot (+{eur(COST_PER_SLOT)}/year)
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
                          {eur(priorityCost)}<span className="text-sm font-normal text-muted-foreground">/year</span>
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
                      disabled={isProcessingPriority}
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
            <TabsContent value="both">
              {isBothActive ? (
                <div className="max-w-lg mx-auto text-center py-8">
                  <div className="w-16 h-16 bg-accent/10 rounded-full flex items-center justify-center mx-auto mb-6">
                    <Check className="h-8 w-8 text-accent" />
                  </div>
                  <h2 className="font-display text-2xl font-bold text-foreground mb-3">
                    Subscription & Priority Listing Active
                  </h2>
                  <p className="text-sm text-muted-foreground font-body mb-6">
                    Your premium membership and priority listing are both active. Valid for one year.
                  </p>

                  <div className="space-y-4 text-left mb-6">
                    {bothSlots.map((slot, i) => (
                      <div key={i} className="bg-card border border-border rounded-lg p-5">
                        <h3 className="font-display text-sm font-semibold text-foreground mb-2">
                          Slot {i + 1} — {eur(COST_PER_SLOT)}/year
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
                    Total paid: <span className="font-semibold text-foreground">{eur(SUBSCRIPTION_COST + bothSlots.length * COST_PER_SLOT)}</span> · Subscription {eur(SUBSCRIPTION_COST)} + {bothSlots.length} slot{bothSlots.length > 1 ? "s" : ""} × {eur(COST_PER_SLOT)} · Valid for 1 year
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Explanation */}
                  <div className="bg-card border-2 border-accent/30 rounded-lg p-6">
                    <div className="flex items-center gap-2 mb-3">
                      <Package className="h-5 w-5 text-accent" />
                      <span className="font-display text-lg font-semibold text-foreground">Subscription + Priority Listing</span>
                    </div>
                    <p className="text-sm text-muted-foreground font-body leading-relaxed mb-4">
                      Get the best of both — premium membership <strong className="text-foreground">and</strong> priority listing in a single checkout.
                    </p>

                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div className="text-center p-3 bg-secondary/50 rounded-lg">
                        <p className="font-display text-2xl font-bold text-foreground">{eur(SUBSCRIPTION_COST)}</p>
                        <p className="text-xs text-muted-foreground font-body">/year — Subscription</p>
                      </div>
                      <div className="text-center p-3 bg-secondary/50 rounded-lg">
                        <p className="font-display text-2xl font-bold text-foreground">{eur(COST_PER_SLOT)}</p>
                        <p className="text-xs text-muted-foreground font-body">/slot/year — Priority</p>
                      </div>
                    </div>

                    <ul className="text-xs text-muted-foreground font-body space-y-1.5">
                      <li className="flex items-start gap-2">
                        <Check className="h-3.5 w-3.5 text-accent mt-0.5 shrink-0" />
                        Full access to profiles, itineraries, maps, contact info, and private messaging
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="h-3.5 w-3.5 text-accent mt-0.5 shrink-0" />
                        Your trips appear <strong className="text-foreground">at the top</strong> of relevant search results
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="h-3.5 w-3.5 text-accent mt-0.5 shrink-0" />
                        One checkout, one payment — everything activated at once
                      </li>
                    </ul>
                  </div>

                  {/* Slots */}
                  <div className="space-y-6">
                    {bothSlots.map((slot, slotIndex) => (
                      <div key={slotIndex} className="bg-card border border-border rounded-lg p-5">
                        <div className="flex items-center justify-between mb-4">
                          <h2 className="font-display text-base font-semibold text-foreground">
                            Slot {slotIndex + 1}
                            <span className="text-sm font-normal text-muted-foreground ml-2">— {eur(COST_PER_SLOT)}/year</span>
                          </h2>
                          {bothSlots.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => removeBothSlot(slotIndex)}
                              className="text-destructive h-7 w-7 p-0"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>

                        <div className="mb-4">
                          <h3 className="text-xs font-semibold text-foreground mb-1">
                            Countries <span className="text-muted-foreground font-normal">({slot.countries.length}/{MAX_COUNTRIES_PER_SLOT})</span>
                          </h3>
                          <p className="text-[10px] text-muted-foreground font-body mb-2">
                            Select up to {MAX_COUNTRIES_PER_SLOT} countries for this slot.
                          </p>
                          <CountryPicker
                            selected={slot.countries}
                            onToggle={(country) => toggleBothCountry(slotIndex, country)}
                            max={MAX_COUNTRIES_PER_SLOT}
                            countries={AVAILABLE_COUNTRIES.sort()}
                          />
                        </div>

                        <div>
                          <h3 className="text-xs font-semibold text-foreground mb-1">
                            Classifications <span className="text-muted-foreground font-normal">({slot.classifications.length}/{MAX_CLASSIFICATIONS_PER_SLOT})</span>
                          </h3>
                          <p className="text-[10px] text-muted-foreground font-body mb-2">
                            Select up to {MAX_CLASSIFICATIONS_PER_SLOT} classifications for this slot.
                          </p>
                          <ClassificationPicker
                            selected={slot.classifications}
                            onToggle={(value) => toggleBothClassification(slotIndex, value)}
                            max={MAX_CLASSIFICATIONS_PER_SLOT}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Add slot */}
                  <div className="text-center">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={addBothSlot}
                      className="font-body text-sm"
                    >
                      <Plus className="h-3.5 w-3.5 mr-1.5" />
                      Add Another Slot (+{eur(COST_PER_SLOT)}/year)
                    </Button>
                  </div>

                  {/* Summary & payment */}
                  <div className="border-t border-border pt-6">
                    <div className="space-y-1 mb-4">
                      <div className="flex items-center justify-between text-sm font-body text-muted-foreground">
                        <span>Premium subscription</span>
                        <span>{eur(SUBSCRIPTION_COST)}</span>
                      </div>
                      <div className="flex items-center justify-between text-sm font-body text-muted-foreground">
                        <span>{bothSlots.length} priority slot{bothSlots.length > 1 ? "s" : ""} × {eur(COST_PER_SLOT)}</span>
                        <span>{eur(bothPriorityCost)}</span>
                      </div>
                      <Separator className="my-2" />
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-body font-medium text-foreground">Total</span>
                        <p className="font-display text-xl font-bold text-foreground">
                          {eur(bothTotalCost)}<span className="text-sm font-normal text-muted-foreground">/year</span>
                        </p>
                      </div>
                    </div>

                    {eftEnabled && (
                      <p className="text-xs font-body font-semibold uppercase tracking-wider text-muted-foreground text-center mb-2">
                        Choose your payment method
                      </p>
                    )}
                    <Button
                      onClick={handleBothPayment}
                      disabled={isProcessingBoth}
                      className="w-full bg-accent text-accent-foreground hover:bg-gold-dark font-body text-sm h-11"
                    >
                      {isProcessingBoth ? "Processing payment..." : (
                        <><CreditCard className="h-4 w-4 mr-2" />Pay {eur(bothTotalCost)} with PayFast</>
                      )}
                    </Button>
                    {eftEnabled && (
                      <>
                        <Button variant="outline" onClick={() => {
                          const hasEmpty = bothSlots.some((s) => s.countries.length === 0 && s.classifications.length === 0);
                          if (hasEmpty) { toast({ title: "Selection required", description: "Each slot needs at least one country or classification.", variant: "destructive" }); return; }
                          openEftDialog("bundle", bothTotalCost, `Premium + Priority Bundle — ${bothSlots.length} Slot(s)`, bothSlots);
                        }} className="w-full font-body text-sm h-11 mt-2 border-accent/30">
                          <Landmark className="h-4 w-4 mr-2" />Pay {eur(bothTotalCost)} via EFT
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
          </Tabs>

          {/* ─── DETAILED EXPLANATIONS ─── */}
          <Separator className="my-10" />

          <div className="space-y-8">
            {/* What is Premium Subscription */}
            <section className="bg-card border border-border rounded-lg p-6">
              <div className="flex items-center gap-2 mb-3">
                <Users className="h-5 w-5 text-accent" />
                <h2 className="font-display text-lg font-semibold text-foreground">What is Premium Subscription?</h2>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed font-body mb-4">
                The Premium Subscription is an annual membership that unlocks full access to TravelogueX's content and communication features. It is designed for travelers who want to explore detailed trip documentation created by experienced members.
              </p>
              <h3 className="font-body text-sm font-semibold text-foreground mb-2">What You Get</h3>
              <ul className="space-y-2 text-sm text-muted-foreground font-body mb-4">
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[6px]">•</span>
                  <span><strong className="text-foreground">Full member profiles</strong> — Access complete profiles including contact details, travel history, and consultancy information.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[6px]">•</span>
                  <span><strong className="text-foreground">Detailed itineraries</strong> — View complete day-by-day breakdowns, accommodations, costs, and logistics for every documented trip.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[6px]">•</span>
                  <span><strong className="text-foreground">Travel maps</strong> — Explore interactive maps showing routes and destinations for each trip.</span>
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
                  <span>Costs <strong className="text-foreground">{eur(SUBSCRIPTION_COST)}/year</strong> — a single annual payment with <strong className="text-foreground">no auto-renewal</strong>.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[6px]">•</span>
                  <span>Completely <strong className="text-foreground">independent</strong> from Priority Listing — you can subscribe without purchasing any priority slots.</span>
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
                  <span>Purchase one or more <strong className="text-foreground">Priority Slots</strong> at <strong className="text-foreground">{eur(COST_PER_SLOT)}/year each</strong>.</span>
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
                  <span><strong className="text-foreground">Flat-rate pricing</strong> — {eur(COST_PER_SLOT)}/year per slot. No auction, no pay-per-click, no variable pricing.</span>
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
                  <span><strong className="text-foreground">No auto-renewal</strong> — slots expire after 12 months. You'll be notified before expiration.</span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground min-w-[6px]">•</span>
                  <span>Completely <strong className="text-foreground">independent</strong> from subscription — you can boost your trips without being a subscriber.</span>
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
                    <p className="text-xs text-muted-foreground">Ref: {p.reference} · {new Date(p.created_at).toLocaleDateString()}</p>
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
          planName={pendingConfirm.planName}
          lineItems={pendingConfirm.lineItems}
          total={pendingConfirm.total}
          nextBillingDate={nextBillingDate}
          isUpgrade={
            (pendingConfirm.planType === "subscription" ||
              pendingConfirm.planType === "bundle") &&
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
