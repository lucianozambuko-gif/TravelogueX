import {
  cbtCategories,
  cbtServiceOptions,
  companyCategories,
  companyServiceOptions,
  companySizes,
  interestOptions,
  languageOptions,
  marketOptions,
  travelStyleGroups,
  maxOtherChoices,
  otherChoice,
  splitChoice,
  type MembershipType,
  type RegistrationDetails,
} from "@/companion/lib/partnerships/platform";
import { ownershipTypes } from "@/companion/lib/partnerships/gcbtas";
import { LocationFormFields } from "@/companion/components/partnerships/location-fields";
import { useState } from "react";
import { Button } from "@/components/ui/button";

type Values = Partial<Record<string, string | number | string[] | boolean | null | undefined>>;
type Props = { type: MembershipType; values?: Partial<RegistrationDetails> | Values };

function text(values: Values, key: string) {
  return typeof values[key] === "string" ? (values[key] as string) : "";
}
function list(values: Values, key: string) {
  return Array.isArray(values[key]) ? (values[key] as string[]) : [];
}
function checked(values: Values, key: string) {
  return values[key] === true;
}
function numberText(values: Values, key: string) {
  return typeof values[key] === "number" ? String(values[key]) : text(values, key);
}

type Option = { value: string; label?: string };
type OptionGroup = { group: string; options: readonly Option[] };

/** Up to 10 free-text entries submitted as `${name}_other`. */
function OtherEntries({
  name,
  label,
  initial,
}: {
  name: string;
  label: string;
  initial: string[];
}) {
  const [others, setOthers] = useState<string[]>(
    initial.length ? initial.slice(0, maxOtherChoices) : [""],
  );
  return (
    <div className="form-stack other-entries">
      <p className="privacy-note">
        Add up to {maxOtherChoices} {label} of your own.
      </p>
      {others.map((value, index) => (
        <div className="flex gap-2" key={index}>
          <input
            className="field min-w-0 flex-1"
            name={`${name}_other`}
            aria-label={`Other ${label} ${index + 1}`}
            maxLength={60}
            value={value}
            placeholder="Type your own"
            onChange={(event) =>
              setOthers(others.map((item, i) => (i === index ? event.target.value : item)))
            }
          />
          {others.length > 1 && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOthers(others.filter((_, i) => i !== index))}
            >
              Remove
            </Button>
          )}
        </div>
      ))}
      {others.length < maxOtherChoices && (
        <Button
          type="button"
          variant="outline"
          className="self-start"
          onClick={() => setOthers([...others, ""])}
        >
          Add another
        </Button>
      )}
    </div>
  );
}

/** Tick-box list with a built-in "Other" choice for up to 10 of the member's own entries. */
function ChoiceGrid({
  name,
  label,
  options,
  selected,
}: {
  name: string;
  label: string;
  options: readonly string[];
  selected: string[];
}) {
  const listed = new Set<string>(options);
  const initialOthers = selected.filter((value) => !listed.has(value) && value !== otherChoice);
  const [showOther, setShowOther] = useState(initialOthers.length > 0);
  const [count, setCount] = useState(selected.filter((value) => listed.has(value)).length);
  const grid = (
    <div
      className="choice-grid"
      onChange={(event) => {
        const box = event.target as HTMLInputElement;
        if (box.name === name) setCount((value) => value + (box.checked ? 1 : -1));
      }}
    >
      {options.map((option) => (
        <label key={option} className="choice-option">
          <input
            type="checkbox"
            name={name}
            value={option}
            defaultChecked={selected.includes(option)}
          />
          <span>{option}</span>
        </label>
      ))}
      <label className="choice-option">
        <input
          type="checkbox"
          checked={showOther}
          onChange={(event) => setShowOther(event.target.checked)}
        />
        <span>Other</span>
      </label>
    </div>
  );
  return (
    <fieldset className="choice-fieldset">
      <legend>
        {label} <span aria-hidden="true">*</span>
      </legend>
      {options.length > 12 ? (
        <details className="mechanism-fold">
          <summary>
            <strong>{options.length} choices</strong> — tap to choose
            {count ? ` · ${count} selected` : ""}
          </summary>
          {grid}
        </details>
      ) : (
        grid
      )}
      {showOther && (
        <OtherEntries name={name} label={label.toLowerCase()} initial={initialOthers} />
      )}
    </fieldset>
  );
}

