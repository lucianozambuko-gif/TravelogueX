import { useState, useEffect, useCallback } from "react";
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
    if (liked) {
      await supabase.from("trip_likes").delete().eq("trip_id", tripId).eq("user_id", user.id);
      setLiked(false);
      setCount((c) => Math.max(0, c - 1));
    } else {
      await supabase.from("trip_likes").insert({ trip_id: tripId, user_id: user.id });
      setLiked(true);
      setCount((c) => c + 1);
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
    if (!user) { toast.error("Please sign in to bookmark trips"); return; }
    if (!isValidUuid(tripId)) return;
    setLoading(true);
    if (bookmarked) {
      await supabase.from("trip_bookmarks").delete().eq("trip_id", tripId).eq("user_id", user.id);
      setBookmarked(false);
    } else {
      await supabase.from("trip_bookmarks").insert({ trip_id: tripId, user_id: user.id });
      setBookmarked(true);
    }
    setLoading(false);
  }, [user, bookmarked, tripId]);

  return { bookmarked, toggle, loading };
}

export interface TripComment {
  id: string;
  user_id: string;
  content: string;
  created_at: string;
}

export function useTripComments(tripId: string) {
  const { user } = useAuth();
  const [comments, setComments] = useState<TripComment[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const fetchComments = useCallback(async () => {
    if (!isValidUuid(tripId)) return;
    const { data, count: total } = await supabase
      .from("trip_comments")
      .select("*", { count: "exact" })
      .eq("trip_id", tripId)
      .order("created_at", { ascending: false })
      .limit(50);
    setComments((data as TripComment[]) ?? []);
    setCount(total ?? 0);
  }, [tripId]);

  useEffect(() => { fetchComments(); }, [fetchComments]);

  const addComment = useCallback(async (content: string) => {
    if (!user) { toast.error("Please sign in to comment"); return; }
    if (!content.trim()) return;
    setLoading(true);
    const { error } = await supabase.from("trip_comments").insert({
      trip_id: tripId,
      user_id: user.id,
      content: content.trim(),
    });
    if (error) toast.error("Failed to post comment");
    else await fetchComments();
    setLoading(false);
  }, [user, tripId, fetchComments]);

  const deleteComment = useCallback(async (commentId: string) => {
    await supabase.from("trip_comments").delete().eq("id", commentId);
    await fetchComments();
  }, [fetchComments]);

  return { comments, count, addComment, deleteComment, loading };
}
