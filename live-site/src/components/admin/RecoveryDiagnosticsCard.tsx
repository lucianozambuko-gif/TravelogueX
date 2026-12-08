import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Activity,
  CheckCircle2,
  XCircle,
  Info,
  Copy,
  RefreshCw,
  Trash2,
  ExternalLink,
  ShieldCheck,
  PlayCircle,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { PASSWORD_RESET_REDIRECT_URL } from "@/lib/authConfig";
import {
  loadHealthSettings,
  LOVABLE_FALLBACK_ORIGIN,
  type HealthSettings,
} from "@/lib/healthSettings";
import {
  classifyOutcome,
  clearRecentResetPasswordEvents,
  readRecentResetPasswordEvents,
  type RecoveryAttemptStatus,
  type ResetPasswordEvent,
} from "@/lib/resetPasswordTracking";
import { runResetPasswordOriginProbes } from "@/lib/resetPasswordProbe";

const STATUS_STYLES: Record<RecoveryAttemptStatus, { label: string; className: string; Icon: typeof CheckCircle2 }> = {
  pass: {
    label: "Pass",
    className: "bg-accent/10 text-accent border-accent/30",
    Icon: CheckCircle2,
  },
  fail: {
    label: "Fail",
    className: "bg-destructive/10 text-destructive border-destructive/30",
    Icon: XCircle,
  },
  info: {
    label: "Info",
    className: "bg-muted text-muted-foreground border-border",
    Icon: Info,
  },
};

const formatTimestamp = (iso: string): string => {
  try {
    const d = new Date(iso);
    return d.toLocaleString();
  } catch {
    return iso;
  }
};

