import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Loader2, CheckCircle2, XCircle, AlertTriangle, RotateCw, Globe, Plus, Trash2 } from "lucide-react";
import { loadHealthSettings, readHealthSettingsSync } from "@/lib/healthSettings";

/**
 * Routes we care about for SPA-fallback verification.
 *
 * The seed list comes from the admin-configurable Health monitor settings
 * (Diagnostics → Health monitor configuration). A sanity-check route is
 * appended so the verifier confirms the SPA fallback also serves unknown
 * paths.
 */
const SANITY_ROUTE = "/this-route-does-not-exist-xyz";

interface RouteHostingCheckProps {
  /** Bumping this value forces a settings reload from the database. */
  settingsVersion?: number;
}

type ProbeStatus = "pending" | "ok" | "missing-fallback" | "wrong-content" | "blocked" | "error";

interface ProbeResult {
  route: string;
  status: ProbeStatus;
  httpStatus: number | null;
  finalUrl: string | null;
  message: string;
}

interface DomainResult {
  origin: string;
  results: ProbeResult[];
  running: boolean;
  startedAt: number | null;
  finishedAt: number | null;
  /** True if we couldn't even reach the origin (e.g., CORS-blocked HEAD on root). */
  unreachable?: boolean;
}

const STATUS_META: Record<ProbeStatus, { label: string; tone: string; icon: typeof CheckCircle2 }> = {
  pending: { label: "Checking…", tone: "bg-muted text-muted-foreground", icon: Loader2 },
  ok: { label: "OK — SPA fallback works", tone: "bg-emerald-500/15 text-emerald-500 border-emerald-500/30", icon: CheckCircle2 },
  "missing-fallback": {
    label: "404 — no SPA fallback",
    tone: "bg-destructive/15 text-destructive border-destructive/30",
    icon: XCircle,
  },
  "wrong-content": {
    label: "200 but not the app",
    tone: "bg-amber-500/15 text-amber-500 border-amber-500/30",
    icon: AlertTriangle,
  },
  blocked: {
    label: "Blocked by CORS — inconclusive",
    tone: "bg-amber-500/15 text-amber-500 border-amber-500/30",
    icon: AlertTriangle,
  },
  error: { label: "Network error", tone: "bg-destructive/15 text-destructive border-destructive/30", icon: XCircle },
};

/**
 * Probe a single route on a single origin. We use `fetch` with mode "cors" so
 * that:
 *  - Same-origin requests return real status codes and body.
 *  - Cross-origin requests will succeed if the host sets `Access-Control-Allow-Origin`,
 *    otherwise the browser throws and we report "blocked" (inconclusive).
 *
 * For same-origin we read the body and check for an HTML shell marker so we
 * can distinguish a real SPA fallback from a 200-but-wrong-content response
 * (e.g. a server-rendered "Coming soon" placeholder).
 */
async function probeRoute(origin: string, route: string): Promise<ProbeResult> {
  const url = new URL(route, origin).toString();
  const sameOrigin = origin.replace(/\/$/, "") === window.location.origin;

  try {
    const res = await fetch(url, {
      method: "GET",
      // Force a fresh request — some hosts cache 404 responses.
      cache: "no-store",
      redirect: "follow",
      // Don't send credentials cross-origin to avoid auth side-effects.
      credentials: sameOrigin ? "same-origin" : "omit",
    });

    if (res.status === 404) {
      return {
        route,
        status: "missing-fallback",
        httpStatus: 404,
        finalUrl: res.url,
        message: "Server returned 404 instead of falling back to index.html.",
      };
    }

    if (res.status >= 500) {
      return {
        route,
        status: "error",
        httpStatus: res.status,
        finalUrl: res.url,
        message: `Server error ${res.status}.`,
      };
    }

    if (!res.ok) {
      return {
        route,
        status: "error",
        httpStatus: res.status,
        finalUrl: res.url,
        message: `Unexpected HTTP ${res.status}.`,
      };
    }

    // Same-origin → we can read the body and confirm we got the React app shell.
    if (sameOrigin) {
      const text = await res.text();
      const looksLikeAppShell =
        text.includes('<div id="root"') ||
        text.includes("/src/main.tsx") ||
        text.includes("TravelogueX");
      if (!looksLikeAppShell) {
        return {
          route,
          status: "wrong-content",
          httpStatus: res.status,
          finalUrl: res.url,
          message: "Got 200 but the response doesn't look like the app's index.html.",
        };
      }
    }

    return {
      route,
      status: "ok",
      httpStatus: res.status,
      finalUrl: res.url,
      message: sameOrigin
        ? "Returned the React app shell."
        : "Returned 2xx (cross-origin body not inspected).",
    };
  } catch (err: any) {
    // Most cross-origin failures end up here as a generic TypeError from the
    // browser. We can't distinguish a real network failure from a CORS block,
    // so report it as "blocked / inconclusive" for cross-origin probes and as
    // a real error for same-origin.
    return {
      route,
      status: sameOrigin ? "error" : "blocked",
      httpStatus: null,
      finalUrl: null,
      message: sameOrigin
        ? `Fetch failed: ${err?.message ?? "unknown error"}`
        : "Browser blocked the response (likely CORS). Open the URL in a new tab to verify manually.",
    };
  }
}

