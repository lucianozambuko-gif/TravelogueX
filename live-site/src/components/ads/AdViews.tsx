import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ExternalLink, Sparkles, Stamp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { rpc } from "@/lib/rpc";
import { safeUrl, type AdView } from "@/lib/ads";

const record = (ad: AdView, kind: "view" | "click") => {
  if (!ad.example && !ad.preview) rpc("record_ad_event", { _ad: ad.id, _kind: kind }).catch(() => undefined);
};

/** Counts a view the first time at least half of the ad is on screen. The server counts each visitor once a day. */
function useSeen<T extends HTMLElement>(ad: AdView) {
  const ref = useRef<T>(null);
  const { id } = ad;
  const uncounted = !!(ad.example || ad.preview);
  useEffect(() => {
    const el = ref.current;
    const key = `tx-ad-seen-${id}`;
    if (!el || uncounted || sessionStorage.getItem(key) || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        sessionStorage.setItem(key, "1");
        rpc("record_ad_event", { _ad: id, _kind: "view" }).catch(() => undefined);
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [id, uncounted]);
  return ref;
}

const label = (ad: AdView) => (ad.example ? "Example ad" : "Sponsored");

const Mark = ({ ad, size }: { ad: AdView; size: "tx-stamp-size" | "tx-stamp-mini" }) => (
  <span className={`tx-stamp ${size} grid shrink-0 place-items-center bg-cream p-2`}>
    {ad.logo_url ? (
      <img src={ad.logo_url} alt="" className="h-full w-full object-contain" />
    ) : (
      <span className="font-display text-lg font-bold text-cream-foreground">
        {ad.company_name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
      </span>
    )}
  </span>
);

/** The ad's button. On the Advertise page the examples lead to making your own ad instead. */
export const AdButton = ({ ad }: { ad: AdView }) => {
  const url = safeUrl(ad.link_url);
  const style = "bg-accent text-accent-foreground hover:bg-gold-dark font-body";
  if (ad.example) {
    return (
      <Button asChild className={style}>
        <Link to="/dashboard?section=advertising&new=1">Advertise like this</Link>
      </Button>
    );
  }
  if (!url) return null;
  return (
    <Button asChild className={style}>
      <a href={url} target="_blank" rel="sponsored noopener noreferrer" onClick={() => record(ad, "click")}>
        {ad.cta_label || "Discover"} <ExternalLink className="ml-1.5 h-4 w-4" />
      </a>
    </Button>
  );
};

/** A photo card with the advertiser's text and button. Also what a stamp opens into. */
export const PostcardAd = ({ ad }: { ad: AdView }) => {
  const ref = useSeen<HTMLDivElement>(ad);
  return (
    <div ref={ref} className="overflow-hidden rounded-lg border border-accent/30 bg-cream text-cream-foreground">
      {ad.image_url && <img src={ad.image_url} alt="" loading="lazy" className="aspect-[3/2] w-full object-cover" />}
      <div className="flex gap-4 p-5">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-cream-foreground/70">
            {label(ad)} · {ad.company_name}
          </p>
          <h3 className="mt-1.5 font-display text-xl font-bold">{ad.title}</h3>
          {ad.destination && <p className="text-xs text-cream-foreground/70">{ad.destination}</p>}
          {ad.body && <p className="mt-2 text-sm leading-relaxed text-cream-foreground/85">{ad.body}</p>}
          <div className="mt-4"><AdButton ad={ad} /></div>
        </div>
        <div className="hidden w-12 sm:block">
          <span className="block w-fit bg-background"><Mark ad={ad} size="tx-stamp-mini" /></span>
          <div className="tx-postmark mt-2 h-6 w-full" />
        </div>
      </div>
    </div>
  );
};

/** The advertiser's logo as a small stamp. A tap opens the postcard. */
export const StampAd = ({ ad, tilt = 0 }: { ad: AdView; tilt?: number }) => {
  const [open, setOpen] = useState(false);
  const ref = useSeen<HTMLButtonElement>(ad);
  return (
    <>
      <button
        ref={ref}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${label(ad)}: ${ad.company_name}, ${ad.title}`}
        className="tx-stamp-btn block"
        style={{ transform: `rotate(${tilt}deg)` }}
      >
        <Mark ad={ad} size="tx-stamp-size" />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogTitle className="sr-only">{ad.title}</DialogTitle>
          <DialogDescription className="sr-only">{label(ad)} postcard from {ad.company_name}</DialogDescription>
          <PostcardAd ad={ad} />
        </DialogContent>
      </Dialog>
    </>
  );
};

/** The strip the stamps sit in. */
export const StampStrip = ({ children }: { children: ReactNode }) => (
  <section aria-label="Sponsored partner stamps" className="border-y border-border bg-card/60">
    <div className="container flex items-center gap-5 overflow-x-auto py-4">
      <div className="w-24 shrink-0 sm:w-40">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-accent"><Stamp className="h-3.5 w-3.5" /> Sponsored</p>
        <p className="mt-1 text-xs text-muted-foreground">Stamps from travel partners. Tap one to open it.</p>
      </div>
      <div className="flex shrink-0 items-center gap-4">{children}</div>
      <Link to="/advertise" className="ml-auto shrink-0 text-xs text-muted-foreground hover:text-accent">Advertise here</Link>
    </div>
  </section>
);

/** A slim banner that opens into a showcase. */
export const SpotlightAd = ({ ad }: { ad: AdView }) => {
  const [open, setOpen] = useState(false);
  const ref = useSeen<HTMLDivElement>(ad);
  return (
    <div ref={ref} className="overflow-hidden rounded-lg border border-accent/30 bg-card">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-3 p-3 text-left">
        <Mark ad={ad} size="tx-stamp-mini" />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1 text-xs text-accent"><Sparkles className="h-3 w-3" /> {label(ad)} · {ad.company_name}</span>
          <span className="block truncate font-display text-base font-semibold text-foreground">{ad.title}</span>
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-accent transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="grid gap-5 border-t border-border p-4 md:grid-cols-[1.4fr_1fr]">
          {ad.image_url && <img src={ad.image_url} alt="" className="aspect-[16/7] w-full rounded object-cover" />}
          <div>
            {ad.destination && <p className="text-sm text-muted-foreground">{ad.destination}</p>}
            {ad.body && <p className="mt-2 text-sm leading-relaxed text-foreground">{ad.body}</p>}
            <div className="mt-4"><AdButton ad={ad} /></div>
          </div>
        </div>
      )}
    </div>
  );
};

/** One large photo section for a single partner. */
export const TakeoverAd = ({ ad }: { ad: AdView }) => {
  const ref = useSeen<HTMLElement>(ad);
  return (
    <section ref={ref} aria-label="Sponsored destination partner" className="relative isolate overflow-hidden">
      {ad.image_url && <img src={ad.image_url} alt="" loading="lazy" className="absolute inset-0 -z-20 h-full w-full object-cover" />}
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[hsl(210,25%,8%)]/95 via-[hsl(210,25%,8%)]/70 to-[hsl(210,25%,8%)]/10" />
      <div className="container py-14 text-white">
        <p className="text-xs font-semibold text-accent">{label(ad)} · {ad.company_name}</p>
        <h2 className="mt-2 max-w-xl font-display text-3xl font-bold md:text-4xl">{ad.title}</h2>
        {ad.destination && <p className="mt-1 text-sm text-white/80">{ad.destination}</p>}
        {ad.body && <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/90">{ad.body}</p>}
        <div className="mt-6"><AdButton ad={ad} /></div>
      </div>
    </section>
  );
};

/** Any format on its own, for previews. */
export const AdPreview = ({ ad }: { ad: AdView }) => {
  if (ad.format === "stamp") {
    return (
      <div className="grid items-center gap-6 sm:grid-cols-[auto_minmax(0,1fr)]">
        <div className="text-center">
          <div className="inline-block"><StampAd ad={ad} tilt={-3} /></div>
          <p className="mt-2 text-xs text-muted-foreground">On the page</p>
        </div>
        <div className="mx-auto w-full max-w-md">
          <PostcardAd ad={ad} />
          <p className="mt-2 text-center text-xs text-muted-foreground">After a tap</p>
        </div>
      </div>
    );
  }
  if (ad.format === "postcard") return <div className="mx-auto max-w-md"><PostcardAd ad={ad} /></div>;
  if (ad.format === "spotlight") return <SpotlightAd ad={ad} />;
  return <div className="overflow-hidden rounded-lg"><TakeoverAd ad={ad} /></div>;
};
