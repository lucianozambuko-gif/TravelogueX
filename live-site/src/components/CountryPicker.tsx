import { COUNTRIES_LIST } from "@/lib/countries";
import { TouchMultiPicker } from "@/components/TouchPicker";

interface CountryPickerProps {
  selected: string[];
  onToggle: (value: string) => void;
  max?: number;
  placeholder?: string;
  countries?: string[];
}

const CountryPicker = ({ selected, onToggle, max, placeholder, countries }: CountryPickerProps) => (
  <TouchMultiPicker
    options={(countries ?? COUNTRIES_LIST).map((c) => ({ value: c, label: c }))}
    selected={selected}
    onAdd={onToggle}
    onRemove={onToggle}
    max={max}
    title="Choose a country"
    addLabel={placeholder ?? "Add a country"}
    addMoreLabel="Add another country"
    searchPlaceholder="Search countries…"
  />
);

export default CountryPicker;