const RouteHostingCheck = ({ settingsVersion = 0 }: RouteHostingCheckProps = {}) => {
  // The currently-loaded origin always belongs in the list of candidates.
  const currentOrigin = typeof window !== "undefined" ? window.location.origin : "";

  // Seed synchronously from cache/defaults so the UI renders immediately,
  // then refresh from the database (admin RLS) on mount and whenever
  // settingsVersion bumps.
  const seed = readHealthSettingsSync();
  const [origins, setOrigins] = useState<string[]>(() => {
    const set = new Set<string>(seed.origins);
    if (currentOrigin) set.add(currentOrigin);
    return Array.from(set);
  });
  const [routes, setRoutes] = useState<string[]>(() => {
    const set = new Set<string>(seed.routes);
    set.add(SANITY_ROUTE);
    return Array.from(set);
  });
  const [newOrigin, setNewOrigin] = useState("");
  const [newRoute, setNewRoute] = useState("");
  const [results, setResults] = useState<Record<string, DomainResult>>({});
  const [running, setRunning] = useState(false);

  // Refresh from admin-configured settings.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const fresh = await loadHealthSettings();
      if (cancelled) return;
      const oSet = new Set<string>(fresh.origins);
      if (currentOrigin) oSet.add(currentOrigin);
      setOrigins(Array.from(oSet));
      const rSet = new Set<string>(fresh.routes);
      rSet.add(SANITY_ROUTE);
      setRoutes(Array.from(rSet));
    })();
    return () => {
      cancelled = true;
    };
  }, [settingsVersion, currentOrigin]);

  // Reset stale results whenever origins change so the UI never claims a
  // domain is healthy after the user removed and re-added it.
  useEffect(() => {
    setResults((prev) => {
      const next: typeof prev = {};
      for (const o of origins) if (prev[o]) next[o] = prev[o];
      return next;
    });
  }, [origins]);

  const addOrigin = () => {
    const trimmed = newOrigin.trim();
    if (!trimmed) return;
    let parsed: string;
    try {
      parsed = new URL(trimmed).origin;
    } catch {
      try {
        parsed = new URL(`https://${trimmed}`).origin;
      } catch {
        return;
      }
    }
    if (origins.includes(parsed)) return;
    setOrigins([...origins, parsed]);
    setNewOrigin("");
  };

  const removeOrigin = (origin: string) => {
    setOrigins(origins.filter((o) => o !== origin));
  };

  const addRoute = () => {
    const trimmed = newRoute.trim();
    if (!trimmed) return;
    const normalized = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
    if (routes.includes(normalized)) return;
    setRoutes([...routes, normalized]);
    setNewRoute("");
  };

  const removeRoute = (route: string) => {
    setRoutes(routes.filter((r) => r !== route));
  };

  const runChecks = async () => {
    if (running || origins.length === 0 || routes.length === 0) return;
    setRunning(true);

    // Initialise pending state for every (origin, route) so the UI shows
    // spinners immediately rather than going blank.
    setResults((prev) => {
      const next = { ...prev };
      for (const origin of origins) {
        next[origin] = {
          origin,
          running: true,
          startedAt: Date.now(),
          finishedAt: null,
          results: routes.map((route) => ({
            route,
            status: "pending",
            httpStatus: null,
            finalUrl: null,
            message: "",
          })),
        };
      }
      return next;
    });

    // Run domains in parallel; routes within a domain also in parallel.
    await Promise.all(
      origins.map(async (origin) => {
        const probes = await Promise.all(routes.map((route) => probeRoute(origin, route)));
        // If every probe is "blocked", the host is unreachable from the
        // browser (CORS-locked across the board). Surface that explicitly.
        const allBlocked = probes.every((p) => p.status === "blocked");
        setResults((prev) => ({
          ...prev,
          [origin]: {
            origin,
            running: false,
            startedAt: prev[origin]?.startedAt ?? Date.now(),
            finishedAt: Date.now(),
            results: probes,
            unreachable: allBlocked,
          },
        }));
      }),
    );

    setRunning(false);
  };

  const summary = useMemo(() => {
    const failing: { origin: string; route: string }[] = [];
    const inconclusive: string[] = [];
    let totalRoutes = 0;
    let okCount = 0;
    for (const origin of Object.keys(results)) {
      const dr = results[origin];
      if (!dr || dr.running) continue;
      if (dr.unreachable) inconclusive.push(origin);
      for (const r of dr.results) {
        totalRoutes += 1;
        if (r.status === "ok") okCount += 1;
        if (r.status === "missing-fallback" || r.status === "wrong-content") {
          failing.push({ origin, route: r.route });
        }
      }
    }
    return { failing, inconclusive, totalRoutes, okCount };
  }, [results]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Globe className="h-4 w-4 text-primary" />
            Verify route hosting (SPA fallback)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <p className="text-sm text-muted-foreground">
            Probes each domain below to confirm that deep links (like{" "}
            <code className="text-xs bg-muted px-1 py-0.5 rounded">/reset-password</code>) return the React app
            instead of a server 404. Cross-origin checks may be inconclusive if the target host doesn't allow
            CORS — in that case, open the URL in a new tab to verify manually.
          </p>

          {/* Origins editor */}
          <div className="space-y-2">
            <Label className="text-xs uppercase tracking-wide text-muted-foreground">Domains to test</Label>
            <div className="space-y-2">
              {origins.map((origin) => (
                <div
                  key={origin}
                  className="flex items-center justify-between gap-2 rounded-md border border-border bg-card px-3 py-2"
                >
                  <span className="text-sm font-mono break-all">{origin}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2"
                    onClick={() => removeOrigin(origin)}
                    aria-label={`Remove ${origin}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                value={newOrigin}
                onChange={(e) => setNewOrigin(e.target.value)}
                placeholder="https://your-domain.com"
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addOrigin())}
                className="flex-1"
              />
              <Button type="button" variant="outline" onClick={addOrigin} className="shrink-0">
                <Plus className="h-4 w-4 mr-1" />
                Add
              </Button>
            </div>
          </div>

          {/* Routes editor */}
          <div className="space-y-2">
            <Label className="text-xs uppercase tracking-wide text-muted-foreground">Routes to probe</Label>
            <div className="flex flex-wrap gap-1.5">
              {routes.map((route) => (
                <Badge
                  key={route}
                  variant="secondary"
                  className="font-mono text-xs gap-1 pl-2 pr-1 py-1"
                >
                  {route}
                  <button
                    type="button"
                    onClick={() => removeRoute(route)}
                    className="ml-0.5 hover:bg-background/50 rounded-sm h-4 w-4 inline-flex items-center justify-center"
                    aria-label={`Remove ${route}`}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                value={newRoute}
                onChange={(e) => setNewRoute(e.target.value)}
                placeholder="/some-route"
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addRoute())}
                className="flex-1"
              />
              <Button type="button" variant="outline" onClick={addRoute} className="shrink-0">
                <Plus className="h-4 w-4 mr-1" />
                Add
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button onClick={runChecks} disabled={running || origins.length === 0 || routes.length === 0}>
              {running ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Running checks…
                </>
              ) : (
                <>
                  <RotateCw className="h-4 w-4 mr-2" />
                  Run verification
                </>
              )}
            </Button>
            {!running && summary.totalRoutes > 0 && (
              <span className="text-xs text-muted-foreground">
                {summary.okCount} / {summary.totalRoutes} routes returned the app shell.
              </span>
            )}
          </div>

          {/* Top-level summary banner */}
          {!running && summary.failing.length > 0 && (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3">
              <div className="flex items-start gap-2">
                <XCircle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                <div className="text-sm">
                  <p className="font-semibold text-destructive">SPA fallback missing on {summary.failing.length} route(s).</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    These deep links are returning 404 from the host instead of serving <code className="bg-background/50 px-1 rounded">index.html</code>.
                    Add <code className="bg-background/50 px-1 rounded">try_files $uri $uri/ /index.html;</code> (nginx) or an{" "}
                    <code className="bg-background/50 px-1 rounded">.htaccess</code> rewrite (Apache) on the affected host —
                    or move the domain to Lovable hosting (<code className="bg-background/50 px-1 rounded">185.158.133.1</code>),
                    which provides SPA fallback automatically.
                  </p>
                </div>
              </div>
            </div>
          )}
          {!running && summary.totalRoutes > 0 && summary.failing.length === 0 && summary.inconclusive.length === 0 && (
            <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                <p className="text-sm font-semibold text-emerald-500">
                  All checked routes returned the app shell. SPA fallback is working.
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Per-domain results */}
      {origins.map((origin) => {
        const dr = results[origin];
        return (
          <Card key={origin}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-mono break-all">{origin}</CardTitle>
              {dr?.unreachable && (
                <p className="text-xs text-amber-500 flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  All probes were blocked by CORS — verify deep links manually in a new browser tab.
                </p>
              )}
            </CardHeader>
            <CardContent>
              {!dr ? (
                <p className="text-xs text-muted-foreground">Not yet checked.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {dr.results.map((r) => {
                    const meta = STATUS_META[r.status];
                    const Icon = meta.icon;
                    return (
                      <li key={r.route} className="py-2 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-mono truncate">{r.route}</p>
                          {r.message && (
                            <p className="text-xs text-muted-foreground mt-0.5">{r.message}</p>
                          )}
                        </div>
                        <Badge
                          variant="outline"
                          className={`shrink-0 gap-1 font-normal ${meta.tone}`}
                        >
                          <Icon
                            className={`h-3 w-3 ${r.status === "pending" ? "animate-spin" : ""}`}
                          />
                          {meta.label}
                          {r.httpStatus !== null && r.status !== "pending" && (
                            <span className="ml-1 opacity-70">· {r.httpStatus}</span>
                          )}
                        </Badge>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};

export default RouteHostingCheck;
