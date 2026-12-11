import { useState, useEffect } from "react";
import { Search, Eye, Trash2, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";
import { formatDay } from "@/lib/formatDay";

interface HistoryItem {
  id: string;
  search_type: string;
  search_query: string | null;
  filters: any;
  trip_id: string | null;
  trip_title: string | null;
  created_at: string;
}

const SearchHistoryTab = () => {
  const { user } = useAuth();
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      const { data } = await supabase
        .from("search_history")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      setHistory((data as any[]) ?? []);
      setLoading(false);
    };
    fetch();
  }, [user]);

  const handleDelete = async (id: string) => {
    await (supabase.from("search_history") as any).delete().eq("id", id);
    setHistory((prev) => prev.filter((h) => h.id !== id));
    toast({ title: "Entry removed" });
  };

  const handleClearAll = async () => {
    if (!user) return;
    await (supabase.from("search_history") as any).delete().eq("user_id", user.id);
    setHistory([]);
    toast({ title: "Search history cleared" });
  };

  if (loading) {
    return <p className="text-sm text-muted-foreground font-body py-8 text-center">Loading…</p>;
  }

  return (
    <div>
      {history.length > 0 && (
        <div className="flex justify-end mb-4">
          <Button variant="outline" size="sm" onClick={handleClearAll} className="text-xs font-body gap-1.5">
            <Trash2 className="h-3 w-3" /> Clear All
          </Button>
        </div>
      )}

      {history.length === 0 ? (
        <div className="text-center py-12 bg-card border border-border rounded-lg">
          <Search className="h-5 w-5 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm text-muted-foreground font-body">No search history yet.</p>
          <p className="text-xs text-muted-foreground font-body mt-1">Your searches and viewed trips will appear here.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {history.map((item) => (
            <div key={item.id} className="bg-card border border-border rounded-lg p-4 flex items-center justify-between group">
              <div className="flex items-center gap-3 min-w-0">
                {item.search_type === "query" ? (
                  <Search className="h-4 w-4 text-accent shrink-0" />
                ) : (
                  <Eye className="h-4 w-4 text-accent shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground font-body truncate">
                    {item.search_type === "query"
                      ? item.search_query || "Search"
                      : item.trip_title || "Viewed trip"}
                  </p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <Badge variant="secondary" className="text-[10px]">
                      {item.search_type === "query" ? "Search" : "Viewed"}
                    </Badge>
                    <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                      <Clock className="h-2.5 w-2.5" />
                      {formatDay(item.created_at)}
                    </span>
                  </div>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="opacity-0 group-hover:opacity-100 text-destructive hover:text-destructive h-7 w-7 p-0"
                onClick={() => handleDelete(item.id)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default SearchHistoryTab;
