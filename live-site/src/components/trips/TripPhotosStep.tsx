import { useRef, useState } from "react";
import { Camera, Crosshair, ImagePlus, Loader2, MapPin, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { DraftPhoto, MAX_TRIP_PHOTOS, getCurrentPosition, shrinkImage } from "@/lib/tripPhotos";

type Props = { photos: DraftPhoto[]; onChange: (next: DraftPhoto[]) => void };

const TripPhotosStep = ({ photos, onChange }: Props) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [adding, setAdding] = useState(false);
  const [locating, setLocating] = useState<string | null>(null);
  const [viewing, setViewing] = useState<DraftPhoto | null>(null);
  const left = MAX_TRIP_PHOTOS - photos.length;

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const chosen = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (chosen.length > left) {
      toast({ title: `You can add ${left} more photo${left === 1 ? "" : "s"}`, description: `Up to ${MAX_TRIP_PHOTOS} photos per trip.` });
    }
    setAdding(true);
    const next: DraftPhoto[] = [];
    for (const f of chosen.slice(0, left)) {
      const blob = await shrinkImage(f);
      next.push({
        key: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file: blob,
        preview: URL.createObjectURL(blob),
        location: "",
        latitude: null,
        longitude: null,
      });
    }
    setAdding(false);
    onChange([...photos, ...next]);
    if (fileRef.current) fileRef.current.value = "";
  };

  const update = (key: string, patch: Partial<DraftPhoto>) =>
    onChange(photos.map((p) => (p.key === key ? { ...p, ...patch } : p)));

  const remove = (key: string) => {
    const p = photos.find((x) => x.key === key);
    if (p) URL.revokeObjectURL(p.preview);
    onChange(photos.filter((x) => x.key !== key));
  };

  const pinMyLocation = async (key: string) => {
    setLocating(key);
    const pos = await getCurrentPosition();
    setLocating(null);
    if (!pos) {
      toast({ title: "Couldn't get your location", description: "Allow location access in your browser, or type the place instead.", variant: "destructive" });
      return;
    }
    const current = photos.find((p) => p.key === key);
    update(key, { ...pos, location: current?.location || "My location" });
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground font-body">
        Optional. Add up to {MAX_TRIP_PHOTOS} photos and say where each one was taken. Tap a photo to see it bigger.
      </p>

      {photos.length > 0 && (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {photos.map((p, i) => (
            <li key={p.key} className="overflow-hidden rounded-xl border border-border bg-background">
              <div className="relative">
                <button type="button" onClick={() => setViewing(p)} className="block w-full" aria-label={`View photo ${i + 1}`}>
                  <img src={p.preview} alt="" className="aspect-[4/3] w-full object-cover" />
                </button>
                <button
                  type="button"
                  onClick={() => remove(p.key)}
                  aria-label={`Remove photo ${i + 1}`}
                  className="absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white active:bg-black/80"
                >
                  <X className="h-5 w-5" />
                </button>
                <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white font-body">{i + 1}</span>
              </div>
              <div className="space-y-2 p-3">
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-accent" />
                  <Input
                    value={p.location}
                    onChange={(e) => update(p.key, { location: e.target.value })}
                    placeholder="Where was this? e.g. Hoi An old town"
                    className="h-12 pl-9 font-body text-base sm:text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => pinMyLocation(p.key)}
                  disabled={locating === p.key}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-border font-body text-sm text-foreground active:bg-muted disabled:opacity-60"
                >
                  {locating === p.key ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crosshair className="h-4 w-4 text-accent" />}
                  {p.latitude !== null ? "Location pinned ✓ (tap to update)" : "I'm here now: pin my location"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {left > 0 ? (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={adding}
          className="flex min-h-[96px] w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-accent/40 font-body text-foreground hover:border-accent active:bg-accent/10 disabled:opacity-60"
        >
          {adding ? <Loader2 className="h-6 w-6 animate-spin text-accent" /> : <ImagePlus className="h-6 w-6 text-accent" />}
          <span className="text-base">{photos.length === 0 ? "Add photos" : "Add more photos"}</span>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Camera className="h-3.5 w-3.5" /> Take a picture or pick from your gallery · {left} left
          </span>
        </button>
      ) : (
        <p className="text-xs text-muted-foreground font-body">You've added the maximum of {MAX_TRIP_PHOTOS} photos.</p>
      )}
      <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => addFiles(e.target.files)} />

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-w-3xl p-2">
          <DialogTitle className="sr-only">Photo preview</DialogTitle>
          {viewing && <img src={viewing.preview} alt="" className="max-h-[80vh] w-full rounded-md object-contain" />}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default TripPhotosStep;
