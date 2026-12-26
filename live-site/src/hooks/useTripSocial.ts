import { useState, useEffect, useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { NamedComment } from "@/components/share/CommentList";
import { errorText, rpc } from "@/lib/rpc";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isValidUuid = (id: string) => UUID_RE.test(id);

export function useTripLike(tripId: string) {
  const { user } = useAuth();
  const [liked, setLiked] = useState(false);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isValidUuid(tripId)) return;
    const fetchLikes = async () => {
      const { count: total } = await supabase
        .from("trip_likes")
        .select("*", { count: "exact", head: true })
        .eq("trip_id", tripId);
      setCount(total ?? 0);

      if (user) {
        const { data } = await supabase
          .from("trip_likes")
          .select("id")
          .eq("trip_id", tripId)
          .eq("user_id", user.id)
          .maybeSingle();
        setLiked(!!data);
      }
    };
    fetchLikes();
  }, [tripId, user]);

  const toggle = useCallback(async () => {
    if (!user) { toast.error("Please sign in to like trips"); return; }
    if (!isValidUuid(tripId)) return;
    setLoading(true);
    const { error } = liked
      ? await supabase.from("trip_likes").delete().eq("trip_id", tripId).eq("user_id", user.id)
      : await supabase.from("trip_likes").insert({ trip_id: tripId, user_id: user.id });
    if (error) toast.error("That didn't save. Please try again.");
    else {
      setLiked(!liked);
      setCount((c) => Math.max(0, c + (liked ? -1 : 1)));
    }
    setLoading(false);
  }, [user, liked, tripId]);

  return { liked, count, toggle, loading };
}

export function useTripBookmark(tripId: string) {
  const { user } = useAuth();
  const [bookmarked, setBookmarked] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user || !isValidUuid(tripId)) return;
    supabase
      .from("trip_bookmarks")
      .select("id")
      .eq("trip_id", tripId)
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => setBookmarked(!!data));
  }, [tripId, user]);

  const toggle = useCallback(async () => {
    if (!user) { toast.error("Please sign in to save trips"); return false; }
    if (!isValidUuid(tripId)) return false;
    setLoading(true);
    const { error } = bookmarked
      ? await supabase.from("trip_bookmarks").delete().eq("trip_id", tripId).eq("user_id", user.id)
      : await supabase.from("trip_bookmarks").insert({ trip_id: tripId, user_id: user.id });
    if (error) toast.error("That didn't save. Please try again.");
    else setBookmarked(!bookmarked);
    setLoading(false);
    return !error;
  }, [user, bookmarked, tripId]);

  return { bookmarked, toggle, loading };
}

/** What the trip's author allows. Everything is on until they switch something off. */
export interface TripSwitches {
  allow_likes: boolean;
  allow_comments: boolean;
  allow_sharing: boolean;
  shares_count: number;
}
const ALL_ON: TripSwitches = { allow_likes: true, allow_comments: true, allow_sharing: true, shares_count: 0 };

export function useTripSwitches(tripId: string) {
  const qc = useQueryClient();
  const key = ["trip-switches", tripId];
  const query = useQuery({
    queryKey: key,
    enabled: isValidUuid(tripId),
    queryFn: async (): Promise<TripSwitches> => {
      // trip_social_settings is newer than the generated types file.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data } = await (supabase as any)
        .from("trip_social_settings")
        .select("allow_likes, allow_comments, allow_sharing, shares_count")
        .eq("trip_id", tripId)
        .maybeSingle();
      return data ?? ALL_ON;
    },
  });
  const save = useMutation({
    mutationFn: (s: TripSwitches) =>
      rpc("set_trip_social", { _trip: tripId, _likes: s.allow_likes, _comments: s.allow_comments, _sharing: s.allow_sharing }),
    onMutate: (s) => qc.setQueryData(key, s),
    onError: (e) => toast.error(errorText(e)),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
  return { switches: query.data ?? ALL_ON, save: save.mutate, saving: save.isPending };
}

/** Counts a share: once per visitor per day, worked out on the server. */
export function recordTripShare(tripId: string) {
  if (isValidUuid(tripId)) rpc("record_trip_share", { _trip: tripId }).catch(() => undefined);
}

/** Comments with the writer's name. The list itself only loads once the visitor opens it. */
export function useTripComments(tripId: string, open: boolean) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const valid = isValidUuid(tripId);

  const { data: count = 0 } = useQuery({
    queryKey: ["trip-comments", tripId, "count"],
    enabled: valid,
    queryFn: async () => {
      const { count: total } = await supabase
        .from("trip_comments")
        .select("id", { count: "exact", head: true })
        .eq("trip_id", tripId);
      return total ?? 0;
    },
  });
  const { data: comments = [], isLoading } = useQuery({
    queryKey: ["trip-comments", tripId, "list", user?.id ?? null],
    enabled: valid && open,
    queryFn: async () => (await rpc<NamedComment[] | null>("list_trip_comments", { _trip: tripId })) ?? [],
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["trip-comments", tripId] });

  const add = useMutation({
    mutationFn: async (content: string) => {
      const { error } = await supabase.from("trip_comments").insert({ trip_id: tripId, user_id: user!.id, content });
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: () => toast.error("Your comment couldn't be posted. Please try again."),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("trip_comments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: (e) => toast.error(errorText(e)),
  });

  return {
    comments,
    count,
    isLoading,
    busy: add.isPending,
    addComment: (text: string) => add.mutateAsync(text).then(() => true, () => false),
    deleteComment: (id: string) => remove.mutate(id),
  };
}
