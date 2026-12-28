import { useEffect, useRef, useState } from "react";
import { MapPin, Plane } from "lucide-react";
import { Input } from "@/components/ui/input";
import { searchPlaces, type PlaceOption } from "@/lib/partnerSearch";

/** A place box that suggests cities and airports as the visitor types. */
export default function PlaceInput({
  value,
  onChange,
  code,
  onPick,
  placeholder,
  size = "md",
  id,
}: {
  value: string;
  onChange: (v: string) => void;
  code?: string;
  onPick: (p: PlaceOption) => void;
  placeholder: string;
  size?: "sm" | "md";
  id?: string;
}) {
  const [options, setOptions] = useState<PlaceOption[]>([]);
  const [open, setOpen] = useState(false);
  const typed = useRef(false);
  useEffect(() => {
    if (code || !typed.current || value.trim().length < 2) {
      setOptions([]);
      return;
    }
    let stale = false;
    const timer = setTimeout(() => {
      void searchPlaces(value).then((list) => {
        if (!stale) setOptions(list);
      });
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [value, code]);

  return (
    <div className="relative">
      <Input
        id={id}
        value={value}
        onChange={(e) => {
          typed.current = true;
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder={placeholder}
        className={size === "sm" ? "h-10" : "h-11 pl-9"}
        autoComplete="off"
        role="combobox"
        aria-expanded={open && options.length > 0}
      />
      {open && options.length > 0 && (
        <ul role="listbox" className="absolute left-0 right-0 top-full z-30 mt-1 overflow-hidden rounded-lg border border-border bg-card shadow-lg">
          {options.map((p) => (
            <li key={`${p.type}${p.code}`}>
              <button
                type="button"
                role="option"
                aria-selected={false}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onPick(p);
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-primary/10"
              >
                <span className="flex items-center gap-2">
                  {p.type === "airport" ? <Plane className="h-3.5 w-3.5 text-muted-foreground" /> : <MapPin className="h-3.5 w-3.5 text-muted-foreground" />}
                  {p.name}
                </span>
                <span className="font-mono text-xs font-semibold text-muted-foreground">{p.code}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
