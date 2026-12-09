import { useMemo, useState } from "react";
import { Check, ChevronDown, Plus, Search, X } from "lucide-react";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useIsMobile } from "@/hooks/use-mobile";

export type PickerOption = { value: string; label: string };

/**
 * One list, one tap: tapping an option picks it and closes the list.
 * Phones get a bottom sheet with large rows; larger screens get a dialog.
 */
const PickerSheet = ({
  open, onOpenChange, title, options, isPicked, isDisabled, onPick, searchPlaceholder, extraOption,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  options: PickerOption[];
  isPicked: (v: string) => boolean;
  isDisabled?: (v: string) => boolean;
  onPick: (v: string) => void;
  searchPlaceholder?: string;
  extraOption?: { label: string; onPick: () => void };
}) => {
  const isMobile = useIsMobile();
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? options.filter((o) => o.label.toLowerCase().includes(t)) : options;
  }, [q, options]);

  const close = (o: boolean) => { onOpenChange(o); if (!o) setQ(""); };

  const body = (
    <div className="flex min-h-0 flex-1 flex-col">
      {options.length > 8 && (
        <div className="relative px-4 pb-3">
          <Search className="pointer-events-none absolute left-7 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={searchPlaceholder ?? "Type to search…"}
            autoFocus={!isMobile}
            className="h-12 w-full rounded-lg border border-border bg-background pl-10 pr-3 font-body text-base outline-none focus:border-accent"
          />
        </div>
      )}
      <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4" role="listbox">
        {filtered.map((o) => {
          const picked = isPicked(o.value);
          const disabled = !picked && isDisabled?.(o.value);
          return (
            <li key={o.value}>
              <button
                type="button"
                role="option"
                aria-selected={picked}
                disabled={disabled || picked}
                onClick={() => { onPick(o.value); close(false); }}
                className={`flex min-h-[48px] w-full items-center gap-3 rounded-lg px-3 text-left font-body text-base transition-colors active:bg-accent/20 ${
                  picked ? "text-accent font-semibold" : disabled ? "text-muted-foreground/50" : "text-foreground hover:bg-muted"
                }`}
              >
                <span className="flex-1">{o.label}</span>
                {picked && <span className="flex items-center gap-1 text-xs"><Check className="h-4 w-4" /> Added</span>}
              </button>
            </li>
          );
        })}
        {extraOption && (
          <li>
            <button
              type="button"
              onClick={() => { extraOption.onPick(); close(false); }}
              className="flex min-h-[48px] w-full items-center gap-3 rounded-lg px-3 text-left font-body text-base text-muted-foreground hover:bg-muted active:bg-accent/20"
            >
              {extraOption.label}
            </button>
          </li>
        )}
        {filtered.length === 0 && !extraOption && (
          <li className="px-3 py-6 text-center font-body text-sm text-muted-foreground">Nothing found for "{q}".</li>
        )}
      </ul>
    </div>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={close} shouldScaleBackground={false}>
        <DrawerContent className="flex h-[85vh] flex-col">
          <DrawerHeader className="text-left">
            <DrawerTitle className="font-display">{title}</DrawerTitle>
          </DrawerHeader>
          {body}
        </DrawerContent>
      </Drawer>
    );
  }
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="flex h-[min(70vh,560px)] max-w-md flex-col gap-0 p-0 pt-5">
        <DialogHeader className="px-5 pb-3">
          <DialogTitle className="font-display">{title}</DialogTitle>
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  );
};

const triggerCls =
  "flex min-h-[48px] w-full items-center justify-between gap-2 rounded-lg border border-input bg-background px-4 text-left font-body text-base sm:text-sm transition-colors hover:border-accent/50 active:bg-muted";

/**
 * Pick several values: tick as many as you like in the list, then press OK.
 * Cancel (or closing the list) keeps the previous choice.
 */
