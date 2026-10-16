"use client";
import Link from "next/link";
import { useState } from "react";
import { Bell, Check, Ticket, Clock, Megaphone } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useNotifications } from "@/lib/useNotifications";
const icons = {
  ticket: Ticket,
  reminder: Clock,
  update: Megaphone,
  system: Bell,
  promo: Megaphone,
};
export default function NotificationsPage() {
  const { user, isLoading } = useAuth();
  const { notifs, loading, error, markRead, markAllRead, refetch } =
    useNotifications(user?.id);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [busy, setBusy] = useState(false);
  const unread = notifs.filter((n) => !n.read).length;
  async function mark(id?: string) {
    if (busy) return;
    setBusy(true);
    try {
      if (id) await markRead(id);
      else await markAllRead();
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page-offset min-h-screen pb-nav">
      <div className="container max-w-3xl py-8">
        <span className="ft-eyebrow">STAY IN THE LOOP</span>
        <h1 className="mt-2">Notifications</h1>
        <p className="text-[var(--text-muted)] mt-3">
          Tickets, event updates and the things you need to know.
        </p>
        {!user && !isLoading ? (
          <Link
            href="/login?next=/notifications"
            className="btn btn-primary mt-6"
          >
            Sign in
          </Link>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 my-6">
              <button
                className="btn btn-outline"
                aria-pressed={!onlyUnread}
                onClick={() => setOnlyUnread(false)}
              >
                All
              </button>
              <button
                className="btn btn-outline"
                aria-pressed={onlyUnread}
                onClick={() => setOnlyUnread(true)}
              >
                Unread · {unread}
              </button>
              {unread > 0 && (
                <button
                  disabled={busy}
                  onClick={() => void mark()}
                  className="btn btn-ghost ml-auto"
                >
                  <Check size={16} />
                  Mark all read
                </button>
              )}
            </div>
            {error && (
              <div role="alert" className="card p-4 mb-4">
                <p>{error}</p>
                <button
                  className="btn btn-outline mt-3"
                  onClick={() => void refetch()}
                >
                  Try again
                </button>
              </div>
            )}
            {loading || isLoading ? (
              <p role="status">Loading notifications…</p>
            ) : (
              <div className="space-y-3">
                {notifs
                  .filter((n) => !onlyUnread || !n.read)
                  .map((n) => {
                    const Icon = icons[n.type] || Bell;
                    return (
                      <article
                        key={n.id}
                        className="card p-5 flex items-start gap-4"
                      >
                        <div className="rounded-xl p-3 bg-[var(--bg-secondary)] text-[var(--accent)]">
                          <Icon size={20} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap justify-between gap-2">
                            <h2 className="font-semibold">{n.title}</h2>
                            <span className="text-xs text-[var(--text-muted)]">
                              {n.time}
                            </span>
                          </div>
                          <p className="text-sm text-[var(--text-muted)] leading-relaxed mt-2">
                            {n.message}
                          </p>
                          <div className="flex flex-wrap gap-3 mt-3">
                            {n.eventId && (
                              <Link
                                className="btn btn-outline"
                                href={`/events/${n.eventId}`}
                              >
                                View event
                              </Link>
                            )}
                            {!n.read && (
                              <button
                                disabled={busy}
                                className="btn btn-ghost"
                                onClick={() => void mark(n.id)}
                              >
                                Mark as read
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                {!error && !notifs.some((n) => !onlyUnread || !n.read) && (
                  <div className="card p-8 space-y-4">
                    <Bell size={28} />
                    <h2 className="type-h3">You’re all caught up.</h2>
                    <p className="text-[var(--text-muted)]">
                      {onlyUnread
                        ? "No unread notifications."
                        : "Your event updates will appear here."}
                    </p>
                    <Link href="/events" className="btn btn-outline">
                      Explore events
                    </Link>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