const RecoveryDiagnosticsCard = () => {
  const [events, setEvents] = useState<ResetPasswordEvent[]>([]);
  const [settings, setSettings] = useState<HealthSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [probing, setProbing] = useState(false);

  const refresh = useCallback(async () => {
    setEvents(readRecentResetPasswordEvents());
    setLoading(true);
    try {
      const next = await loadHealthSettings();
      setSettings(next);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    // Also refresh whenever a fresh recovery event is dispatched while
    // the admin tab is open.
    const onEvent = () => setEvents(readRecentResetPasswordEvents());
    window.addEventListener("reset-password:event", onEvent as EventListener);
    return () => {
      window.removeEventListener("reset-password:event", onEvent as EventListener);
    };
  }, [refresh]);

  const copy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast({ title: `${label} copied`, description: value });
    } catch {
      toast({ title: "Copy failed", description: value, variant: "destructive" });
    }
  };

  const handleClear = () => {
    clearRecentResetPasswordEvents();
    setEvents([]);
    toast({ title: "Recent recovery attempts cleared" });
  };

  const handleRunProbes = async () => {
    const origins = settings?.origins ?? [];
    if (origins.length === 0) {
      toast({
        title: "No origins to test",
        description: "Add at least one origin under Diagnostics → Health monitor.",
        variant: "destructive",
      });
      return;
    }
    setProbing(true);
    try {
      const { passCount, failCount } = await runResetPasswordOriginProbes(origins);
      // Refresh from storage so the new probe events render immediately.
      setEvents(readRecentResetPasswordEvents());
      toast({
        title: "Reset-password tests complete",
        description: `${passCount} passed, ${failCount} failed across ${origins.length} origin${origins.length === 1 ? "" : "s"}.`,
        variant: failCount > 0 ? "destructive" : "default",
      });
    } catch (err) {
      toast({
        title: "Probe run failed",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setProbing(false);
    }
  };

  const passCount = events.filter((e) => classifyOutcome(e.outcome) === "pass").length;
  const failCount = events.filter((e) => classifyOutcome(e.outcome) === "fail").length;

  const redirectOrigin = (() => {
    try {
      return new URL(PASSWORD_RESET_REDIRECT_URL).origin;
    } catch {
      return null;
    }
  })();

  const redirectOriginConfigured =
    redirectOrigin && settings?.origins?.some((o) => o.replace(/\/$/, "") === redirectOrigin.replace(/\/$/, ""));

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4 text-accent" />
              Recovery diagnostics
            </CardTitle>
            <p className="text-xs text-muted-foreground font-body mt-1">
              Current redirect target, allowed monitor origins, and the most recent password
              recovery attempts captured on this device.
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button
              variant="default"
              size="sm"
              onClick={handleRunProbes}
              disabled={probing || loading || !settings || settings.origins.length === 0}
            >
              <PlayCircle className={`h-3.5 w-3.5 mr-1.5 ${probing ? "animate-pulse" : ""}`} />
              {probing ? "Running…" : "Run /reset-password tests now"}
            </Button>
            <Button variant="outline" size="sm" onClick={refresh} disabled={loading}>
              <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleClear}
              disabled={events.length === 0}
            >
              <Trash2 className="h-3.5 w-3.5 mr-1.5" />
              Clear log
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Redirect target + Allowed origins ----------------------------- */}
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-md border border-border bg-muted/30 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium font-body text-foreground">
                Reset-password redirect target
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 px-2"
                onClick={() => copy("Redirect URL", PASSWORD_RESET_REDIRECT_URL)}
                aria-label="Copy redirect URL"
              >
                <Copy className="h-3 w-3" />
              </Button>
            </div>
            <code className="block text-xs font-mono text-foreground break-all">
              {PASSWORD_RESET_REDIRECT_URL}
            </code>
            <p className="text-[11px] text-muted-foreground font-body">
              Used by every <code className="font-mono">resetPasswordForEmail()</code> call. Must
              also be allow-listed under Cloud → Auth → URL Configuration.
            </p>
          </div>

          <div className="rounded-md border border-border bg-muted/30 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium font-body text-foreground">
                Lovable fallback origin
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 px-2"
                onClick={() => copy("Fallback origin", LOVABLE_FALLBACK_ORIGIN)}
                aria-label="Copy fallback origin"
              >
                <Copy className="h-3 w-3" />
              </Button>
            </div>
            <code className="block text-xs font-mono text-foreground break-all">
              {LOVABLE_FALLBACK_ORIGIN}
            </code>
            <p className="text-[11px] text-muted-foreground font-body">
              Used by <code className="font-mono">enforceDomainFallback()</code> when the custom
              domain returns 404 for <code className="font-mono">/reset-password</code>.
            </p>
          </div>
        </div>

        {/* Monitored origins from health settings ----------------------- */}
        <div className="rounded-md border border-border bg-card p-3 space-y-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-3.5 w-3.5 text-accent" />
            <span className="text-xs font-medium font-body text-foreground">
              Monitored origins (Health settings)
            </span>
          </div>
          {loading && !settings ? (
            <p className="text-xs text-muted-foreground font-body">Loading…</p>
          ) : settings && settings.origins.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {settings.origins.map((o) => (
                <li key={o}>
                  <Badge variant="outline" className="font-mono text-[11px] gap-1">
                    {o}
                    <a
                      href={`${o}/reset-password`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-muted-foreground hover:text-foreground"
                      aria-label={`Open ${o}/reset-password in a new tab`}
                    >
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground font-body">No origins configured.</p>
          )}
          {redirectOrigin && !redirectOriginConfigured && (
            <Alert variant="destructive" className="mt-2">
              <AlertDescription className="text-xs font-body">
                The redirect target origin{" "}
                <code className="font-mono">{redirectOrigin}</code> is not in the monitored
                origins list — Health alerts won't notice if it breaks. Add it under
                Diagnostics → Health monitor.
              </AlertDescription>
            </Alert>
          )}
        </div>

        {/* Recent attempts --------------------------------------------- */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-medium font-body text-foreground">
              Recent recovery attempts
            </span>
            <div className="flex gap-1.5">
              <Badge variant="outline" className="text-[10px] gap-1 border-accent/30 text-accent">
                <CheckCircle2 className="h-3 w-3" />
                {passCount} pass
              </Badge>
              <Badge
                variant="outline"
                className="text-[10px] gap-1 border-destructive/30 text-destructive"
              >
                <XCircle className="h-3 w-3" />
                {failCount} fail
              </Badge>
            </div>
          </div>

          {events.length === 0 ? (
            <p className="text-xs text-muted-foreground font-body italic py-3">
              No recovery attempts captured yet on this device. Trigger a password reset to
              populate this log.
            </p>
          ) : (
            <ul className="space-y-1.5 max-h-[420px] overflow-y-auto pr-1">
              {events.map((event, idx) => {
                const status = classifyOutcome(event.outcome);
                const style = STATUS_STYLES[status];
                const Icon = style.Icon;
                const supportId = event.supportId;
                const contextEntries = event.context
                  ? Object.entries(event.context).filter(([, v]) => v !== undefined && v !== null)
                  : [];
                return (
                  <li
                    key={`${event.at}-${idx}`}
                    className="rounded border border-border bg-card/50 px-3 py-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 min-w-0">
                        <Badge variant="outline" className={`gap-1 text-[10px] ${style.className}`}>
                          <Icon className="h-3 w-3" />
                          {style.label}
                        </Badge>
                        <code className="font-mono text-foreground truncate">{event.outcome}</code>
                      </div>
                      <span className="text-[10px] text-muted-foreground font-body shrink-0">
                        {formatTimestamp(event.at)}
                      </span>
                    </div>
                    {(supportId || contextEntries.length > 0) && (
                      <div className="mt-1.5 pl-1 space-y-0.5 text-[11px] text-muted-foreground font-body">
                        {supportId && (
                          <div className="flex items-center gap-1.5">
                            <span>Support ID:</span>
                            <code className="font-mono text-foreground">{supportId}</code>
                            <button
                              onClick={() => copy("Support ID", supportId)}
                              className="text-muted-foreground hover:text-foreground"
                              aria-label="Copy support ID"
                            >
                              <Copy className="h-2.5 w-2.5" />
                            </button>
                          </div>
                        )}
                        {contextEntries.map(([k, v]) => (
                          <div key={k} className="truncate">
                            <span className="text-muted-foreground">{k}:</span>{" "}
                            <code className="font-mono text-foreground">
                              {typeof v === "string" ? v : JSON.stringify(v)}
                            </code>
                          </div>
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default RecoveryDiagnosticsCard;
