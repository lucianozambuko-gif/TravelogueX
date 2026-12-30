import { useId, useState } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { errorText } from "@/lib/rpc";

interface PictureFieldProps {
  label: string;
  hint: string;
  url: string | null;
  /** Prepares and uploads the picture, and returns when it is stored. */
  onPick: (file: File) => Promise<void>;
  onRemove?: () => void;
}

/** Pick one picture, with a preview and a clear message if it doesn't work. */
const PictureField = ({ label, hint, url, onPick, onRemove }: PictureFieldProps) => {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      await onPick(file);
    } catch (e) {
      setError(errorText(e, "The picture couldn't be uploaded. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <p className="mb-2 text-xs text-muted-foreground">{hint}</p>
      <label
        htmlFor={id}
        className="flex min-h-24 cursor-pointer items-center justify-center overflow-hidden rounded-md border border-dashed border-border bg-muted/40 text-sm text-muted-foreground hover:border-accent/60"
      >
        {busy ? (
          <Loader2 className="h-5 w-5 animate-spin text-accent" />
        ) : url ? (
          <img src={url} alt="" className="max-h-56 w-full object-contain" />
        ) : (
          <span className="flex items-center gap-2"><ImagePlus className="h-4 w-4 text-accent" /> Choose a picture</span>
        )}
      </label>
      <input
        id={id} type="file" accept="image/*" className="sr-only" disabled={busy}
        onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }}
      />
      {error && <p role="alert" className="mt-1 text-xs text-red-400">{error}</p>}
      {url && onRemove && !busy && (
        <Button type="button" variant="ghost" size="sm" className="mt-1 h-8 px-2 text-xs" onClick={onRemove}>Remove picture</Button>
      )}
    </div>
  );
};

export default PictureField;
