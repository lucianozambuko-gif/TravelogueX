import { useEffect, useRef, type MouseEvent } from "react";
import { ExternalLink } from "lucide-react";
import { AFFILIATE_REL, BOOK_ORANGE } from "@/lib/affiliates";
import type { PartnerLink } from "@/lib/partnerSearch";

/**
 * What each stay site is good for, and whether its link opens on the visitor's own search. The
 * others need their own place numbers, so they open on their hotel search page.
 */
const SITES: Record<string, { blurb: string; prefilled: boolean }> = {
  booking: { blurb: "Hotels, apartments and guesthouses", prefilled: true },
  expedia: { blurb: "Hotels and holiday packages", prefilled: true },
  hotels_com: { blurb: "Hotels worldwide", prefilled: true },
  vrbo: { blurb: "Whole homes and villas", prefilled: true },
  agoda: { blurb: "Hotels and homes, strong in Asia", prefilled: false },
  tripcom: { blurb: "Hotels, strong in Asia", prefilled: false },
  hostelworld: { blurb: "Hostels and budget stays", prefilled: false },
  klook: { blurb: "Hotels, strong in Asia", prefilled: false },
};

/** Every partner site for a stays search, so the traveller chooses where to look. */
export default function StayPartnerList({
  links,
  destination,
  signedIn,
  onOpen,
}: {
  links: PartnerLink[];
  destination: string;
  signedIn: boolean;
  /** Opens a site for a signed-in member, so the click is saved in My bookings. */
  onOpen: (url: string) => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  // The list opens under the button, often below the fold on a phone, so bring it into view.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView?.({ behavior: "smooth", block: "center" });
  }, [links]);

  const open = (e: MouseEvent, url: string) => {
    // Signed-out visitors, and clicks that ask for a new tab or window, use the plain link.
    if (!signedIn || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    onOpen(url);
  };

  return (
    <div className="mt-6">
      <h4 ref={headingRef} tabIndex={-1} className="font-display text-xl font-semibold outline-none">
        Choose where to look{destination ? ` for stays in ${destination}` : ""}
      </h4>
      <p className="mt-1 text-sm text-muted-foreground">Each site opens in a new tab, so you can compare prices.</p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {links.map((l) => {
          const site = SITES[l.brand];
          return (
            <li key={l.brand || l.url}>
              <a
                href={l.url}
                target="_blank"
                rel={AFFILIATE_REL}
                onClick={(e) => open(e, l.url)}
                className="flex h-full items-center justify-between gap-3 rounded-xl border border-border bg-background/40 p-4 transition hover:border-primary/60 hover:bg-primary/5"
              >
                <span className="min-w-0">
                  <span className="block font-semibold">{l.name}</span>
                  {site && <span className="block text-sm text-muted-foreground">{site.blurb}</span>}
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {site?.prefilled ? "Opens with your trip filled in" : "Enter your place and dates again there"}
                  </span>
                </span>
                <span
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg px-4 text-sm font-semibold text-white"
                  style={{ backgroundColor: BOOK_ORANGE }}
                >
                  View <ExternalLink className="h-4 w-4" aria-hidden />
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
