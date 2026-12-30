import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

interface SocialButtonProps {
  icon: LucideIcon;
  /** Read out by screen readers, and shown on the page-sized button. */
  label: string;
  count?: number;
  active?: boolean;
  activeClass?: string;
  disabled?: boolean;
  /** "card" is the small icon row on cards; "page" shows the word too. */
  size: "card" | "page";
  onClick: () => void;
}

/** One like, comment, share or save button. */
const SocialButton = ({ icon: Icon, label, count = 0, active, activeClass = "fill-accent text-accent", disabled, size, onClick }: SocialButtonProps) => (
  <Button
    type="button"
    variant={size === "page" ? "outline" : "ghost"}
    size="sm"
    className={size === "page" ? "gap-1.5 font-body" : "h-8 gap-1 px-1.5 text-xs"}
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    aria-pressed={active}
    title={label}
  >
    <Icon className={`${size === "page" ? "h-4 w-4" : "h-3.5 w-3.5"} ${active ? activeClass : "text-muted-foreground"}`} />
    {size === "page" && <span>{label}</span>}
    {count > 0 && <span className="text-muted-foreground">{count}</span>}
  </Button>
);

export default SocialButton;