/** Single-answer list with "Other" revealing up to 10 of the member's own entries. */
function SingleChoice({
  name,
  label,
  placeholder,
  current,
  options = [],
  groups,
}: {
  name: string;
  label: string;
  placeholder: string;
  current: string;
  options?: readonly Option[];
  groups?: readonly OptionGroup[];
}) {
  const all = [...options, ...(groups ?? []).flatMap((group) => group.options)].map(
    (option) => option.value,
  );
  const listedCurrent = all.includes(current);
  const [value, setValue] = useState(current && !listedCurrent ? otherChoice : current);
  const render = (option: Option) => (
    <option key={option.value} value={option.value}>
      {option.label ?? option.value}
    </option>
  );
  return (
    <>
      <label>
        {label} <span aria-hidden="true">*</span>
        <select
          className="field"
          name={name}
          required
          value={value}
          onChange={(event) => setValue(event.target.value)}
        >
          <option value="">{placeholder}</option>
          {options.map(render)}
          {groups?.map((group) => (
            <optgroup key={group.group} label={group.group}>
              {group.options.map(render)}
            </optgroup>
          ))}
          <option value={otherChoice}>Other — add your own</option>
        </select>
      </label>
      {value === otherChoice && (
        <div className="form-grid-span">
          <OtherEntries
            name={name}
            label={label.toLowerCase()}
            initial={listedCurrent ? [] : splitChoice(current)}
          />
        </div>
      )}
    </>
  );
}

const asOptions = (values: readonly string[]) => values.map((value) => ({ value }));

