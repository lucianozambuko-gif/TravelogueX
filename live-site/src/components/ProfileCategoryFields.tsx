import { Label } from "@/components/ui/label";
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
}

/**
 * Shared profile fields: current country, spoken languages, profile category
 * (Traveler / Travel Agent / Travel Blogger) and the mandatory category
 * declaration + third-party disclaimer consent.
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
}: ProfileCategoryFieldsProps) => {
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
              {PROFILE_CATEGORIES.find((c) => c.value === category)?.label ?? "Traveler"}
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
        <Select value={category} onValueChange={onCategoryChange}>
          <SelectTrigger className="font-body text-sm" aria-label="Profile category">
            <SelectValue placeholder="Select your profile type" />
          </SelectTrigger>
          <SelectContent className="bg-popover z-50">
            {PROFILE_CATEGORIES.map((c) => (
              <SelectItem key={c.value} value={c.value}>
                {c.label} — {c.hint}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        </>
        )}
      </div>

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
