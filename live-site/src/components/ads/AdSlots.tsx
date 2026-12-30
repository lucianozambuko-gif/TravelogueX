import { useLiveAds } from "@/hooks/useAds";
import type { AdSection } from "@/lib/ads";
import { PostcardAd, SpotlightAd, StampAd, StampStrip, TakeoverAd } from "@/components/ads/AdViews";

interface SlotProps {
  section: AdSection;
  /** Ads for this country come first. */
  country?: string;
}

/* Each slot shows nothing at all until a real, paid ad is running for that page. */

export const StampSlot = ({ section, country }: SlotProps) => {
  const ads = useLiveAds(section, country).filter((a) => a.format === "stamp").slice(0, 6);
  if (!ads.length) return null;
  return (
    <StampStrip>
      {ads.map((ad, i) => <StampAd key={ad.id} ad={ad} tilt={((i % 3) - 1) * 3} />)}
    </StampStrip>
  );
};

export const PostcardSlot = ({ section, country }: SlotProps) => {
  const ads = useLiveAds(section, country).filter((a) => a.format === "postcard").slice(0, 2);
  if (!ads.length) return null;
  return (
    <div className="my-6 grid gap-5 md:grid-cols-2">
      {ads.map((ad) => <PostcardAd key={ad.id} ad={ad} />)}
    </div>
  );
};

export const SpotlightSlot = ({ section, country }: SlotProps) => {
  const ad = useLiveAds(section, country).find((a) => a.format === "spotlight");
  return ad ? <div className="my-6"><SpotlightAd ad={ad} /></div> : null;
};

export const TakeoverSlot = ({ section, country }: SlotProps) => {
  const ad = useLiveAds(section, country).find((a) => a.format === "takeover");
  return ad ? <div className="my-8"><TakeoverAd ad={ad} /></div> : null;
};
