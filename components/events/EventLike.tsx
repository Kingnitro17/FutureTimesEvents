"use client";
import { Heart } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import toast from "react-hot-toast";

export default function EventLike({ eventId }: { eventId: string }) {
  const { user } = useAuth();
  const [count, setCount] = useState<number | null>(null);
  const [liked, setLiked] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    let active = true;
    const client = getSupabaseBrowserClient();
    void client
      .from("event_likes")
      .select("event_id", { count: "exact", head: true })
      .eq("event_id", eventId)
      .then(({ count, error }: { count: number | null; error: unknown }) => {
        if (active && !error) setCount(count);
      });
    if (user)
      void client
        .from("event_likes")
        .select("event_id")
        .eq("event_id", eventId)
        .eq("user_id", user.id)
        .maybeSingle()
        .then(({ data }: { data: { event_id: string } | null }) => {
          if (active) setLiked(!!data);
        });
    return () => {
      active = false;
    };
  }, [eventId, user]);
  async function toggle() {
    if (!user) {
      toast.error("Sign in to like this event.");
      return;
    }
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const client = getSupabaseBrowserClient();
      const current = await client
        .from("event_likes")
        .select("event_id")
        .eq("event_id", eventId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (current.error) throw current.error;
      const result = current.data
        ? await client
            .from("event_likes")
            .delete()
            .eq("event_id", eventId)
            .eq("user_id", user.id)
        : await client
            .from("event_likes")
            .upsert(
              { event_id: eventId, user_id: user.id },
              { onConflict: "event_id,user_id", ignoreDuplicates: true },
            );
      if (result.error) throw result.error;
      setLiked(!current.data);
      const refreshed = await client
        .from("event_likes")
        .select("event_id", { count: "exact", head: true })
        .eq("event_id", eventId);
      if (!refreshed.error) setCount(refreshed.count);
    } catch {
      toast.error("Could not update your like. Please try again.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <button
      className="btn btn-outline mt-4"
      onClick={() => void toggle()}
      disabled={busy}
      aria-pressed={!!user && liked}
    >
      <Heart size={18} fill={user && liked ? "currentColor" : "none"} />
      {user && liked ? "Liked" : "Like event"}
      {count !== null ? ` · ${count}` : ""}
    </button>
  );
}