export function RegistrationFields({ type, values = {} }: Props) {
  const current = values as Values;
  if (type === "individual") {
    return (
      <>
        <fieldset className="registration-section">
          <legend>About you</legend>
          <div className="form-grid">
            <label>
              Display name <span aria-hidden="true">*</span>
              <input
                className="field"
                name="display_name"
                required
                maxLength={120}
                defaultValue={text(current, "display_name")}
                autoComplete="name"
              />
            </label>
            <LocationFormFields
              defaultCountry={text(current, "country")}
              defaultLocation={text(current, "location")}
              locationLabel="City, town or local area"
            />
            <SingleChoice
              name="travel_style"
              label="Travel or participation style"
              placeholder="Select one"
              current={text(current, "travel_style")}
              groups={travelStyleGroups.map((item) => ({
                group: item.group,
                options: asOptions(item.styles),
              }))}
            />
          </div>
          <label>
            About you and what you hope to discover or contribute <span aria-hidden="true">*</span>
            <textarea
              className="field"
              name="bio"
              required
              rows={4}
              maxLength={1200}
              defaultValue={text(current, "bio")}
            />
          </label>
        </fieldset>
        <fieldset className="registration-section">
          <legend>Your interests</legend>
          <ChoiceGrid
            name="interests"
            label="Interests"
            options={interestOptions}
            selected={list(current, "interests")}
          />
          <ChoiceGrid
            name="languages"
            label="Languages"
            options={languageOptions}
            selected={list(current, "languages")}
          />
          <label>
            Personal or professional website <span className="optional">Optional</span>
            <input
              className="field"
              name="website"
              type="url"
              placeholder="https://"
              maxLength={500}
              defaultValue={text(current, "website")}
            />
          </label>
          <label className="consent-row">
            <input
              type="checkbox"
              name="directory_published"
              defaultChecked={checked(current, "directory_published")}
            />
            <span>
              Include my profile in the public individual directory. Only the details above are
              shown; my account email and password are never listed.
            </span>
          </label>
        </fieldset>
      </>
    );
  }

  const cbt = type === "cbt";
  return (
    <>
      <fieldset className="registration-section">
        <legend>{cbt ? "Community enterprise identity" : "Company identity"}</legend>
        <div className="form-grid">
          <label>
            {cbt ? "Enterprise or project name" : "Trading name"} <span aria-hidden="true">*</span>
            <input
              className="field"
              name="name"
              required
              maxLength={160}
              defaultValue={text(current, "name")}
            />
          </label>
          <label>
            Legal or registered name <span aria-hidden="true">*</span>
            <input
              className="field"
              name="legal_name"
              required
              maxLength={180}
              defaultValue={text(current, "legal_name")}
            />
          </label>
          <label>
            {cbt ? "Registration or community ID" : "Company registration number"}{" "}
            <span aria-hidden="true">*</span>
            <input
              className="field"
              name="registration_number"
              required
              maxLength={120}
              defaultValue={text(current, "registration_number")}
            />
          </label>
          <label>
            Year established <span aria-hidden="true">*</span>
            <input
              className="field"
              name="founded_year"
              required
              inputMode="numeric"
              pattern="(18|19|20)[0-9]{2}"
              placeholder="2020"
              defaultValue={text(current, "founded_year")}
            />
          </label>
          <LocationFormFields
            defaultCountry={text(current, "country")}
            defaultLocation={text(current, "location")}
          />
        </div>
        <div className="form-grid">
          <SingleChoice
            name="category"
            label="Primary category"
            placeholder="Select a category"
            current={text(current, "category")}
            options={asOptions(cbt ? cbtCategories : companyCategories)}
          />
        </div>
        <label>
          {cbt
            ? "Enterprise, community and visitor experience description"
            : "Company and service description"}{" "}
          <span aria-hidden="true">*</span>
          <textarea
            className="field"
            name="description"
            required
            rows={5}
            maxLength={1600}
            defaultValue={text(current, "description")}
          />
        </label>
      </fieldset>

      <fieldset className="registration-section">
        <legend>{cbt ? "Community ownership and operation" : "Operations and markets"}</legend>
        {cbt ? (
          <>
            <div className="form-grid">
              <label>
                Community or group name <span aria-hidden="true">*</span>
                <input
                  className="field"
                  name="community_name"
                  required
                  maxLength={180}
                  defaultValue={text(current, "community_name")}
                />
              </label>
              <label>
                Visitor capacity or operating scale <span aria-hidden="true">*</span>
                <input
                  className="field"
                  name="capacity"
                  required
                  placeholder="e.g. 24 guests or 8 departures monthly"
                  maxLength={160}
                  defaultValue={text(current, "capacity")}
                />
              </label>
            </div>
            <label>
              Community ownership and governance <span aria-hidden="true">*</span>
              <textarea
                className="field"
                name="ownership"
                required
                rows={3}
                maxLength={1000}
                defaultValue={text(current, "ownership")}
                placeholder="Explain who owns the enterprise and how community members participate in decisions."
              />
            </label>
            <div className="form-grid">
              <SingleChoice
                name="ownership_model"
                label="GCBTAS ownership model"
                placeholder="Select the actual legal/ownership form"
                current={text(current, "ownership_model")}
                options={ownershipTypes.map((item) => ({ value: item.type }))}
              />
              <label>
                Self-declared GCBTAS tier <span aria-hidden="true">*</span>
                <select
                  className="field"
                  name="gcbtas_tier"
                  required
                  defaultValue={text(current, "gcbtas_tier")}
                >
                  <option value="">Select under the current framework</option>
                  <option value="A">Tier A</option>
                  <option value="B">Tier B (CBT-P) — community-majority partnership</option>
                  <option value="C">Tier C</option>
                  <option value="D">Tier D</option>
                  <option value="E">Tier E</option>
                </select>
              </label>
              <label>
                Community ownership (%) <span aria-hidden="true">*</span>
                <input
                  className="field"
                  name="community_ownership_percent"
                  type="number"
                  required
                  min="0"
                  max="100"
                  step="1"
                  defaultValue={numberText(current, "community_ownership_percent")}
                />
              </label>
            </div>
            <p className="privacy-note">
              Tier selection is self-declared, not certification. Tier B (CBT-P) requires at least
              51% community ownership. The final tier and score require evidence-based assessment.
            </p>
            <label>
              Community decision-making authority <span aria-hidden="true">*</span>
              <textarea
                className="field"
                name="decision_authority"
                required
                rows={3}
                maxLength={1600}
                defaultValue={text(current, "decision_authority")}
                placeholder="Explain who can initiate, approve, revise and veto tourism decisions; consultation alone is not final authority."
              />
            </label>
            <label>
              Community participation and benefits <span aria-hidden="true">*</span>
              <textarea
                className="field"
                name="community_benefit"
                required
                rows={3}
                maxLength={1200}
                defaultValue={text(current, "community_benefit")}
                placeholder="Describe current arrangements without making unverified impact claims."
              />
            </label>
          </>
        ) : (
          <div className="form-grid">
            <SingleChoice
              name="company_size"
              label="Company size"
              placeholder="Select employees"
              current={text(current, "company_size")}
              options={companySizes.map((size) => ({ value: size, label: `${size} employees` }))}
            />
            <div className="form-grid-span">
              <ChoiceGrid
                name="markets"
                label="Markets served"
                options={marketOptions}
                selected={list(current, "markets")}
              />
            </div>
          </div>
        )}
        {!cbt && (
          <>
            <label>
              Commitment to equitable CBT partnerships <span aria-hidden="true">*</span>
              <textarea
                className="field"
                name="partner_commitment"
                required
                rows={3}
                maxLength={1600}
                defaultValue={text(current, "partner_commitment")}
                placeholder="Explain how community autonomy, nonexclusivity and shared value are protected."
              />
            </label>
            <label>
              Local procurement and community employment <span aria-hidden="true">*</span>
              <textarea
                className="field"
                name="local_procurement"
                required
                rows={3}
                maxLength={1600}
                defaultValue={text(current, "local_procurement")}
              />
            </label>
            <label>
              Fair employment, training and advancement <span aria-hidden="true">*</span>
              <textarea
                className="field"
                name="fair_employment"
                required
                rows={3}
                maxLength={1600}
                defaultValue={text(current, "fair_employment")}
              />
            </label>
          </>
        )}
        <ChoiceGrid
          name="services"
          label={cbt ? "Experiences and services" : "Services offered"}
          options={cbt ? cbtServiceOptions : companyServiceOptions}
          selected={list(current, "services")}
        />
        <ChoiceGrid
          name="languages"
          label="Working languages"
          options={languageOptions}
          selected={list(current, "languages")}
        />
      </fieldset>

      <fieldset className="registration-section">
        <legend>GCBTAS alignment and evidence</legend>
        <p className="form-intro">
          These declarations support assessment; they are not independently verified until the
          certification review is complete.
        </p>
        <label>
          How financial benefits are shared and retained locally <span aria-hidden="true">*</span>
          <textarea
            className="field"
            name="benefit_sharing"
            required
            rows={3}
            maxLength={1600}
            defaultValue={text(current, "benefit_sharing")}
            placeholder="Describe benefit distribution, local revenue retention and leakage reduction."
          />
        </label>
        <label>
          Free, prior and informed community consent <span aria-hidden="true">*</span>
          <textarea
            className="field"
            name="consent_process"
            required
            rows={3}
            maxLength={1600}
            defaultValue={text(current, "consent_process")}
            placeholder="Explain who consents, how agreement is documented and how consent can be revisited."
          />
        </label>
        <label>
          Cultural authority and safeguards <span aria-hidden="true">*</span>
          <textarea
            className="field"
            name="cultural_safeguards"
            required
            rows={3}
            maxLength={1600}
            defaultValue={text(current, "cultural_safeguards")}
            placeholder="Explain community control of representation and protection of sacred or sensitive culture."
          />
        </label>
        <label>
          Environmental stewardship and long-term safeguards <span aria-hidden="true">*</span>
          <textarea
            className="field"
            name="environmental_practices"
            required
            rows={3}
            maxLength={1600}
            defaultValue={text(current, "environmental_practices")}
          />
        </label>
        <label>
          Evidence or public document links, one per line <span aria-hidden="true">*</span>
          <textarea
            className="field"
            name="evidence_links"
            required
            rows={3}
            defaultValue={list(current, "evidence_links").join("\n")}
            placeholder="https://example.org/governance&#10;https://example.org/benefit-sharing"
          />
        </label>
        <p className="privacy-note">
          Evidence links remain private to the owner and reviewers. Do not upload identity documents
          or personal information without permission.
        </p>
      </fieldset>

      <fieldset className="registration-section">
        <legend>Contact and partnerships</legend>
        <div className="form-grid">
          <label>
            Contact person <span aria-hidden="true">*</span>
            <input
              className="field"
              name="contact_name"
              required
              maxLength={140}
              defaultValue={text(current, "contact_name")}
              autoComplete="name"
            />
          </label>
          <label>
            Contact email <span aria-hidden="true">*</span>
            <input
              className="field"
              name="contact_email"
              type="email"
              required
              maxLength={255}
              defaultValue={text(current, "contact_email")}
              autoComplete="email"
            />
          </label>
          <label>
            Telephone <span aria-hidden="true">*</span>
            <input
              className="field"
              name="phone"
              type="tel"
              required
              maxLength={60}
              defaultValue={text(current, "phone")}
              autoComplete="tel"
            />
          </label>
          <label>
            Website <span className="optional">Optional</span>
            <input
              className="field"
              name="website"
              type="url"
              placeholder="https://"
              maxLength={500}
              defaultValue={text(current, "website")}
              autoComplete="url"
            />
          </label>
        </div>
        <label>
          Partnership goals, offers or needs <span aria-hidden="true">*</span>
          <textarea
            className="field"
            name="partnership_goals"
            required
            rows={4}
            maxLength={1200}
            defaultValue={text(current, "partnership_goals")}
          />
        </label>
        <label>
          Certifications, memberships or awards <span className="optional">Optional</span>
          <textarea
            className="field"
            name="certifications"
            rows={2}
            maxLength={800}
            defaultValue={text(current, "certifications")}
          />
        </label>
        <p className="privacy-note">
          Contact details are used for member administration and are not displayed in the public
          directory.
        </p>
        <label className="consent-row">
          <input type="checkbox" name="published" defaultChecked={checked(current, "published")} />
          <span>
            Publish this organisation in the relevant directory. Registration does not imply
            independent verification.
          </span>
        </label>
      </fieldset>
    </>
  );
}
