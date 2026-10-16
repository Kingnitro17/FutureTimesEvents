"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useEvents } from "@/lib/useEvents";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import DiscoveryCard from "@/components/events/DiscoveryCard";
export default function SavedPage() {
  const { user, isLoading } = useAuth();
  const { events, loading, error: eventsError } = useEvents();
  const [ids, setIds] = useState<string[]>([]);
  const [tab, setTab] = useState<"saved_events" | "event_likes">(
    "saved_events",
  );
  const [pending, setPending] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    async function load() {
      if (!user) return;
      setPending(true);
      setError("");
      const result = await getSupabaseBrowserClient()
        .from(tab)
        .select("event_id")
        .eq("user_id", user.id);
      if (active) {
        setIds(
          (result.data ?? []).map((row: { event_id: string }) => row.event_id),
        );
        setError(
          result.error
            ? "Your collection could not be loaded. Please refresh and try again."
            : "",
        );
        setPending(false);
      }
    }
    void load();
    window.addEventListener("fte-saved-events", load);
    return () => {
      active = false;
      window.removeEventListener("fte-saved-events", load);
    };
  }, [user, tab]);
  const selected = events.filter((event) => ids.includes(event.id));
  return (
    <div className="page-offset pb-nav min-h-screen">
      <div className="container py-8">
        <span className="ft-eyebrow">YOUR NEXT GOOD TIME</span>
        <h1 className="mt-2">Your collection</h1>
        <p className="text-[var(--text-muted)] mt-3">
          Saved and liked events, shared with your Future Times app.
        </p>
        <div className="flex gap-2 my-6" role="group" aria-label="Collection">
          <button
            className="btn btn-outline"
            aria-pressed={tab === "saved_events"}
            onClick={() => setTab("saved_events")}
          >
            Saved
          </button>
          <button
            className="btn btn-outline"
            aria-pressed={tab === "event_likes"}
            onClick={() => setTab("event_likes")}
          >
            Liked
          </button>
        </div>
        {!user && !isLoading ? (
          <Link href="/login?next=/saved" className="btn btn-primary">
            Sign in to see your collection
          </Link>
        ) : isLoading || loading || pending ? (
          <p role="status">Loading your collection…</p>
        ) : error || eventsError ? (
          <p role="alert">
            {error || "Events could not be loaded. Please refresh."}
          </p>
        ) : selected.length ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {selected.map((event) => (
              <DiscoveryCard event={event} key={event.id} />
            ))}
          </div>
        ) : (
          <div className="card p-8 space-y-4">
            <Bookmark size={28} />
            <h2 className="type-h3">Make room for something good.</h2>
            <p>
              No available {tab === "saved_events" ? "saved" : "liked"} events
              yet.
            </p>
            <Link href="/events" className="btn btn-primary">
              Discover events
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
