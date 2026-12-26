import { useDeferredValue, useEffect, useId, useMemo, useState } from "react";
import {
  countries,
  countryCodeForName,
  loadCities,
  searchCities,
} from "@/companion/lib/partnerships/locations";

type LocationInputsProps = {
  country: string;
  location: string;
  onCountryChange: (value: string) => void;
  onLocationChange: (value: string) => void;
  mode: "form" | "filter";
  required?: boolean;
  disabled?: boolean;
  countryLabel?: string | undefined;
  locationLabel?: string | undefined;
};

function LocationInputs({
  country,
  location,
  onCountryChange,
  onLocationChange,
  mode,
  required = false,
  disabled = false,
  countryLabel = "Country",
  locationLabel = "City, town or local area",
}: LocationInputsProps) {
  const listId = useId();
  const countryCode = countryCodeForName(country);
  const [cities, setCities] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const deferredLocation = useDeferredValue(location);

  useEffect(() => {
    let active = true;
    setCities([]);
    setLoadError("");
    if (!countryCode) {
      setLoading(false);
      return () => {
        active = false;
      };
    }
    setLoading(true);
    loadCities(countryCode)
      .then((items) => {
        if (active) setCities(items);
      })
      .catch((cause) => {
        if (active)
          setLoadError(
            cause instanceof Error ? cause.message : "The city and town list could not be loaded.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [countryCode]);

  const suggestions = useMemo(
    () => searchCities(cities, deferredLocation),
    [cities, deferredLocation],
  );
  const knownCountry = !country || Boolean(countryCode);

  const countrySelect = (
    <select
      className="field"
      name={mode === "form" ? "country" : undefined}
      aria-label={mode === "filter" ? "Filter by country" : undefined}
      required={required}
      disabled={disabled}
      autoComplete="country-name"
      value={country}
      onChange={(event) => {
        onCountryChange(event.target.value);
        onLocationChange("");
      }}
    >
      <option value="">{mode === "filter" ? "All countries" : "Select a country"}</option>
      {!knownCountry && <option value={country}>{country} (current)</option>}
      {countries.map((item) => (
        <option key={item.code} value={item.name}>
          {item.name}
        </option>
      ))}
    </select>
  );

  const cityInput = (
    <>
      <input
        className="field"
        name={mode === "form" ? "location" : undefined}
        aria-label={mode === "filter" ? "Filter by city or town" : undefined}
        required={required}
        disabled={disabled || !country}
        autoComplete="address-level2"
        maxLength={160}
        list={listId}
        value={location}
        onChange={(event) => onLocationChange(event.target.value)}
        placeholder={
          !country
            ? "Choose a country first"
            : loading
              ? "Loading places — you can still type"
              : mode === "filter"
                ? "Type a city or town"
                : "Start typing a city, town or local area"
        }
      />
      <datalist id={listId}>
        {suggestions.map((city) => (
          <option key={city} value={city} />
        ))}
      </datalist>
      {mode === "form" && country && !disabled && (
        <small className="location-help">
          {loadError ||
            (loading
              ? "Loading the full place list…"
              : "Search the full list, or enter another village, township, rural area or local community.")}
        </small>
      )}
      {mode === "filter" && loadError && (
        <small className="location-help" role="status">
          {loadError}
        </small>
      )}
    </>
  );

  if (mode === "filter") {
    return (
      <>
        <div className="location-filter-field">{countrySelect}</div>
        <div className="location-filter-field">{cityInput}</div>
      </>
    );
  }
  return (
    <>
      <label>
        {countryLabel} {required && <span aria-hidden="true">*</span>}
        {countrySelect}
      </label>
      <label>
        {locationLabel} {required && <span aria-hidden="true">*</span>}
        {cityInput}
      </label>
    </>
  );
}

export function LocationFormFields({
  defaultCountry = "",
  defaultLocation = "",
  required = true,
  disabled = false,
  countryLabel,
  locationLabel,
}: {
  defaultCountry?: string;
  defaultLocation?: string;
  required?: boolean;
  disabled?: boolean;
  countryLabel?: string;
  locationLabel?: string;
}) {
  const [country, setCountry] = useState(defaultCountry);
  const [location, setLocation] = useState(defaultLocation);
  return (
    <LocationInputs
      country={country}
      location={location}
      onCountryChange={setCountry}
      onLocationChange={setLocation}
      mode="form"
      required={required}
      disabled={disabled}
      countryLabel={countryLabel}
      locationLabel={locationLabel}
    />
  );
}

export function LocationFilterFields(
  props: Omit<LocationInputsProps, "mode" | "required" | "disabled">,
) {
  return <LocationInputs {...props} mode="filter" />;
}
