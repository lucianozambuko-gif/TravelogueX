import { useState, useRef, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Camera, ChevronDown, CreditCard, Gift, Mail, Phone } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { CATEGORY_CONSENT_TEXT, CATEGORY_CONSENT_TITLE } from "@/lib/profileCategories";
import { useToast } from "@/hooks/use-toast";
import { savePendingProfile } from "@/lib/pendingProfile";
import { supabase } from "@/integrations/supabase/client";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ClassificationPicker from "@/components/ClassificationPicker";
import CountryPicker from "@/components/CountryPicker";
import ProfileCategoryFields from "@/components/ProfileCategoryFields";
import { useCurrency } from "@/contexts/CurrencyContext";
import { PROFILE_CATEGORIES } from "@/lib/profileCategories";
import {
  COMMUNITY_PORTAL_PARAM,
  COMMUNITY_TYPE,
  companyTypeError,
  saveCompanyType,
  type CompanyTypeValue,
} from "@/lib/companyTypes";
import { SUPPORTED_CONSULTANCY_CURRENCIES, CONSULTANCY_CURRENCY_LABELS, toConsultancyCurrency } from "@/lib/consultancyPricing";

const RegisterPage = () => {
  const { currency: detectedCurrency } = useCurrency();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [description, setDescription] = useState("");
  const [selectedClassifications, setSelectedClassifications] = useState<string[]>([]);
  const [selectedCountries, setSelectedCountries] = useState<string[]>([]);
  const [searchParams] = useSearchParams();
  const portalParam = searchParams.get("portal");
  // ?portal=community_tourism opens portal 5: a tourism company account of the community-based kind.
  const [profileCategory, setProfileCategory] = useState(
    portalParam === COMMUNITY_PORTAL_PARAM
      ? "tourism_company"
      : PROFILE_CATEGORIES.some((c) => c.value === portalParam) ? (portalParam as string) : ""
  );
  const [companyType, setCompanyType] = useState<CompanyTypeValue>({
    type: portalParam === COMMUNITY_PORTAL_PARAM ? COMMUNITY_TYPE : "",
    other: "",
  });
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
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { toast } = useToast();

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

    const phoneDigits = phone.replace(/\D/g, "");
    if (!firstName.trim() || !lastName.trim() || !email || !phone.trim() || !password) {
      toast({ title: "Please fill in all required fields", variant: "destructive" });
      return;
    }
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      toast({ title: "Please enter a valid phone number", description: "Include your country code, e.g. +27 82 123 4567.", variant: "destructive" });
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
    if (password.length < 6) {
      toast({ title: "Password must be at least 6 characters", variant: "destructive" });
      return;
    }

    setLoading(true);

    // 1. Sign up
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      // The phone number is kept privately on the account (not on the public profile).
      options: { emailRedirectTo: `${window.location.origin}/login`, data: { phone: phone.trim() } },
    });

    if (authError || !authData.user) {
      setLoading(false);
      toast({ title: "Registration failed", description: authError?.message ?? "Unknown error", variant: "destructive" });
      return;
    }

    const userId = authData.user.id;
    const fullName = `${firstName.trim()} ${lastName.trim()}`;
    const profile = {
      full_name: fullName,
      description: description || null,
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
    };

    // Email confirmation is on: there is no session yet, so RLS would reject the
    // profile and the avatar upload. Keep the form and finish after the first sign-in.
    if (!authData.session) {
      savePendingProfile(userId, profile, companyType);
      setLoading(false);
      toast({
        title: "Check your email to confirm your account",
        description: `We sent a link to ${email}. After confirming, sign in and your profile is created automatically.${avatarFile ? " You can add your photo from the dashboard." : ""}`,
      });
      navigate("/login");
      return;
    }

    // 2. Upload avatar if provided
    let avatarUrl: string | null = null;
    if (avatarFile) {
      const ext = avatarFile.name.split(".").pop();
      const filePath = `${userId}/avatar.${ext}`;
      const { error: uploadError } = await supabase.storage.from("avatars").upload(filePath, avatarFile, { upsert: true });
      if (!uploadError) {
        const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(filePath);
        avatarUrl = urlData.publicUrl;
      }
    }

    // 3. Create member profile
    const { error: memberError } = await supabase.from("members").insert({
      ...profile,
      user_id: userId,
      avatar_url: avatarUrl,
    });

    if (memberError) {
      setLoading(false);
      toast({ title: "Profile creation failed", description: memberError.message, variant: "destructive" });
      return;
    }

    // Saved on its own so sign-up still works before the company type migration has run.
    const { error: typeError } = await saveCompanyType(userId, profileCategory, companyType);
    setLoading(false);
    if (typeError) {
      toast({ title: "Your kind of business wasn't saved", description: "You can add it from your dashboard under Profile Details.", variant: "destructive" });
    }

    toast({ title: "Account created!", description: "Welcome to your dashboard." });
    navigate("/dashboard");
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />

      <div className="flex-1 flex items-center justify-center py-12">
        <div className="bg-card border border-border rounded-lg p-8 w-full max-w-lg">
          <h1 className="font-display text-xl font-bold text-foreground mb-1">Start free</h1>
          <p className="text-sm text-muted-foreground font-body mb-4">
            Plus your first 2 AI trip plans are on us.
          </p>

          <div className="grid grid-cols-3 gap-2 mb-6 text-center">
            {[
              { icon: Gift, label: "7 days free" },
              { icon: Mail, label: "Email + phone" },
              { icon: CreditCard, label: "No card needed" },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="rounded-lg border border-accent/30 bg-accent/10 px-2 py-3">
                <Icon className="h-5 w-5 text-accent mx-auto mb-1" />
                <p className="text-[11px] font-semibold text-foreground font-body leading-tight">{label}</p>
              </div>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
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
              <Label htmlFor="email" className="text-xs font-medium">Email *</Label>
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="mt-1 font-body" />
            </div>

            <div>
              <Label htmlFor="phone" className="text-xs font-medium">Phone *</Label>
              <div className="relative mt-1">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input id="phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+27 82 123 4567" className="pl-9 font-body" />
              </div>
              <p className="text-[10px] text-muted-foreground mt-1">Private. Only used to keep your account safe.</p>
            </div>

            <div>
              <Label htmlFor="password" className="text-xs font-medium">Password *</Label>
              <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" autoComplete="new-password" className="mt-1 font-body" />
              <p className="text-[10px] text-muted-foreground mt-1">Minimum 6 characters</p>
            </div>

            <ProfileCategoryFields
              category={profileCategory}
              onCategoryChange={setProfileCategory}
              currentCountry={currentCountry}
              onCurrentCountryChange={setCurrentCountry}
              languages={languages}
              onLanguagesChange={setLanguages}
              consent={categoryConsent}
              onConsentChange={setCategoryConsent}
              idPrefix="register"
              showConsent={false}
              companyType={companyType}
              onCompanyTypeChange={setCompanyType}
            />

            <div className="flex items-start gap-2 rounded-md border border-border bg-muted/30 p-3">
              <Checkbox
                id="register-category-consent"
                checked={categoryConsent}
                onCheckedChange={(v) => setCategoryConsent(v === true)}
                className="mt-0.5"
              />
              <span className="text-[11px] font-body leading-snug text-foreground">
                <label htmlFor="register-category-consent" className="cursor-pointer">I accept the</label>{" "}
                <details className="inline">
                  <summary className="inline cursor-pointer text-accent underline">{CATEGORY_CONSENT_TITLE} *</summary>
                  <span className="block mt-2 text-muted-foreground">{CATEGORY_CONSENT_TEXT}</span>
                </details>
              </span>
            </div>

            <p className="text-[11px] text-muted-foreground font-body leading-snug">
              By creating an account you agree to our{" "}
              <Link to="/terms" target="_blank" rel="noopener" className="text-accent underline">Terms of Service</Link>{" "}
              and{" "}
              <Link to="/privacy" target="_blank" rel="noopener" className="text-accent underline">Privacy Policy</Link>.
            </p>

            <details className="group rounded-md border border-border">
              <summary className="flex cursor-pointer list-none items-center justify-between p-3 text-xs font-medium text-foreground">
                <span>
                  Add more about you <span className="text-muted-foreground font-normal">(optional, or later)</span>
                </span>
                <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" />
              </summary>
              <div className="space-y-5 border-t border-border p-3">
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
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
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
              <ClassificationPicker
                selected={selectedClassifications}
                onToggle={toggleClassification}
                max={10}
              />
            </div>

            <div>
              <Label className="text-xs font-medium mb-2 block">Countries Visited</Label>
              <CountryPicker
                selected={selectedCountries}
                onToggle={(c) => setSelectedCountries(prev => prev.includes(c) ? prev.filter(v => v !== c) : [...prev, c])}
              />
            </div>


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
                        <Input
                          type="number"
                          value={consultancyRate}
                          onChange={(e) => setConsultancyRate(e.target.value)}
                          placeholder="e.g. 45"
                          className="mt-1 font-body"
                        />
                      </div>
                      <div>
                        <Label className="text-xs font-medium">Currency</Label>
                        <Select value={consultancyCurrency} onValueChange={(v) => { setCurrencyTouched(true); setConsultancyCurrency(v); }}>
                          <SelectTrigger className="mt-1 font-body text-sm">
                            <SelectValue />
                          </SelectTrigger>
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
                    <Textarea
                      value={consultancyDescription}
                      onChange={(e) => setConsultancyDescription(e.target.value)}
                      placeholder="Describe what kind of consultancy or assistance you offer..."
                      className="mt-1 font-body"
                      rows={2}
                    />
                  </div>
                </div>
              )}
            </div>

              </div>
            </details>

            <Button
              type="submit"
              disabled={loading}
              className="w-full bg-accent text-accent-foreground hover:bg-gold-dark font-body"
            >
              {loading ? "Creating account…" : "Create free account"}
            </Button>
          </form>

          <p className="text-xs text-muted-foreground text-center mt-4 font-body">
            Already have an account?{" "}
            <Link to="/login" className="text-accent hover:underline">Sign In</Link>
          </p>
        </div>
      </div>

      <SiteFooter />
    </div>
  );
};

export default RegisterPage;
