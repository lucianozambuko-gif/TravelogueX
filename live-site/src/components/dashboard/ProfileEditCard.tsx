import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, Pencil, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import ClassificationPicker from "@/components/ClassificationPicker";
import CountryPicker from "@/components/CountryPicker";
import ProfileCategoryFields from "@/components/ProfileCategoryFields";
import { getProfileCategoryLabel } from "@/lib/profileCategories";
import {
  companyTypeError,
  companyTypeLabel,
  isCompanyType,
  portalLabelFor,
  saveCompanyType,
  type CompanyTypeValue,
} from "@/lib/companyTypes";
import { getCitiesForCountry } from "@/lib/cities";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";


interface ProfileEditCardProps {
  member: any;
  onUpdated: (updated: any) => void;
  /** Open straight in edit mode (the "Edit my profile" button). */
  startEditing?: boolean;
}

const ProfileEditCard = ({ member, onUpdated, startEditing = false }: ProfileEditCardProps) => {
  const [editing, setEditing] = useState(startEditing);
  useEffect(() => {
    if (startEditing) setEditing(true);
  }, [startEditing]);
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState(member.full_name || "");
  const [description, setDescription] = useState(member.description || "");
  const [countries, setCountries] = useState<string[]>(member.countries_visited || []);
  const [citiesVisited, setCitiesVisited] = useState<string[]>(member.cities_visited || []);
  const [classifications, setClassifications] = useState<string[]>(member.classifications || []);
  const [contactEmail, setContactEmail] = useState(member.contact_email || "");
  const [contactPhone, setContactPhone] = useState(member.contact_phone || "");
  const [website, setWebsite] = useState(member.website || "");
  const [profileCategory, setProfileCategory] = useState(member.profile_category || "traveler");
  const [currentCountry, setCurrentCountry] = useState(member.current_country || "");
  const [languages, setLanguages] = useState<string[]>(member.languages || []);
  const [categoryConsent, setCategoryConsent] = useState(!!member.category_consent);
  const memberCompanyType = (): CompanyTypeValue => ({
    type: isCompanyType(member.company_type) ? member.company_type : "",
    other: member.company_type_other || "",
  });
  const [companyType, setCompanyType] = useState<CompanyTypeValue>(memberCompanyType);

  const resetForm = () => {
    setFullName(member.full_name || "");
    setDescription(member.description || "");
    setCountries(member.countries_visited || []);
    setCitiesVisited(member.cities_visited || []);
    setClassifications(member.classifications || []);
    setContactEmail(member.contact_email || "");
    setContactPhone(member.contact_phone || "");
    setWebsite(member.website || "");
    setProfileCategory(member.profile_category || "traveler");
    setCurrentCountry(member.current_country || "");
    setLanguages(member.languages || []);
    setCategoryConsent(!!member.category_consent);
    setCompanyType(memberCompanyType());
    setEditing(false);
  };

  const handleSave = async () => {
    if (!fullName.trim()) {
      toast({ title: "Name is required", variant: "destructive" });
      return;
    }
    if (fullName.trim().length > 100) {
      toast({ title: "Name must be under 100 characters", variant: "destructive" });
      return;
    }
    if (description.length > 2000) {
      toast({ title: "Bio must be under 2000 characters", variant: "destructive" });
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

    const typeProblem = companyTypeError(member.profile_category, companyType);
    if (typeProblem) {
      toast({ title: "Kind of tourism business", description: typeProblem, variant: "destructive" });
      return;
    }

    setSaving(true);
    const updates = {
      full_name: fullName.trim(),
      description: description.trim(),
      countries_visited: countries,
      cities_visited: citiesVisited,
      classifications,
      contact_email: contactEmail.trim() || null,
      contact_phone: contactPhone.trim() || null,
      website: website.trim() || null,
      current_country: currentCountry || null,
      languages,
      category_consent: categoryConsent,
      category_consent_at: categoryConsent
        ? (member.category_consent_at ?? new Date().toISOString())
        : null,
    };


    const { error } = await supabase
      .from("members")
      .update(updates)
      .eq("id", member.id);

    // The kind of business is saved on its own, so the rest saves before its migration has run.
    const typeSave = error ? { error: null } : await saveCompanyType(member.user_id, member.profile_category, companyType);
    setSaving(false);

    if (error || typeSave.error) {
      toast({ title: "Update failed", description: error?.message ?? typeSave.error ?? "", variant: "destructive" });
      return;
    }

    const companyUpdates = member.profile_category === "tourism_company"
      ? { company_type: companyType.type || null, company_type_other: companyType.type === "other" ? companyType.other.trim() || null : null }
      : {};
    onUpdated({ ...member, ...updates, ...companyUpdates });
    setEditing(false);
    toast({ title: "Profile updated", description: "Your changes have been saved." });
  };

  if (!editing) {
    return (
      <div className="bg-card border border-border rounded-lg p-5 mb-8">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-base font-semibold text-foreground">Profile Details</h2>
          <div className="flex items-center gap-1">
            <Button asChild variant="ghost" size="sm" className="text-xs font-body gap-1">
              <Link to={`/member/${member.id}`}><ExternalLink className="h-3 w-3" /> See public profile</Link>
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setEditing(true)} className="text-xs font-body gap-1">
              <Pencil className="h-3 w-3" /> Edit
            </Button>
          </div>
        </div>

        <div className="space-y-3">
          {member.description && (
            <p className="text-xs text-muted-foreground font-body leading-relaxed">{member.description}</p>
          )}

          {member.countries_visited?.length > 0 && (
            <div>
              <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1">Countries Visited</p>
              <div className="flex flex-wrap gap-1">
                {member.countries_visited.map((c: string) => (
                  <Badge key={c} variant="secondary" className="text-[10px]">{c}</Badge>
                ))}
              </div>
            </div>
          )}

          {member.cities_visited?.length > 0 && (
            <div>
              <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1">Cities Visited</p>
              <div className="flex flex-wrap gap-1">
                {member.cities_visited.map((c: string) => (
                  <Badge key={c} variant="secondary" className="text-[10px]">{c}</Badge>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <div>
              <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1">Category</p>
              <Badge className="text-[10px] bg-accent/10 text-accent border-accent/20">
                {portalLabelFor(member.profile_category, member.company_type) ?? getProfileCategoryLabel(member.profile_category)}
              </Badge>
            </div>
            {companyTypeLabel(member.company_type, member.company_type_other) && (
              <div>
                <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1">Kind of business</p>
                <Badge variant="secondary" className="text-[10px]">{companyTypeLabel(member.company_type, member.company_type_other)}</Badge>
              </div>
            )}
            {member.current_country && (
              <div>
                <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1">Currently In</p>
                <Badge variant="secondary" className="text-[10px]">{member.current_country}</Badge>
              </div>
            )}
          </div>

          {member.languages?.length > 0 && (
            <div>
              <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1">Languages Spoken</p>
              <div className="flex flex-wrap gap-1">
                {member.languages.map((l: string) => (
                  <Badge key={l} variant="secondary" className="text-[10px]">{l}</Badge>
                ))}
              </div>
            </div>
          )}


          {member.classifications?.length > 0 && (
            <div>
              <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1">Classifications</p>
              <div className="flex flex-wrap gap-1">
                {member.classifications.map((c: string) => (
                  <Badge key={c} variant="outline" className="text-[10px]">{c}</Badge>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-1">
            {member.contact_email && (
              <p className="text-xs text-muted-foreground font-body">📧 {member.contact_email}</p>
            )}
            {member.contact_phone && (
              <p className="text-xs text-muted-foreground font-body">📞 {member.contact_phone}</p>
            )}
            {member.website && (
              <p className="text-xs text-muted-foreground font-body">🌐 {member.website}</p>
            )}
          </div>

          {!member.description && !member.countries_visited?.length && !member.classifications?.length && (
            <p className="text-xs text-muted-foreground font-body italic">No profile details yet. Click Edit to add your bio, countries, and classifications.</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card border border-border rounded-lg p-5 mb-8">
      <h2 className="font-display text-base font-semibold text-foreground mb-4">Edit Profile</h2>
      <div className="space-y-4">
        <div>
          <Label className="text-xs font-medium">Full Name *</Label>
          <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your full name" className="mt-1 font-body" maxLength={100} />
        </div>

        <div>
          <Label className="text-xs font-medium">Bio / Description</Label>
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Tell other travellers about yourself…" className="mt-1 font-body" rows={3} maxLength={2000} />
          <p className="text-[10px] text-muted-foreground mt-1">{description.length}/2000</p>
        </div>

        <div>
          <Label className="text-xs font-medium">Countries Visited</Label>
          <div className="mt-1">
            <CountryPicker selected={countries} onToggle={(c) => setCountries(prev => prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c])} />
          </div>
        </div>

        <div>
          <Label className="text-xs font-medium">Cities Visited</Label>
          <p className="text-[10px] text-muted-foreground mb-1">Select countries above first, then add cities you've visited.</p>
          <div className="mt-1">
            <CountryPicker
              selected={citiesVisited}
              onToggle={(c) => setCitiesVisited(prev => prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c])}
              countries={countries.flatMap(country => getCitiesForCountry(country))}
              placeholder="Select cities..."
            />
          </div>
        </div>

        <div>
          <Label className="text-xs font-medium">Classifications (max 10)</Label>
          <div className="mt-1">
            <ClassificationPicker selected={classifications} onToggle={(c) => setClassifications(prev => prev.includes(c) ? prev.filter(x => x !== c) : prev.length < 10 ? [...prev, c] : prev)} max={10} />
          </div>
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
          idPrefix="dashboard"
          locked
          companyType={companyType}
          onCompanyTypeChange={setCompanyType}
        />


        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <Label className="text-xs font-medium">Contact Email</Label>
            <Input value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="you@example.com" className="mt-1 font-body" type="email" maxLength={255} />
          </div>
          <div>
            <Label className="text-xs font-medium">Phone</Label>
            <Input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder="+44 7700 900000" className="mt-1 font-body" maxLength={30} />
          </div>
          <div>
            <Label className="text-xs font-medium">Website</Label>
            <Input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://yoursite.com" className="mt-1 font-body" maxLength={255} />
          </div>
        </div>

        <div className="flex gap-2 pt-1">
          <Button onClick={handleSave} disabled={saving} className="bg-accent text-accent-foreground hover:bg-gold-dark font-body text-xs gap-1.5">
            <Save className="h-3 w-3" /> {saving ? "Saving…" : "Save Changes"}
          </Button>
          <Button variant="outline" onClick={resetForm} className="font-body text-xs gap-1.5">
            <X className="h-3 w-3" /> Cancel
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ProfileEditCard;
