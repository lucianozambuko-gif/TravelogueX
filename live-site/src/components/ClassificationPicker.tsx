import { TRIP_CLASSIFICATIONS } from "@/lib/mockData";
import { TouchMultiPicker } from "@/components/TouchPicker";

interface ClassificationPickerProps {
  selected: string[];
  onToggle: (value: string) => void;
  /** Optional: receive the full new list at once (needed when onToggle reads stale state). */
  onChange?: (next: string[]) => void;
  max: number;
  placeholder?: string;
}

const ClassificationPicker = ({ selected, onToggle, onChange, max, placeholder }: ClassificationPickerProps) => (
  <TouchMultiPicker
    options={TRIP_CLASSIFICATIONS.map((c) => ({ value: c.value, label: c.label }))}
    selected={selected}
    onAdd={onToggle}
    onRemove={onToggle}
    onChange={onChange}
    max={max}
    title="Choose travel types"
    addLabel={placeholder ?? "Choose travel types"}
    addMoreLabel="Add or change"
    searchPlaceholder="Search travel types…"
  />
);

export default ClassificationPicker;
