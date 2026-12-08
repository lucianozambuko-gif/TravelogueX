import { useState, useMemo } from "react";
import * as React from "react";
import * as ReactDOM from "react-dom";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { ChevronDown, Activity, Copy, AlertTriangle, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type PackageEntry = { name: string; version: string };

// Statically known versions from package.json so we don't need a runtime
// `require` of arbitrary packages (which Vite/ESM forbids).
const KNOWN_PACKAGES: PackageEntry[] = [
  { name: "react", version: "^18.3.1" },
  { name: "react-dom", version: "^18.3.1" },
  { name: "react-router-dom", version: "^6.30.1" },
  { name: "@tanstack/react-query", version: "^5.83.0" },
  { name: "@supabase/supabase-js", version: "^2.95.3" },
  { name: "vite", version: "^5.4.19 (dev)" },
  { name: "@vitejs/plugin-react", version: "^4.3.0 (dev)" },
  { name: "typescript", version: "^5.8.3 (dev)" },
];

interface DependencyDiagnosticsProps {
  /** Show even in production builds. Defaults to dev-only. */
  alwaysShow?: boolean;
}

const DependencyDiagnostics = ({ alwaysShow = false }: DependencyDiagnosticsProps) => {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();

  const diagnostics = useMemo(() => {
    const reactVersion = (React as unknown as { version?: string }).version ?? "unknown";
    const reactDomVersion = (ReactDOM as unknown as { version?: string }).version ?? "unknown";
    const dispatcherOk =
      typeof React.useEffect === "function" && typeof React.useState === "function";
    const versionsMatch = reactVersion === reactDomVersion;

    return {
      reactVersion,
      reactDomVersion,
      dispatcherOk,
      versionsMatch,
      userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "n/a",
      mode: import.meta.env.MODE,
      url: typeof window !== "undefined" ? window.location.href : "n/a",
    };
  }, []);

  // Hide outside of dev unless explicitly requested.
  if (!alwaysShow && !import.meta.env.DEV) return null;


  const hasIssue = !diagnostics.dispatcherOk || !diagnostics.versionsMatch;

  const copyReport = async () => {
    const report = [
      "TravelogueX — Dependency Diagnostics",
      `Time: ${new Date().toISOString()}`,
      `Mode: ${diagnostics.mode}`,
      `URL: ${diagnostics.url}`,
      `React: ${diagnostics.reactVersion}`,
      `ReactDOM: ${diagnostics.reactDomVersion}`,
      `Versions match: ${diagnostics.versionsMatch ? "yes" : "NO (duplicate React?)"}`,
      `Dispatcher OK: ${diagnostics.dispatcherOk ? "yes" : "NO"}`,
      "",
      "Declared packages (from package.json):",
      ...KNOWN_PACKAGES.map((p) => `  - ${p.name}@${p.version}`),
      "",
      `User agent: ${diagnostics.userAgent}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(report);
      toast({ title: "Diagnostics copied to clipboard" });
    } catch {
      toast({ title: "Couldn't copy", description: "Select the text manually." });
    }
  };

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="w-full max-w-sm">
      <div className="bg-card/60 border border-border/60 rounded-lg overflow-hidden">
        <CollapsibleTrigger className="w-full flex items-center justify-between gap-2 px-4 py-3 text-left hover:bg-muted/40 transition-colors group">
          <div className="flex items-center gap-2 min-w-0">
            {hasIssue ? (
              <AlertTriangle className="h-4 w-4 text-destructive shrink-0" />
            ) : (
              <Activity className="h-4 w-4 text-accent shrink-0" />
            )}
            <span className="text-xs font-body font-medium text-foreground truncate">
              Diagnostics {hasIssue ? "(issues detected)" : `· React ${diagnostics.reactVersion}`}
            </span>
          </div>
          <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0 transition-transform group-data-[state=open]:rotate-180" />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="px-4 pb-4 pt-1 space-y-3 text-xs font-body">
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-muted-foreground">
              <dt>Mode</dt>
              <dd className="font-mono text-foreground">{diagnostics.mode}</dd>
              <dt>React</dt>
              <dd className="font-mono text-foreground">{diagnostics.reactVersion}</dd>
              <dt>ReactDOM</dt>
              <dd className="font-mono text-foreground">{diagnostics.reactDomVersion}</dd>
              <dt>Versions match</dt>
              <dd
                className={`font-mono inline-flex items-center gap-1 ${
                  diagnostics.versionsMatch ? "text-accent" : "text-destructive"
                }`}
              >
                {diagnostics.versionsMatch ? (
                  <>
                    <CheckCircle2 className="h-3 w-3" /> yes
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-3 w-3" /> no — possible duplicate React
                  </>
                )}
              </dd>
              <dt>Dispatcher</dt>
              <dd
                className={`font-mono ${
                  diagnostics.dispatcherOk ? "text-accent" : "text-destructive"
                }`}
              >
                {diagnostics.dispatcherOk ? "ready" : "null — hooks broken"}
              </dd>
            </dl>

            <div>
              <p className="text-muted-foreground mb-1.5">Declared packages:</p>
              <ul className="space-y-0.5 max-h-40 overflow-y-auto pr-1">
                {KNOWN_PACKAGES.map((p) => (
                  <li
                    key={p.name}
                    className="flex justify-between gap-2 font-mono text-[11px]"
                  >
                    <span className="text-foreground truncate">{p.name}</span>
                    <span className="text-muted-foreground shrink-0">{p.version}</span>
                  </li>
                ))}
              </ul>
            </div>

            {hasIssue && (
              <p className="text-[11px] text-destructive leading-relaxed">
                If hooks are failing, clear Vite's cache:{" "}
                <code className="font-mono">rm -rf node_modules/.vite</code> and refresh.
              </p>
            )}

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={copyReport}
              className="h-7 px-2 text-[11px] text-muted-foreground hover:text-foreground w-full justify-center"
            >
              <Copy className="h-3 w-3 mr-1" />
              Copy diagnostics report
            </Button>
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
};

export default DependencyDiagnostics;
