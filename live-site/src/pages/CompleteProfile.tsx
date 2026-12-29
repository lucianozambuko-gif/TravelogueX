import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Camera } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ClassificationPicker from "@/components/ClassificationPicker";
import CountryPicker from "@/components/CountryPicker";
import ProfileCategoryFields from "@/components/ProfileCategoryFields";
import { useCurrency } from "@/contexts/CurrencyContext";
import { readPendingProfile, readPendingCompanyType, clearPendingProfile } from "@/lib/pendingProfile";
import { companyTypeError, saveCompanyType, type CompanyTypeValue } from "@/lib/companyTypes";
import { SUPPORTED_CONSULTANCY_CURRENCIES, CONSULTANCY_CURRENCY_LABELS, toConsultancyCurrency } from "@/lib/consultancyPricing";


const CompleteProfile = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { currency: detectedCurrency } = useCurrency();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedClassifications, setSelectedClassifications] = useState<string[]>([]);
  const [selectedCountries, setSelectedCountries] = useState<string[]>([]);
  const [profileCategory, setProfileCategory] = useState("");
  const [companyType, setCompanyType] = useState<CompanyTypeValue>({ type: "", other: "" });
  const [currentCountry, setCurrentCountry] = useState("");
  const [languages, setLanguages] = useState<string[]>([]);
  const [categoryConsent, setCategoryConsent] = useState(false);
  const [consultancyAvailable, setConsultancyAvailable] = useState(false);

  const [consultancyType, setConsultancyType] = useState("paid");
  const [consultancyRate, setConsultancyRate] = useState("");
  const [consultancyCurrency, setConsultancyCurrency] = useState<string>(toConsultancyCurrency(detectedCurrency));
  const [currencyTouched, setCurrencyTouched] = useState(false);
  useEffect(() => {
    if (!currencyTouched && detectedCurrency) setConsultancyCurrency(toConsultancyCurrency(detectedCurrency));
  }, [detectedCurrency, currencyTouched]);
  const [consultancyDescription, setConsultancyDescription] = useState("");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  // A member who already has a profile has nothing to complete: send them to the dashboard.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    supabase
      .from("members")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled && data) {
          clearPendingProfile();
          navigate("/dashboard", { replace: true });
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Prefill from the registration form saved before email confirmation.
  useEffect(() => {
    if (!user) return;
    const p = readPendingProfile(user.id);
    if (!p) return;
    const [first, ...rest] = (p.full_name || "").split(" ");
    setFirstName(first || "");
    setLastName(rest.join(" "));
    setDescription(p.description || "");
    setSelectedClassifications(p.classifications || []);
    setSelectedCountries(p.countries_visited || []);
    if (p.profile_category) setProfileCategory(p.profile_category);
    setCurrentCountry(p.current_country || "");
    setLanguages(p.languages || []);
    setCategoryConsent(!!p.category_consent);
    const company = readPendingCompanyType(user.id);
    if (company) setCompanyType(company);
  }, [user]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast({ title: "Maximum file size is 2 MB.", variant: "destructive" });
      return;
    }
    if (!file.type.startsWith("image/")) {
      toast({ title: "Please upload an image file.", variant: "destructive" });
      return;
    }
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const toggleClassification = (value: string) => {
    setSelectedClassifications((prev) => {
      if (prev.includes(value)) return prev.filter((v) => v !== value);
      if (prev.length >= 10) return prev;
      return [...prev, value];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (!firstName.trim() || !lastName.trim()) {
      toast({ title: "Please fill in your name", variant: "destructive" });
      return;
    }
    if (!profileCategory) {
      toast({
        title: "Choose your account type",
        description: "Pick Traveler, Travel Blogger, Travel Agent, Tourism Company or Community-Based Tourism. It can't be changed later.",
        variant: "destructive",
      });
      return;
    }
    const typeProblem = companyTypeError(profileCategory, companyType);
    if (typeProblem) {
      toast({ title: "Kind of tourism business", description: typeProblem, variant: "destructive" });
      return;
    }
    if (!categoryConsent) {
      toast({
        title: "Category declaration required",
        description: "Please accept the Category Declaration & Third-Party Disclaimer.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    let avatarUrl: string | null = null;
    if (avatarFile) {
      const ext = avatarFile.name.split(".").pop();
      const filePath = `${user.id}/avatar.${ext}`;
      const { error: uploadError } = await supabase.storage.from("avatars").upload(filePath, avatarFile, { upsert: true });
      if (!uploadError) {
        const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(filePath);
        avatarUrl = urlData.publicUrl;
      }
    }

    const fullName = `${firstName.trim()} ${lastName.trim()}`;
    const { error: memberError } = await supabase.from("members").insert({
      user_id: user.id,
      full_name: fullName,
      description: description || null,
      avatar_url: avatarUrl,
      classifications: selectedClassifications,
      countries_visited: selectedCountries,
      profile_category: profileCategory,
      current_country: currentCountry || null,
      languages,
      category_consent: categoryConsent,
      category_consent_at: new Date().toISOString(),
      consultancy_available: consultancyAvailable,
      consultancy_type: consultancyType,
      consultancy_rate: consultancyRate ? parseFloat(consultancyRate) : null,
      consultancy_currency: consultancyCurrency,
      consultancy_description: consultancyDescription || null,
    });

    // Saved on its own so the profile still saves before the company type migration has run.
    if (!memberError) await saveCompanyType(user.id, profileCategory, companyType);

    setLoading(false);

    // 23505 = unique violation: this account already has a profile (e.g. created on first sign-in).
    if (memberError?.code === "23505") {
      clearPendingProfile();
      toast({ title: "You already have a profile", description: "Taking you to your dashboard." });
      navigate("/dashboard");
      return;
    }

    if (memberError) {
      toast({ title: "Profile creation failed", description: memberError.message, variant: "destructive" });
      return;
    }

    clearPendingProfile();
    toast({ title: "Profile completed!", description: "Welcome to your dashboard." });
    navigate("/dashboard");
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />

      <div className="flex-1 flex items-center justify-center py-12">
        <div className="bg-card border border-border rounded-lg p-8 w-full max-w-lg">
          <h1 className="font-display text-xl font-bold text-foreground mb-1">Complete Your Profile</h1>
          <p className="text-sm text-muted-foreground font-body mb-6">
            Please fill in your member profile to continue.
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Profile Picture */}
            <div>
              <Label className="text-xs font-medium mb-2 block">Profile Picture</Label>
              <div className="flex items-center gap-4">
                <div
                  className="relative group w-16 h-16 rounded-lg overflow-hidden cursor-pointer border border-border"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {avatarPreview ? (
                    <img src={avatarPreview} alt="Avatar preview" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-primary text-primary-foreground flex items-center justify-center">
                      <Camera className="h-5 w-5" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <Camera className="h-4 w-4 text-white" />
                  </div>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground font-body">Click to upload a photo</p>
                  <p className="text-[10px] text-muted-foreground">Max 2 MB · JPG, PNG, or WebP</p>
                </div>
                <input ref={fileInputRef} type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="firstName" className="text-xs font-medium">First Name *</Label>
                <Input id="firstName" value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Helena" className="mt-1 font-body" />
              </div>
              <div>
                <Label htmlFor="lastName" className="text-xs font-medium">Last Name *</Label>
                <Input id="lastName" value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Vasquez" className="mt-1 font-body" />
              </div>
            </div>

            <div>
              <Label htmlFor="description" className="text-xs font-medium">Profile Description</Label>
              <Textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe your travel experience and expertise..." className="mt-1 font-body" rows={3} />
            </div>

            <div>
              <Label className="text-xs font-medium mb-2 block">
                Trip Classifications <span className="text-muted-foreground">(select up to 10)</span>
              </Label>
              <ClassificationPicker selected={selectedClassifications} onToggle={toggleClassification} max={10} />
            </div>

            <div>
              <Label className="text-xs font-medium mb-2 block">Countries Visited</Label>
              <CountryPicker
                selected={selectedCountries}
                onToggle={(c) => setSelectedCountries(prev => prev.includes(c) ? prev.filter(v => v !== c) : [...prev, c])}
              />
            </div>

            <ProfileCategoryFields
              category={profileCategory}
              companyType={companyType}
              onCompanyTypeChange={setCompanyType}
              onCategoryChange={setProfileCategory}
              currentCountry={currentCountry}
              onCurrentCountryChange={setCurrentCountry}
              languages={languages}
              onLanguagesChange={setLanguages}
              consent={categoryConsent}
              onConsentChange={setCategoryConsent}
              idPrefix="complete"
            />

            {/* Consultancy Section */}

            <div className="border border-border rounded-md p-4 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-xs font-medium">Available for Consultancy & Assistance</Label>
                  <p className="text-[10px] text-muted-foreground">Offer guidance to users interested in your documented trips</p>
                </div>
                <Switch checked={consultancyAvailable} onCheckedChange={setConsultancyAvailable} />
              </div>

              {consultancyAvailable && (
                <div className="space-y-3 pt-2 border-t border-border">
                  <p className="text-[10px] text-muted-foreground">Members who ask you for advice pay you directly. Set your rate below.</p>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label className="text-xs font-medium">Rate per Session</Label>
                        <Input type="number" value={consultancyRate} onChange={(e) => setConsultancyRate(e.target.value)} placeholder="e.g. 45" className="mt-1 font-body" />
                      </div>
                      <div>
                        <Label className="text-xs font-medium">Currency</Label>
                        <Select value={consultancyCurrency} onValueChange={(v) => { setCurrencyTouched(true); setConsultancyCurrency(v); }}>
                          <SelectTrigger className="mt-1 font-body text-sm"><SelectValue /></SelectTrigger>
                          <SelectContent className="bg-popover z-50">
                            {SUPPORTED_CONSULTANCY_CURRENCIES.map((c) => (
                              <SelectItem key={c} value={c}>{CONSULTANCY_CURRENCY_LABELS[c]}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                  <div>
                    <Label className="text-xs font-medium">Consultancy Description</Label>
                    <Textarea value={consultancyDescription} onChange={(e) => setConsultancyDescription(e.target.value)} placeholder="Describe what kind of consultancy or assistance you offer..." className="mt-1 font-body" rows={2} />
                  </div>
                </div>
              )}
            </div>

            <Button type="submit" disabled={loading} className="w-full bg-accent text-accent-foreground hover:bg-gold-dark font-body">
              {loading ? "Saving profile…" : "Complete Profile"}
            </Button>
          </form>
        </div>
      </div>

      <SiteFooter />
    </div>
  );
};

export default CompleteProfile;
