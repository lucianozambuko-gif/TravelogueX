import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DIAL_CODES,
  buildE164,
  detectIso2,
  parseE164,
} from "@/lib/whatsapp";

interface Props {
  /** Stored E.164 string ("+27821234567"). */
  value: string | null | undefined;
  /** Called with normalized E.164 string whenever country or number changes. */
  onChange: (e164: string) => void;
  placeholder?: string;
  disabled?: boolean;
  id?: string;
}

/** Phone input with searchable country dial-code picker; auto-detects from browser locale on first mount. */
export default function WhatsAppNumberInput({
  value,
  onChange,
  placeholder = "82 123 4567",
  disabled,
  id,
}: Props) {
  const initial = parseE164(value);
  const [iso2, setIso2] = useState(initial.iso2 || detectIso2());
  const [local, setLocal] = useState(initial.local);

  // Re-sync when an external value loads asynchronously.
  useEffect(() => {
    if (value) {
      const p = parseE164(value);
      setIso2(p.iso2);
      setLocal(p.local);
    }
  }, [value]);

  const emit = (nextIso: string, nextLocal: string) => {
    onChange(nextLocal ? buildE164(nextIso, nextLocal) : "");
  };

  return (
    <div className="flex gap-2">
      <Select
        value={iso2}
        onValueChange={(v) => {
          setIso2(v);
          emit(v, local);
        }}
        disabled={disabled}
      >
        <SelectTrigger className="w-[140px] shrink-0">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-72">
          {DIAL_CODES.map((c) => (
            <SelectItem key={c.iso2} value={c.iso2}>
              {c.iso2} +{c.dial}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Input
        id={id}
        inputMode="tel"
        type="tel"
        value={local}
        onChange={(e) => {
          const v = e.target.value;
          setLocal(v);
          emit(iso2, v);
        }}
        placeholder={placeholder}
        disabled={disabled}
        maxLength={20}
      />
    </div>
  );
}
