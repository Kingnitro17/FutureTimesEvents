"use client";
import { Heart } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import toast from "react-hot-toast";
import styles from "@/components/companion/companion.module.css";
export default function EventLike({
  eventId,
  compact = false,
}: {
  eventId: string;
  compact?: boolean;
}) {
  const { user, isLoading } = useAuth(),
    router = useRouter(),
    userId = user?.id ?? "";
  const [state, setState] = useState({
    userId: "",
    eventId: "",
    liked: false,
    count: null as number | null,
  });
  const [busy, setBusy] = useState(false),
    lock = useRef(false),
    revision = useRef(0);
  const current = state.userId === userId && state.eventId === eventId;
  useEffect(() => {
    let active = true;
    const client = getSupabaseBrowserClient();
    async function load() {
      const version = ++revision.current;
      try {
        const [count, own] = await Promise.all([
          client
            .from("event_likes")
            .select("event_id", { head: true, count: "exact" })
            .eq("event_id", eventId),
          userId
            ? client
                .from("event_likes")
                .select("event_id")
                .eq("event_id", eventId)
                .eq("user_id", userId)
                .maybeSingle()
            : Promise.resolve({ data: null, error: null }),
        ]);
        if (active && version === revision.current && !own.error)
          setState({
            userId,
            eventId,
            liked: !!own.data,
            count: count.error ? null : count.count,
          });
      } catch {
        /* A fresh read is required before writes. */
      }
    }
    const refresh = () => {
      if (!lock.current) void load();
    };
    refresh();
    window.addEventListener("fte-social", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      window.removeEventListener("fte-social", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [eventId, userId]);
  async function toggle() {
    if (isLoading || lock.current) return;
    if (!userId) {
      router.push(
        "/login?next=" +
          encodeURIComponent(window.location.pathname + window.location.search),
      );
      return;
    }
    lock.current = true;
    setBusy(true);
    ++revision.current;
    try {
      const client = getSupabaseBrowserClient();
      const own = await client
        .from("event_likes")
        .select("event_id")
        .eq("event_id", eventId)
        .eq("user_id", userId)
        .maybeSingle();
      if (own.error) throw own.error;
      const result = own.data
        ? await client
            .from("event_likes")
            .delete()
            .eq("event_id", eventId)
            .eq("user_id", userId)
        : await client
            .from("event_likes")
            .upsert(
              { event_id: eventId, user_id: userId },
              { onConflict: "event_id,user_id", ignoreDuplicates: true },
            );
      if (result.error) throw result.error;
      const verified = await client
        .from("event_likes")
        .select("event_id")
        .eq("event_id", eventId)
        .eq("user_id", userId)
        .maybeSingle();
      if (verified.error || !!verified.data === !!own.data)
        throw Error("Like could not be confirmed");
      setState((previous) => ({
        userId,
        eventId,
        liked: !!verified.data,
        count:
          previous.eventId === eventId && previous.count !== null
            ? Math.max(0, previous.count + (verified.data ? 1 : -1))
            : null,
      }));
      toast.success(verified.data ? "Event liked" : "Like removed");
    } catch {
      toast.error("We couldn’t update your like. Please retry.");
    } finally {
      lock.current = false;
      setBusy(false);
      window.dispatchEvent(new Event("fte-social"));
    }
  }
  const liked = current && state.liked;
  return (
    <button
      type="button"
      className={compact ? styles.like : "btn btn-outline"}
      style={compact ? { minHeight: 44, minWidth: 44 } : undefined}
      aria-label={liked ? "Unlike event" : "Like event"}
      aria-pressed={liked}
      aria-busy={busy}
      disabled={busy || isLoading}
      onClick={() => void toggle()}
    >
      <Heart size={compact ? 16 : 18} fill={liked ? "currentColor" : "none"} />
      {compact ? "" : liked ? "Liked" : "Like event"}
      {current && state.count !== null ? " " + state.count : ""}
    </button>
  );
}
