import type { ReactNode } from "react";
import { Link, type LinkProps } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";

export type SectionLink = {
  to: NonNullable<LinkProps["to"]>;
  label: string;
  icon?: LucideIcon;
  exact?: boolean;
};

/**
 * The second row under the site header for a section (food tourism,
 * partnerships, partner portal). One look for every section.
 */
export function SectionNav({
  label,
  links,
  actions,
}: {
  label: string;
  links: readonly SectionLink[];
  actions?: ReactNode;
}) {
  return (
    <nav aria-label={label} className="border-b border-border bg-card/60">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-2 md:px-8">
        <span className="hidden shrink-0 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary md:block">
          {label}
        </span>
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {links.map(({ to, label: text, icon: Icon, exact }) => (
            <Link
              key={`${to}-${text}`}
              to={to}
              activeOptions={{ exact: exact ?? false }}
              className="flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
              activeProps={{ className: "bg-primary/10 text-primary hover:text-primary" }}
            >
              {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}
              {text}
            </Link>
          ))}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </nav>
  );
}
