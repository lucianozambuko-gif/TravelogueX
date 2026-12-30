import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import CountryPicker from "@/components/CountryPicker";
import { TouchSelect } from "@/components/TouchPicker";
import { COUNTRIES_LIST } from "@/lib/countries";
import {
  CATEGORY_CONSENT_TEXT,
  CATEGORY_CONSENT_TITLE,
  LANGUAGES_LIST,
  PROFILE_CATEGORIES,
} from "@/lib/profileCategories";
import {
  COMMUNITY_PORTAL_PARAM,
  COMMUNITY_TYPE,
  COMPANY_TYPES,
  COMPANY_TYPES_FOR_COMPANIES,
  MAX_COMPANY_TYPE_OTHER,
  type CompanyType,
  type CompanyTypeValue,
} from "@/lib/companyTypes";

interface ProfileCategoryFieldsProps {
  category: string;
  onCategoryChange: (value: string) => void;
  currentCountry: string;
  onCurrentCountryChange: (value: string) => void;
  languages: string[];
  onLanguagesChange: (value: string[]) => void;
  consent: boolean;
  onConsentChange: (value: boolean) => void;
  /** Hide the consent block (e.g. when it was already accepted and unchanged). */
  showConsent?: boolean;
  idPrefix?: string;
  /** The account type is chosen once at sign-up; afterwards it is shown read-only. */
  locked?: boolean;
  /** Tourism companies say what kind of business they run (portals 4 and 5). */
  companyType?: CompanyTypeValue;
  onCompanyTypeChange?: (value: CompanyTypeValue) => void;
}

/**
 * Shared profile fields: current country, spoken languages, account type
 * (the five portals), the kind of tourism business for companies, and the
 * mandatory category declaration + third-party disclaimer consent.
 *
 * Portal 5 (community-based tourism) is a tourism company account whose
 * company type is "community_based", so it shows as its own choice here.
 */
const ProfileCategoryFields = ({
  category,
  onCategoryChange,
  currentCountry,
  onCurrentCountryChange,
  languages,
  onLanguagesChange,
  consent,
  onConsentChange,
  showConsent = true,
  idPrefix = "profile",
  locked = false,
  companyType,
  onCompanyTypeChange,
}: ProfileCategoryFieldsProps) => {
  const isCommunity = category === "tourism_company" && companyType?.type === COMMUNITY_TYPE;
  const pickerValue = isCommunity ? COMMUNITY_PORTAL_PARAM : category;
  const choosePortal = (value: string) => {
    if (value === COMMUNITY_PORTAL_PARAM) {
      onCategoryChange("tourism_company");
      onCompanyTypeChange?.({ type: COMMUNITY_TYPE, other: "" });
      return;
    }
    onCategoryChange(value);
    if (value === "tourism_company" && isCommunity) onCompanyTypeChange?.({ type: "", other: "" });
  };
  const lockedLabel = isCommunity
    ? "Community-Based Tourism"
    : PROFILE_CATEGORIES.find((c) => c.value === category)?.label ?? "Traveler";
  // Before sign-up portal 5 is its own choice above; afterwards a company can correct its type here.
  const typeOptions = locked ? COMPANY_TYPES : COMPANY_TYPES_FOR_COMPANIES;
  const showCompanyType = category === "tourism_company" && !!onCompanyTypeChange && (locked || !isCommunity);
  const toggleLanguage = (lang: string) =>
    onLanguagesChange(
      languages.includes(lang) ? languages.filter((l) => l !== lang) : [...languages, lang]
    );

  return (
    <div className="space-y-4">
      <div>
        <Label className="text-xs font-medium mb-1 block">{locked ? "Account type" : "Account type *"}</Label>
        {locked ? (
          <div>
            <p className="text-sm font-body font-medium text-foreground">
              {lockedLabel}
            </p>
            <p className="text-[11px] text-muted-foreground font-body">
              Your account type is fixed once you sign up. Contact support if it needs changing.
            </p>
          </div>
        ) : (
        <>
        <p className="text-[11px] text-muted-foreground font-body mb-1">
          Choose carefully: you can't change it after you sign up.
        </p>
        <Select value={pickerValue} onValueChange={choosePortal}>
          <SelectTrigger className="font-body text-sm" aria-label="Profile category">
            <SelectValue placeholder="Select your profile type" />
          </SelectTrigger>
          <SelectContent className="bg-popover z-50">
            {PROFILE_CATEGORIES.map((c) => (
              <SelectItem key={c.value} value={c.value}>
                {c.label} — {c.hint}
              </SelectItem>
            ))}
            <SelectItem value={COMMUNITY_PORTAL_PARAM}>
              Community-Based Tourism — A tourism project, business or enterprise run by a local community
            </SelectItem>
          </SelectContent>
        </Select>
        </>
        )}
      </div>

      {showCompanyType && companyType && onCompanyTypeChange && (
        <div className="space-y-2">
          <Label className="text-xs font-medium mb-1 block">Kind of tourism business *</Label>
          <Select
            value={companyType.type || undefined}
            onValueChange={(v) => onCompanyTypeChange({ type: v as CompanyType, other: v === "other" ? companyType.other : "" })}
          >
            <SelectTrigger className="font-body text-sm" aria-label="Kind of tourism business">
              <SelectValue placeholder="Select what you run" />
            </SelectTrigger>
            <SelectContent className="bg-popover z-50 max-h-80">
              {typeOptions.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {companyType.type && (
            <p className="text-[11px] text-muted-foreground font-body">
              {COMPANY_TYPES.find((t) => t.id === companyType.type)?.hint}
            </p>
          )}
          {companyType.type === "other" && (
            <Input
              value={companyType.other}
              maxLength={MAX_COMPANY_TYPE_OTHER}
              onChange={(e) => onCompanyTypeChange({ type: "other", other: e.target.value })}
              placeholder="What kind of business? e.g. Travel insurance"
              aria-label="Specify your kind of tourism business"
              className="font-body text-sm"
            />
          )}
        </div>
      )}

      <div>
        <Label className="text-xs font-medium mb-1 block">Country You Are Currently In</Label>
        <TouchSelect
          options={COUNTRIES_LIST.map((c) => ({ value: c, label: c }))}
          value={currentCountry}
          onChange={onCurrentCountryChange}
          title="Where are you now?"
          placeholder="Select your current country..."
          searchPlaceholder="Search countries…"
        />
      </div>

      <div>
        <Label className="text-xs font-medium mb-1 block">Languages You Speak</Label>
        <CountryPicker
          selected={languages}
          onToggle={toggleLanguage}
          onChange={onLanguagesChange}
          countries={LANGUAGES_LIST}
          title="Languages you speak"
          searchPlaceholder="Search languages…"
          placeholder="Select languages..."
        />
      </div>

      {showConsent && (
        <div className="border border-border rounded-md p-3 bg-muted/30">
          <p className="text-xs font-semibold text-foreground mb-1.5">{CATEGORY_CONSENT_TITLE}</p>
          <p className="text-[11px] text-muted-foreground leading-relaxed mb-3 font-body">
            {CATEGORY_CONSENT_TEXT}
          </p>
          <div className="flex items-start gap-2">
            <Checkbox
              id={`${idPrefix}-category-consent`}
              checked={consent}
              onCheckedChange={(v) => onConsentChange(v === true)}
            />
            <Label
              htmlFor={`${idPrefix}-category-consent`}
              className="text-[11px] font-body leading-snug cursor-pointer"
            >
              I have read and accept the Category Declaration & Third-Party Disclaimer. *
            </Label>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfileCategoryFields;
