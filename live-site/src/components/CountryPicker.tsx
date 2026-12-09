import { COUNTRIES_LIST } from "@/lib/countries";
import { TouchMultiPicker } from "@/components/TouchPicker";

interface CountryPickerProps {
  selected: string[];
  onToggle: (value: string) => void;
  /** Optional: receive the full new list at once (needed when onToggle reads stale state). */
  onChange?: (next: string[]) => void;
  max?: number;
  placeholder?: string;
  countries?: string[];
  title?: string;
  searchPlaceholder?: string;
}

const CountryPicker = ({ selected, onToggle, onChange, max, placeholder, countries, title, searchPlaceholder }: CountryPickerProps) => (
  <TouchMultiPicker
    options={(countries ?? COUNTRIES_LIST).map((c) => ({ value: c, label: c }))}
    selected={selected}
    onAdd={onToggle}
    onRemove={onToggle}
    onChange={onChange}
    max={max}
    title={title ?? "Choose countries"}
    addLabel={placeholder ?? "Choose countries"}
    addMoreLabel="Add or change"
    searchPlaceholder={searchPlaceholder ?? "Search countries…"}
  />
);

export default CountryPicker;
