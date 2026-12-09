import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { mapLink } from "@/lib/tripPhotos";

type Photo = { id: string; photo_url: string; caption: string | null; location: string | null; latitude: number | null; longitude: number | null };

const TripPhotoGallery = ({ tripId }: { tripId: string }) => {
  const { data: photos = [] } = useQuery({
    queryKey: ["trip-photos", tripId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("trip_gallery")
        .select("id, photo_url, caption, location, latitude, longitude")
        .eq("trip_id", tripId)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Photo[];
    },
  });
  const [open, setOpen] = useState<number | null>(null);
  const touchX = useRef<number | null>(null);

  if (photos.length === 0) return null;
  const go = (d: number) => setOpen((i) => (i === null ? i : (i + d + photos.length) % photos.length));
  const cur = open !== null ? photos[open] : null;

  const where = (p: Photo) =>
    p.location || p.caption || (p.latitude !== null ? "Pinned location" : null);

  return (
    <section>
      <h2 className="font-display text-lg font-semibold text-foreground mb-3">Photos</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {photos.map((p, i) => (
          <button key={p.id} type="button" onClick={() => setOpen(i)} className="group relative overflow-hidden rounded-lg">
            <img src={p.photo_url} alt={where(p) ?? "Trip photo"} loading="lazy" className="aspect-square w-full object-cover transition-transform group-hover:scale-105" />
            {where(p) && (
              <span className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-gradient-to-t from-black/75 to-transparent px-2 pb-1.5 pt-6 text-left text-xs text-white font-body">
                <MapPin className="h-3 w-3 shrink-0" /> <span className="truncate">{where(p)}</span>
              </span>
            )}
          </button>
        ))}
      </div>

      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-w-4xl p-2 sm:p-3">
          <DialogTitle className="sr-only">Trip photo</DialogTitle>
          {cur && (
            <div
              onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
              onTouchEnd={(e) => {
                if (touchX.current === null) return;
                const dx = e.changedTouches[0].clientX - touchX.current;
                if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
                touchX.current = null;
              }}
            >
              <div className="relative">
                <img src={cur.photo_url} alt={where(cur) ?? "Trip photo"} className="max-h-[75vh] w-full rounded-md object-contain" />
                {photos.length > 1 && (
                  <>
                    <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className="absolute left-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white">
                      <ChevronLeft className="h-6 w-6" />
                    </button>
                    <button type="button" onClick={() => go(1)} aria-label="Next photo" className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white">
                      <ChevronRight className="h-6 w-6" />
                    </button>
                  </>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-2 font-body text-sm">
                <span className="flex items-center gap-1 text-foreground">
                  {where(cur) && <><MapPin className="h-4 w-4 text-accent" /> {where(cur)}</>}
                </span>
                <span className="flex items-center gap-3 text-muted-foreground">
                  {cur.latitude !== null && cur.longitude !== null && (
                    <a href={mapLink(cur.latitude, cur.longitude)} target="_blank" rel="noopener noreferrer" className="text-accent underline-offset-2 hover:underline">
                      View on map
                    </a>
                  )}
                  {open! + 1} / {photos.length}
                </span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
};

export default TripPhotoGallery;