const MultiSheet = ({
  open, onOpenChange, title, options, initial, max, onApply, searchPlaceholder,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  options: PickerOption[];
  initial: string[];
  max?: number;
  onApply: (next: string[]) => void;
  searchPlaceholder?: string;
}) => {
  const isMobile = useIsMobile();
  const [q, setQ] = useState("");
  const [draft, setDraft] = useState<string[]>(initial);
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? options.filter((o) => o.label.toLowerCase().includes(t)) : options;
  }, [q, options]);
  const full = max !== undefined && draft.length >= max;

  const toggle = (v: string) =>
    setDraft((d) => (d.includes(v) ? d.filter((x) => x !== v) : max !== undefined && d.length >= max ? d : [...d, v]));

  const close = () => { onOpenChange(false); setQ(""); };
  const apply = () => { onApply(draft); close(); };

  const body = (
    <div className="flex min-h-0 flex-1 flex-col">
      {options.length > 8 && (
        <div className="relative px-4 pb-3">
          <Search className="pointer-events-none absolute left-7 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={searchPlaceholder ?? "Type to search…"}
            autoFocus={!isMobile}
            className="h-12 w-full rounded-lg border border-border bg-background pl-10 pr-3 font-body text-base outline-none focus:border-accent"
          />
        </div>
      )}
      <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2" role="listbox" aria-multiselectable="true">
        {filtered.map((o) => {
          const on = draft.includes(o.value);
          const blocked = !on && full;
          return (
            <li key={o.value}>
              <button
                type="button"
                role="option"
                aria-selected={on}
                disabled={blocked}
                onClick={() => toggle(o.value)}
                className={`flex min-h-[48px] w-full items-center gap-3 rounded-lg px-3 text-left font-body text-base transition-colors active:bg-accent/20 ${
                  on ? "bg-accent/10 text-foreground font-semibold" : blocked ? "text-muted-foreground/50" : "text-foreground hover:bg-muted"
                }`}
              >
                <span
                  aria-hidden
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 ${
                    on ? "border-accent bg-accent text-accent-foreground" : "border-muted-foreground/50"
                  }`}
                >
                  {on && <Check className="h-4 w-4" strokeWidth={3} />}
                </span>
                <span className="flex-1">{o.label}</span>
              </button>
            </li>
          );
        })}
        {filtered.length === 0 && (
          <li className="px-3 py-6 text-center font-body text-sm text-muted-foreground">Nothing found for "{q}".</li>
        )}
      </ul>
      <div className="flex items-center gap-3 border-t border-border px-4 py-3">
        <span className="flex-1 font-body text-sm text-muted-foreground">
          {draft.length} selected{max !== undefined ? ` of ${max}` : ""}
        </span>
        <button
          type="button"
          onClick={close}
          className="min-h-[48px] rounded-lg border border-border px-4 font-body text-sm text-foreground active:bg-muted"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={apply}
          className="flex min-h-[48px] items-center gap-2 rounded-lg bg-accent px-5 font-body text-base font-semibold text-accent-foreground active:opacity-90"
        >
          <Check className="h-5 w-5" strokeWidth={3} /> OK
        </button>
      </div>
    </div>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={(o) => !o && close()} shouldScaleBackground={false}>
        <DrawerContent className="flex h-[85vh] flex-col">
          <DrawerHeader className="text-left">
            <DrawerTitle className="font-display">{title}</DrawerTitle>
            <p className="font-body text-sm text-muted-foreground">Tick all that apply, then press OK</p>
          </DrawerHeader>
          {body}
        </DrawerContent>
      </Drawer>
    );
  }
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="flex h-[min(75vh,620px)] max-w-md flex-col gap-0 p-0 pt-5">
        <DialogHeader className="px-5 pb-3">
          <DialogTitle className="font-display">{title}</DialogTitle>
          <p className="font-body text-sm text-muted-foreground">Tick all that apply, then press OK</p>
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  );
};

/** Several values. Chosen values show as chips you can tap to remove. */
export const TouchMultiPicker = ({
  options, selected, onAdd, onRemove, onChange, max, title, addLabel, addMoreLabel, searchPlaceholder,
}: {
  options: PickerOption[];
  selected: string[];
  onAdd: (v: string) => void;
  onRemove: (v: string) => void;
  /** Preferred: receives the whole new list at once when OK is pressed. */
  onChange?: (next: string[]) => void;
  max?: number;
  title: string;
  addLabel: string;
  addMoreLabel?: string;
  searchPlaceholder?: string;
}) => {
  const [open, setOpen] = useState(false);
  const labelOf = (v: string) => options.find((o) => o.value === v)?.label ?? v;

  const apply = (next: string[]) => {
    if (onChange) return onChange(next);
    selected.filter((v) => !next.includes(v)).forEach(onRemove);
    next.filter((v) => !selected.includes(v)).forEach(onAdd);
  };

  return (
    <div>
      {selected.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2">
          {selected.map((v) => (
            <span key={v} className="inline-flex items-center gap-1 rounded-full bg-accent/15 py-1 pl-3 pr-1 font-body text-sm text-foreground">
              {labelOf(v)}
              <button
                type="button"
                onClick={() => (onChange ? onChange(selected.filter((x) => x !== v)) : onRemove(v))}
                aria-label={`Remove ${labelOf(v)}`}
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-destructive/15 hover:text-destructive active:bg-destructive/25"
              >
                <X className="h-4 w-4" />
              </button>
            </span>
          ))}
        </div>
      )}
      <button type="button" onClick={() => setOpen(true)} className={triggerCls}>
        <span className="flex items-center gap-2 text-muted-foreground">
          <Plus className="h-4 w-4 text-accent" />
          {selected.length === 0 ? addLabel : addMoreLabel ?? addLabel}
        </span>
        {max !== undefined && <span className="text-xs text-muted-foreground">{selected.length}/{max}</span>}
      </button>
      {open && (
        <MultiSheet
          open={open}
          onOpenChange={setOpen}
          title={title}
          options={options}
          initial={selected}
          max={max}
          onApply={apply}
          searchPlaceholder={searchPlaceholder}
        />
      )}
    </div>
  );
};

/** Pick one value. Optional "type my own" option for free text. */
export const TouchSelect = ({
  options, value, onChange, title, placeholder, searchPlaceholder, otherLabel, onOther, disabled,
}: {
  options: PickerOption[];
  value: string;
  onChange: (v: string) => void;
  title: string;
  placeholder: string;
  searchPlaceholder?: string;
  otherLabel?: string;
  onOther?: () => void;
  disabled?: boolean;
}) => {
  const [open, setOpen] = useState(false);
  const label = options.find((o) => o.value === value)?.label ?? value;
  return (
    <>
      <button type="button" disabled={disabled} onClick={() => setOpen(true)} className={`${triggerCls} disabled:opacity-50`}>
        <span className={value ? "text-foreground" : "text-muted-foreground"}>{value ? label : placeholder}</span>
        <ChevronDown className="h-4 w-4 shrink-0 opacity-60" />
      </button>
      <PickerSheet
        open={open}
        onOpenChange={setOpen}
        title={title}
        options={options}
        isPicked={(v) => v === value}
        onPick={onChange}
        searchPlaceholder={searchPlaceholder}
        extraOption={otherLabel && onOther ? { label: otherLabel, onPick: onOther } : undefined}
      />
    </>
  );
};

/** Small set of options (under ~12): show them all as big tap-to-toggle chips. */
export const TouchChips = ({
  options, selected, onToggle, max,
}: {
  options: PickerOption[];
  selected: string[];
  onToggle: (v: string) => void;
  max?: number;
}) => (
  <div className="flex flex-wrap gap-2">
    {options.map((o) => {
      const on = selected.includes(o.value);
      const blocked = !on && max !== undefined && selected.length >= max;
      return (
        <button
          key={o.value}
          type="button"
          aria-pressed={on}
          disabled={blocked}
          onClick={() => onToggle(o.value)}
          className={`min-h-[44px] rounded-full border px-4 font-body text-sm transition-colors active:scale-[0.98] ${
            on ? "border-accent bg-accent text-accent-foreground" : "border-border text-foreground hover:border-accent/50 disabled:opacity-40"
          }`}
        >
          {on && <Check className="-ml-1 mr-1 inline h-4 w-4" />}
          {o.label}
        </button>
      );
    })}
  </div>
);
