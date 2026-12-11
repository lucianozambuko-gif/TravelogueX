import { useId } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import type { TermsSection } from "@/lib/partnerTerms";

interface Props {
  sections: TermsSection[];
  agreed: boolean;
  onAgreedChange: (v: boolean) => void;
  /** The sentence next to the tick box, e.g. "I've read this and agree to join…". */
  agreeLabel: string;
  version: string;
  fullTermsUrl?: string | null;
}

/** Plain-language summary of what a member is agreeing to, with an unticked agree box. */
const PartnerTermsPanel = ({ sections, agreed, onAgreedChange, agreeLabel, version, fullTermsUrl }: Props) => {
  const id = useId();
  return (
    <div className="space-y-3 font-body">
      <div
        className="max-h-[22rem] space-y-4 overflow-y-auto rounded-lg border border-border bg-background p-4"
        tabIndex={0}
        aria-label="What you are agreeing to"
      >
        {sections.map((s) => (
          <section key={s.title}>
            <h4 className="text-sm font-semibold text-foreground">{s.title}</h4>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-muted-foreground">
              {s.points.map((p) => <li key={p}>{p}</li>)}
            </ul>
          </section>
        ))}
        <p className="text-[11px] text-muted-foreground">
          Terms version {version}.
          {fullTermsUrl && (
            <> Read the <a href={fullTermsUrl} target="_blank" rel="noopener noreferrer" className="underline">full terms</a>.</>
          )}
        </p>
      </div>
      <div className="flex items-start gap-2">
        <Checkbox id={id} checked={agreed} onCheckedChange={(v) => onAgreedChange(v === true)} className="mt-0.5" />
        <label htmlFor={id} className="text-sm text-foreground">{agreeLabel}</label>
      </div>
    </div>
  );
};

export default PartnerTermsPanel;
