import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Loader2, Save, Plus, Trash2, Settings2, RotateCcw } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import {
  DEFAULT_ORIGINS,
  DEFAULT_ROUTES,
  loadHealthSettings,
  normalizeOrigins,
  normalizeRoutes,
  saveHealthSettings,
} from "@/lib/healthSettings";

interface Props {
  userId?: string | null;
  /** Called after a successful save so the parent can refresh dependent UI. */
  onSaved?: () => void;
}

const HealthSettingsCard = ({ userId, onSaved }: Props) => {
  const [origins, setOrigins] = useState<string[]>([]);
  const [routes, setRoutes] = useState<string[]>([]);
  const [newOrigin, setNewOrigin] = useState("");
  const [newRoute, setNewRoute] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const settings = await loadHealthSettings();
      if (cancelled) return;
      setOrigins(settings.origins);
      setRoutes(settings.routes);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const addOrigin = () => {
    const next = normalizeOrigins([...origins, newOrigin]);
    if (next.length === origins.length) {
      toast({ title: "Invalid or duplicate domain", variant: "destructive" });
      return;
    }
    setOrigins(next);
    setNewOrigin("");
  };

  const removeOrigin = (origin: string) => {
    setOrigins(origins.filter((o) => o !== origin));
  };

  const addRoute = () => {
    const next = normalizeRoutes([...routes, newRoute]);
    if (next.length === routes.length) {
      toast({ title: "Invalid or duplicate route", variant: "destructive" });
      return;
    }
    setRoutes(next);
    setNewRoute("");
  };

  const removeRoute = (route: string) => {
    setRoutes(routes.filter((r) => r !== route));
  };

  const resetDefaults = () => {
    setOrigins([...DEFAULT_ORIGINS]);
    setRoutes([...DEFAULT_ROUTES]);
  };

  const onSave = async () => {
    if (origins.length === 0 || routes.length === 0) {
      toast({
        title: "At least one domain and route required",
        variant: "destructive",
      });
      return;
    }
    setSaving(true);
    const ok = await saveHealthSettings({ origins, routes }, userId);
    setSaving(false);
    if (ok) {
      toast({ title: "Health monitor settings saved" });
      onSaved?.();
    } else {
      toast({ title: "Failed to save settings", variant: "destructive" });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Settings2 className="h-4 w-4 text-primary" />
          Health monitor configuration
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <p className="text-sm text-muted-foreground">
          Configure the public domains and critical auth paths that the Health widget and route
          verifier monitor. Changes apply immediately to all admin dashboards.
        </p>

        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading current settings…
          </div>
        ) : (
          <>
            {/* Origins */}
            <div className="space-y-2">
              <Label className="text-xs uppercase tracking-wide text-muted-foreground">
                Monitored public domains
              </Label>
              <div className="space-y-2">
                {origins.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic">No domains configured.</p>
                ) : (
                  origins.map((origin) => (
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
                  ))
                )}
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

            {/* Routes */}
            <div className="space-y-2">
              <Label className="text-xs uppercase tracking-wide text-muted-foreground">
                Critical auth & deep-link paths
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {routes.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic">No routes configured.</p>
                ) : (
                  routes.map((route) => (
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
                  ))
                )}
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

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <Button onClick={onSave} disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Saving…
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    Save settings
                  </>
                )}
              </Button>
              <Button type="button" variant="outline" onClick={resetDefaults} disabled={saving}>
                <RotateCcw className="h-4 w-4 mr-2" />
                Reset to defaults
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};

export default HealthSettingsCard;
