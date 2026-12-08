import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface Props {
  from: string;
  to: string;
  onFromChange: (v: string) => void;
  onToChange: (v: string) => void;
  onExport: () => void;
  disabled?: boolean;
  exportLabel?: string;
  countLabel?: string;
}

/**
 * Compact date range + Export CSV control bar shared by wallet/withdrawal/ledger views.
 */
const DateRangeExport = ({
  from,
  to,
  onFromChange,
  onToChange,
  onExport,
  disabled,
  exportLabel = "Export CSV",
  countLabel,
}: Props) => (
  <div className="flex flex-wrap items-end gap-2 px-3 py-2 bg-muted/30 border-b border-border">
    <div className="space-y-0.5">
      <Label className="text-[10px] text-muted-foreground uppercase tracking-wide">From</Label>
      <Input
        type="date"
        value={from}
        onChange={(e) => onFromChange(e.target.value)}
        className="h-8 text-xs w-[140px]"
      />
    </div>
    <div className="space-y-0.5">
      <Label className="text-[10px] text-muted-foreground uppercase tracking-wide">To</Label>
      <Input
        type="date"
        value={to}
        onChange={(e) => onToChange(e.target.value)}
        className="h-8 text-xs w-[140px]"
      />
    </div>
    {(from || to) && (
      <Button
        size="sm"
        variant="ghost"
        className="h-8 text-[11px]"
        onClick={() => { onFromChange(""); onToChange(""); }}
      >
        Clear
      </Button>
    )}
    <div className="ml-auto flex items-center gap-2">
      {countLabel && (
        <span className="text-[11px] text-muted-foreground font-body">{countLabel}</span>
      )}
      <Button
        size="sm"
        variant="outline"
        className="h-8 text-[11px] gap-1.5"
        disabled={disabled}
        onClick={onExport}
      >
        <Download className="h-3 w-3" /> {exportLabel}
      </Button>
    </div>
  </div>
);

export default DateRangeExport;
