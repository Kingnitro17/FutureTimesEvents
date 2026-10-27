"use client";
import { useEffect, useRef, useState } from "react";
import { UserPlus, UserCheck } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import toast from "react-hot-toast";
import styles from "@/components/companion/companion.module.css";
export default function FollowOrganizer({
  eventId,
  organizerId,
  targetType = "organizer",
}: {
  eventId?: string;
  organizerId?: string;
  targetType?: "user" | "organizer";
}) {
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const [state, setState] = useState({
    userId: "",
    target: "",
    following: false,
    loaded: false,
  });
  const [busy, setBusy] = useState(false),
    [target, setTarget] = useState(organizerId ?? "");
  const lock = useRef(false);
  useEffect(() => {
    let active = true;
    if (organizerId || !eventId) return;
    void getSupabaseBrowserClient()
      .from("events")
      .select("organizer_id")
      .eq("id", eventId)
      .maybeSingle()
      .then(({ data }: { data: { organizer_id: string | null } | null }) => {
        if (active) setTarget(data?.organizer_id ?? "");
      });
    return () => {
      active = false;
    };
  }, [eventId, organizerId]);
  const actual = organizerId || target;
  useEffect(() => {
    let active = true;
    if (!userId || !actual) return;
    async function load() {
      try {
        const { data, error } = await getSupabaseBrowserClient()
          .from("user_follows")
          .select("following_id")
          .eq("follower_id", userId)
          .eq("following_id", actual)
          .maybeSingle();
        if (active && !error)
          setState({ userId, target: actual, following: !!data, loaded: true });
      } catch {
        /* Retry on interaction. */
      }
    }
    void load();
    window.addEventListener("fte-social", load);
    return () => {
      active = false;
      window.removeEventListener("fte-social", load);
    };
  }, [userId, actual]);
  async function toggle() {
    if (!userId) {
      toast.error("Sign in to follow organisers.");
      return;
    }
    if (!actual || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const client = getSupabaseBrowserClient();
      const own = await client
        .from("user_follows")
        .select("following_id")
        .eq("follower_id", userId)
        .eq("following_id", actual)
        .maybeSingle();
      if (own.error) throw own.error;
      const result = own.data
        ? await client
            .from("user_follows")
            .delete()
            .eq("follower_id", userId)
            .eq("following_id", actual)
        : await client.from("user_follows").upsert(
            {
              follower_id: userId,
              following_id: actual,
              target_type: targetType,
            },
            {
              onConflict: "follower_id,following_id",
              ignoreDuplicates: true,
            },
          );
      if (result.error) throw result.error;
      setState({ userId, target: actual, following: !own.data, loaded: true });
      window.dispatchEvent(new Event("fte-social"));
    } catch {
      toast.error("We couldn’t update this follow. Please retry.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (!actual || actual === userId) return null;
  const following =
    state.userId === userId && state.target === actual && state.following;
  return (
    <button
      className={styles.button}
      aria-pressed={following}
      disabled={busy}
      onClick={() => void toggle()}
    >
      {following ? <UserCheck size={16} /> : <UserPlus size={16} />}{" "}
      {following
        ? "Following"
        : targetType === "user"
          ? "Follow member"
          : "Follow organiser"}
    </button>
  );
}
