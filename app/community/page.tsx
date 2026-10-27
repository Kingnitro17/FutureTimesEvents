"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, Users, ArrowUpRight, RefreshCw } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useEvents } from "@/lib/useEvents";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import DiscoveryCard from "@/components/events/DiscoveryCard";
import FollowOrganizer from "@/components/events/FollowOrganizer";
import styles from "@/components/companion/companion.module.css";
type Person = { id: string; name: string; type: string };
export default function CommunityPage() {
  const { user, isLoading } = useAuth();
  const userId = user?.id;
  const {
    events,
    loading: eventLoading,
    error: eventError,
    refetch,
  } = useEvents();
  const [view, setView] = useState("likes"),
    [attempt, setAttempt] = useState(0),
    [state, setState] = useState({
      userId: "",
      likes: [] as string[],
      people: [] as Person[],
      followers: 0,
      following: 0,
      loaded: false,
      error: "",
    });
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (
        new URLSearchParams(window.location.search).get("view") === "following"
      )
        setView("following");
    }, 0);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!userId) return;
    let active = true;
    const client = getSupabaseBrowserClient();
    async function load() {
      try {
        const likes: string[] = [];
        const follows: Array<{ following_id: string; target_type: string }> =
          [];
        for (let start = 0; ; start += 500) {
          const r = await client
            .from("event_likes")
            .select("event_id")
            .eq("user_id", userId)
            .order("event_id")
            .range(start, start + 499);
          if (r.error) throw r.error;
          likes.push(
            ...(r.data ?? []).map((r: { event_id: string }) => r.event_id),
          );
          if (!r.data || r.data.length < 500) break;
        }
        for (let start = 0; ; start += 500) {
          const r = await client
            .from("user_follows")
            .select("following_id,target_type")
            .eq("follower_id", userId)
            .order("following_id")
            .range(start, start + 499);
          if (r.error) throw r.error;
          follows.push(...(r.data ?? []));
          if (!r.data || r.data.length < 500) break;
        }
        const people: Person[] = [];
        for (let start = 0; start < follows.length; start += 100) {
          const ids = follows
            .slice(start, start + 100)
            .map((f) => f.following_id);
          const [cards, orgs] = await Promise.all([
            client
              .from("public_profile_cards")
              .select("id,display_name")
              .in("id", ids),
            client
              .from("organizer_profiles")
              .select("user_id,organization_name")
              .in("user_id", ids),
          ]);
          if (cards.error || orgs.error) throw cards.error || orgs.error;
          for (const f of follows.slice(start, start + 100)) {
            const org = orgs.data?.find(
                (o: { user_id: string }) => o.user_id === f.following_id,
              ),
              card = cards.data?.find(
                (c: { id: string }) => c.id === f.following_id,
              );
            people.push({
              id: f.following_id,
              name:
                org?.organization_name ||
                card?.display_name ||
                "Future Times member",
              type: f.target_type,
            });
          }
        }
        const stats = await client.rpc("get_my_social_stats");
        const row = Array.isArray(stats.data) ? stats.data[0] : stats.data;
        if (active)
          setState({
            userId: userId!,
            likes,
            people,
            followers: row?.followers_count ?? 0,
            following: follows.length,
            loaded: true,
            error: "",
          });
      } catch {
        if (active)
          setState({
            userId: userId!,
            likes: [],
            people: [],
            followers: 0,
            following: 0,
            loaded: true,
            error: "We couldn’t load your circle. Please try again.",
          });
      }
    }
    void load();
    window.addEventListener("fte-social", load);
    return () => {
      active = false;
      window.removeEventListener("fte-social", load);
    };
  }, [userId, attempt]);
  const ready = state.userId === userId && state.loaded;
  const liked = events.filter(
    (event) => ready && state.likes.includes(event.id),
  );
  return (
    <div className={styles.page}>
      <div className="container" style={{ maxWidth: 1120 }}>
        <span className="ft-eyebrow">YOUR FUTURE TIMES</span>
        <h1 style={{ marginTop: 12 }}>
          Good times. <span>Your circle.</span>
        </h1>
        <p className={styles.muted} style={{ marginTop: 16 }}>
          The events you love and the people you follow, shared with your app
          account.
        </p>
        {isLoading ? (
          <p role="status">Loading your account…</p>
        ) : !user ? (
          <section className={styles.panel}>
            <Heart size={28} />
            <h2>Your favourites belong here.</h2>
            <p>Sign in to see your likes and following.</p>
            <Link
              className={`${styles.button} ${styles.primary}`}
              href="/login?next=/community"
            >
              Sign in <ArrowUpRight size={16} />
            </Link>
          </section>
        ) : (
          <>
            <nav className={styles.tabs} aria-label="Your circle">
              <button
                aria-pressed={view === "likes"}
                onClick={() => setView("likes")}
              >
                <Heart size={16} className="inline" /> Likes{" "}
                {ready ? `· ${state.likes.length}` : ""}
              </button>
              <button
                aria-pressed={view === "following"}
                onClick={() => setView("following")}
              >
                <Users size={16} className="inline" /> Following{" "}
                {ready ? `· ${state.following}` : ""}
              </button>
            </nav>
            {!ready || eventLoading ? (
              <p role="status">Loading your circle…</p>
            ) : state.error || eventError ? (
              <div className={styles.error} role="alert">
                <p>
                  {state.error ||
                    "Events couldn’t be loaded. Refresh to retry."}
                </p>
                <button
                  className={styles.button}
                  onClick={() => {
                    setAttempt((n) => n + 1);
                    void refetch();
                  }}
                >
                  <RefreshCw size={16} />
                  Try again
                </button>
              </div>
            ) : view === "likes" ? (
              <>
                {liked.length ? (
                  <div className={styles.events}>
                    {liked.map((event) => (
                      <DiscoveryCard key={event.id} event={event} />
                    ))}
                  </div>
                ) : (
                  <section className={styles.panel}>
                    <Heart size={28} />
                    <h2>Find something you love.</h2>
                    <p>
                      {state.likes.length
                        ? "Your liked events aren’t currently published. They’ll appear here when available."
                        : "Tap the heart on an event to keep it in your likes."}
                    </p>
                    <Link href="/events" className={styles.button}>
                      Explore events <ArrowUpRight size={16} />
                    </Link>
                  </section>
                )}
              </>
            ) : (
              <>
                {state.people.length ? (
                  state.people.map((person) => (
                    <article className={styles.person} key={person.id}>
                      <div>
                        <strong>{person.name}</strong>
                        <p className={styles.muted}>
                          {person.type === "organizer"
                            ? "Event organiser"
                            : "Future Times member"}
                        </p>
                      </div>
                      <FollowOrganizer
                        organizerId={person.id}
                        targetType={
                          person.type === "user" ? "user" : "organizer"
                        }
                      />
                    </article>
                  ))
                ) : (
                  <section className={styles.panel}>
                    <Users size={28} />
                    <h2>Keep your favourite organisers close.</h2>
                    <p>
                      Follow an organiser from an event page to find them here.
                    </p>
                    <Link href="/events" className={styles.button}>
                      Discover events
                    </Link>
                  </section>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
