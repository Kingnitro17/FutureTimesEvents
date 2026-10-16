"use client";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import toast from "react-hot-toast";
export function useSavedEvent(eventId: string) {
  const { user } = useAuth();
  const [state, setState] = useState({
    userId: "",
    saved: false,
    loaded: false,
  });
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const saved = state.userId === user?.id && state.saved;
  useEffect(() => {
    if (!user) return;
    let active = true;
    const userId = user.id;
    async function load() {
      try {
        const { data, error } = await getSupabaseBrowserClient()
          .from("saved_events")
          .select("event_id")
          .eq("user_id", userId)
          .eq("event_id", eventId)
          .maybeSingle();
        if (!error && active) setState({ userId, saved: !!data, loaded: true });
      } catch {
        /* Leave the control unloaded; toggle retries a fresh read. */
      }
    }
    void load();
    window.addEventListener("fte-saved-events", load);
    return () => {
      active = false;
      window.removeEventListener("fte-saved-events", load);
    };
  }, [eventId, user]);
  async function toggle() {
    if (!user) {
      toast.error("Sign in to save events to your account.");
      return;
    }
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const client = getSupabaseBrowserClient();
      const { data, error: readError } = await client
        .from("saved_events")
        .select("event_id")
        .eq("user_id", user.id)
        .eq("event_id", eventId)
        .maybeSingle();
      if (readError) throw readError;
      const result = data
        ? await client
            .from("saved_events")
            .delete()
            .eq("user_id", user.id)
            .eq("event_id", eventId)
        : await client
            .from("saved_events")
            .insert({ user_id: user.id, event_id: eventId });
      if (result.error && result.error.code !== "23505") throw result.error;
      setState({ userId: user.id, saved: !data, loaded: true });
      window.dispatchEvent(new Event("fte-saved-events"));
      toast.success(
        data
          ? "Removed from saved events"
          : "Saved to your Future Times account",
      );
    } catch {
      toast.error("Could not update your saved events. Please try again.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { saved, busy, toggle };
}
