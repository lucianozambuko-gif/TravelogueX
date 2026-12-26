import type { ReactNode } from "react";

interface PageBannerProps {
  image: string;
  /** Short line above the title, e.g. "TravelogueX". */
  kicker?: string;
  /** Banner headline. Keep it different from the section title right below it. */
  title: string;
  subtitle?: string;
  /** For a smaller photo: on wide screens it sits on the right instead of being stretched across the page. */
  photoRight?: boolean;
  children?: ReactNode;
}

/** Darkened full-width photo banner used at the top of the main pages. */
const PageBanner = ({ image, kicker = "TravelogueX", title, subtitle, photoRight, children }: PageBannerProps) => (
  <section className={`relative overflow-hidden border-b border-border ${photoRight ? "bg-[hsl(210,25%,8%)]" : ""}`}>
    <img
      src={image}
      alt=""
      className={`absolute inset-0 h-full w-full object-cover ${photoRight ? "md:left-auto md:right-0 md:w-1/2 md:max-w-[720px]" : ""}`}
    />
    <div
      className={`absolute inset-0 bg-gradient-to-r from-[hsl(210,25%,8%)]/90 via-[hsl(210,25%,8%)]/60 to-[hsl(210,25%,8%)]/30 ${
        photoRight ? "md:left-auto md:right-0 md:w-1/2 md:max-w-[720px] md:from-[hsl(210,25%,8%)] md:via-[hsl(210,25%,8%)]/30 md:to-transparent" : ""
      }`}
    />
    <div className="container relative flex min-h-[200px] flex-col justify-end py-8 text-white md:min-h-[280px] md:py-10">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">{kicker}</p>
      <h1 className="mt-2 max-w-3xl font-display text-3xl font-bold leading-tight md:text-5xl">{title}</h1>
      {subtitle && <p className="mt-2 max-w-2xl text-sm text-white/80 md:text-base">{subtitle}</p>}
      {children}
    </div>
  </section>
);

export default PageBanner;
