import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  MAX_DETAIL_TEXT,
  MAX_DETAIL_TEXTAREA,
  fieldsFor,
  type DetailField,
  type ListingDetails,
} from "@/lib/listingDetails";

interface ListingDetailsFieldsProps {
  category: string;
  value: ListingDetails;
  onChange: (value: ListingDetails) => void;
  errors?: Record<string, string>;
}

/** The extra fields for this kind of listing, e.g. a route for a bus or check-in times for a hotel. */
const ListingDetailsFields = ({ category, value, onChange, errors = {} }: ListingDetailsFieldsProps) => {
  const fields = fieldsFor(category);
  if (fields.length === 0) return null;

  const set = (key: string, v: string | string[]) => onChange({ ...value, [key]: v });
  const text = (key: string) => (typeof value[key] === "string" ? (value[key] as string) : "");
  const list = (key: string) => (Array.isArray(value[key]) ? (value[key] as string[]) : []);

  const field = (f: DetailField) => {
    const id = `cl-detail-${f.key}`;
    const wide = f.kind === "textarea" || f.kind === "multi";
    return (
      <div key={f.key} className={wide ? "sm:col-span-2" : undefined}>
        <Label htmlFor={f.kind === "multi" ? undefined : id}>
          {f.label} <span className="text-muted-foreground font-normal">(optional)</span>
        </Label>
        {f.kind === "textarea" && (
          <Textarea
            id={id}
            rows={3}
            maxLength={MAX_DETAIL_TEXTAREA}
            value={text(f.key)}
            placeholder={f.placeholder}
            onChange={(e) => set(f.key, e.target.value)}
          />
        )}
        {(f.kind === "text" || f.kind === "number" || f.kind === "time") && (
          <div className="flex items-center gap-2">
            <Input
              id={id}
              type={f.kind === "number" ? "number" : f.kind === "time" ? "time" : "text"}
              inputMode={f.kind === "number" ? "numeric" : undefined}
              min={f.kind === "number" ? 0 : undefined}
              maxLength={MAX_DETAIL_TEXT}
              value={text(f.key)}
              placeholder={f.placeholder}
              onChange={(e) => set(f.key, e.target.value)}
            />
            {f.unit && <span className="text-xs text-muted-foreground">{f.unit}</span>}
          </div>
        )}
        {f.kind === "select" && (
          <select
            id={id}
            value={text(f.key)}
            onChange={(e) => set(f.key, e.target.value)}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="">Not set</option>
            {f.options?.map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        )}
        {f.kind === "multi" && (
          <div className="mt-1 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {f.options?.map((o) => {
              const on = list(f.key).includes(o);
              const oid = `${id}-${o.replace(/\W+/g, "-")}`;
              return (
                <label key={o} htmlFor={oid} className="flex cursor-pointer items-center gap-2 text-xs">
                  <Checkbox
                    id={oid}
                    checked={on}
                    onCheckedChange={(c) =>
                      set(f.key, c === true ? [...list(f.key), o] : list(f.key).filter((x) => x !== o))
                    }
                  />
                  {o}
                </label>
              );
            })}
          </div>
        )}
        {errors[f.key] && <p className="mt-1 text-xs text-destructive">{errors[f.key]}</p>}
      </div>
    );
  };

  return (
    <fieldset className="sm:col-span-2 rounded-md border border-border p-3">
      <legend className="px-1 text-sm font-semibold text-foreground">Details for this kind of listing</legend>
      <div className="grid gap-4 sm:grid-cols-2">{fields.map(field)}</div>
    </fieldset>
  );
};

export default ListingDetailsFields;
