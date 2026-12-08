import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Activity, CheckCircle2, XCircle, AlertTriangle, RotateCw, Loader2 } from "lucide-react";
import { loadHealthSettings, type HealthSettings } from "@/lib/healthSettings";

type Status = "ok" | "broken" | "blocked" | "error";

interface RouteResult {
  route: string;
  status: Status;
  httpStatus: number | null;
}

interface OriginResult {
  origin: string;
  results: RouteResult[];
  ranAt: number;
}

const REFRESH_MS = 60_000;

async function probe(origin: string, route: string): Promise<RouteResult> {
  const url = new URL(route, origin).toString();
  const sameOrigin = origin.replace(/\/$/, "") === window.location.origin;
  try {
    const res = await fetch(url, {
      method: "GET",
      cache: "no-store",
      redirect: "follow",
      credentials: sameOrigin ? "same-origin" : "omit",
    });
    if (res.status === 404) {
      return { route, status: "broken", httpStatus: 404 };
    }
    if (res.status >= 500 || !res.ok) {
      return { route, status: "error", httpStatus: res.status };
    }
    return { route, status: "ok", httpStatus: res.status };
  } catch {
    return { route, status: sameOrigin ? "error" : "blocked", httpStatus: null };
  }
}

interface Props {
  /** Bumping this value forces a settings reload + re-probe. */
  settingsVersion?: number;
}

const HealthWidget = ({ settingsVersion = 0 }: Props) => {
  const [settings, setSettings] = useState<HealthSettings | null>(null);
  const [running, setRunning] = useState(false);
  const [byOrigin, setByOrigin] = useState<Record<string, OriginResult>>({});
  const timerRef = useRef<number | null>(null);

  // Load settings (and refresh whenever the parent bumps settingsVersion).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const s = await loadHealthSettings();
      if (!cancelled) setSettings(s);
    })();
    return () => {
      cancelled = true;
    };
  }, [settingsVersion]);

  const runChecks = useCallback(async () => {
    if (!settings || running) return;
    setRunning(true);
    const next: Record<string, OriginResult> = {};
    await Promise.all(
      settings.origins.map(async (origin) => {
        const results = await Promise.all(settings.routes.map((r) => probe(origin, r)));
        next[origin] = { origin, results, ranAt: Date.now() };
      }),
    );
    setByOrigin(next);
    setRunning(false);
  }, [settings, running]);

  // Auto-run on mount/settings change + every 60s + on window focus.
  useEffect(() => {
    if (!settings) return;
    runChecks();
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(runChecks, REFRESH_MS);
    const onFocus = () => runChecks();
    window.addEventListener("focus", onFocus);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      window.removeEventListener("focus", onFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings]);

  const summary = useMemo(() => {
    let broken = 0;
    let ok = 0;
    let blocked = 0;
    let errored = 0;
    const brokenList: { origin: string; route: string }[] = [];
    for (const origin of Object.keys(byOrigin)) {
      for (const r of byOrigin[origin].results) {
        if (r.status === "ok") ok++;
        else if (r.status === "broken") {
          broken++;
          brokenList.push({ origin, route: r.route });
        } else if (r.status === "blocked") blocked++;
        else errored++;
      }
    }
    return { ok, broken, blocked, errored, brokenList };
  }, [byOrigin]);

  const overall: Status =
    summary.broken > 0
      ? "broken"
      : summary.errored > 0
        ? "error"
        : summary.blocked > 0 && summary.ok === 0
          ? "blocked"
          : "ok";

  const overallMeta: Record<Status, { label: string; tone: string; Icon: typeof CheckCircle2 }> = {
    ok: {
      label: "All endpoints reachable",
      tone: "bg-emerald-500/15 text-emerald-500 border-emerald-500/30",
      Icon: CheckCircle2,
    },
    broken: {
      label: `${summary.broken} deep link(s) returning 404`,
      tone: "bg-destructive/15 text-destructive border-destructive/30",
      Icon: XCircle,
    },
    blocked: {
      label: "All probes blocked by CORS — inconclusive",
      tone: "bg-amber-500/15 text-amber-500 border-amber-500/30",
      Icon: AlertTriangle,
    },
    error: {
      label: `${summary.errored} endpoint(s) returned errors`,
      tone: "bg-amber-500/15 text-amber-500 border-amber-500/30",
      Icon: AlertTriangle,
    },
  };

  const meta = overallMeta[overall];
  const Icon = meta.Icon;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-base">
          <span className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" />
            Auth endpoint health
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={runChecks}
            disabled={running || !settings}
            className="h-7 px-2"
          >
            {running ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RotateCw className="h-3.5 w-3.5" />
            )}
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {!settings ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading settings…
          </div>
        ) : settings.origins.length === 0 || settings.routes.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Add at least one domain and one route in Diagnostics → Health monitor configuration.
          </p>
        ) : (
          <>
            <div className={`rounded-md border p-3 flex items-start gap-2 ${meta.tone}`}>
              <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${running ? "animate-pulse" : ""}`} />
              <div className="text-sm">
                <p className="font-semibold">{meta.label}</p>
                {summary.brokenList.length > 0 && (
                  <ul className="text-xs mt-1 space-y-0.5 opacity-90">
                    {summary.brokenList.slice(0, 4).map((b) => (
                      <li key={`${b.origin}${b.route}`} className="font-mono break-all">
                        {b.origin}
                        {b.route} → 404
                      </li>
                    ))}
                    {summary.brokenList.length > 4 && (
                      <li className="opacity-70">+{summary.brokenList.length - 4} more…</li>
                    )}
                  </ul>
                )}
                {overall === "broken" && (
                  <p className="text-xs mt-1.5 opacity-90">
                    Add SPA fallback (<code className="bg-background/40 px-1 rounded">try_files</code> /{" "}
                    <code className="bg-background/40 px-1 rounded">.htaccess</code>) on the affected
                    host, or host the domain on Vercel, which rewrites every path to index.html.
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              {settings.origins.map((origin) => {
                const result = byOrigin[origin];
                return (
                  <div key={origin} className="rounded-md border border-border bg-card/50 p-2">
                    <p className="text-xs font-mono break-all text-muted-foreground mb-1.5">
                      {origin}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {!result ? (
                        <Badge variant="outline" className="text-xs gap-1">
                          <Loader2 className="h-3 w-3 animate-spin" /> probing…
                        </Badge>
                      ) : (
                        result.results.map((r) => {
                          const tone =
                            r.status === "ok"
                              ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/30"
                              : r.status === "broken"
                                ? "bg-destructive/10 text-destructive border-destructive/30"
                                : "bg-amber-500/10 text-amber-500 border-amber-500/30";
                          return (
                            <Badge
                              key={r.route}
                              variant="outline"
                              className={`text-xs font-mono gap-1 ${tone}`}
                              title={`${r.status}${r.httpStatus ? ` · ${r.httpStatus}` : ""}`}
                            >
                              {r.route}
                            </Badge>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};

export default HealthWidget;
