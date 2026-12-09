import { TRIP_CLASSIFICATIONS } from "@/lib/mockData";
import { TouchMultiPicker } from "@/components/TouchPicker";

interface ClassificationPickerProps {
  selected: string[];
  onToggle: (value: string) => void;
  max: number;
  placeholder?: string;
}

const ClassificationPicker = ({ selected, onToggle, max, placeholder }: ClassificationPickerProps) => (
  <TouchMultiPicker
    options={TRIP_CLASSIFICATIONS.map((c) => ({ value: c.value, label: c.label }))}
    selected={selected}
    onAdd={onToggle}
    onRemove={onToggle}
    max={max}
    title="Choose a travel type"
    addLabel={placeholder ?? "Add a travel type"}
    addMoreLabel="Add another travel type"
    searchPlaceholder="Search travel types…"
  />
);

export default ClassificationPicker;
