"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  AlertCircle,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Ticket,
  XCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "@/lib/auth-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { EVENT_STATUSES } from "@/lib/organizer-workspace";
import styles from "@/components/workspace/workspace.module.css";
type ReviewEvent = {
  id: string;
  title: string;
  slug: string;
  status: string;
  organizer_name: string | null;
  date: string;
  time: string;
  venue_name: string | null;
  city: string | null;
  description: string | null;
  image_url: string | null;
  capacity: number | null;
  submitted_at: string | null;
  organizer_notes: string | null;
  review_notes: string | null;
  ticket_types: Array<{
    id: string;
    name: string;
    price: number;
    quantity_total: number;
    quantity_available: number;
    claim_limit_per_contact: number;
    is_active: boolean;
  }>;
};
const views = [
  { id: "pending_review", label: "Awaiting review" },
  { id: "changes_requested", label: "Changes requested" },
  { id: "published", label: "Published" },
  { id: "rejected", label: "Rejected" },
];
export default function AdminPage() {
  const { user, isLoading, profileError } = useAuth();
  const userId = user?.id;
  const allowed = !!userId && !profileError && user?.role === "super_admin";
  const [events, setEvents] = useState<ReviewEvent[]>([]),
    [loading, setLoading] = useState(true),
    [queueError, setQueueError] = useState("");
  const [view, setView] = useState("pending_review"),
    [query, setQuery] = useState(""),
    [acting, setActing] = useState<string | null>(null),
    [reasons, setReasons] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState<{
    id: string;
    message: string;
  } | null>(null);
  const busy = useRef(false),
    request = useRef<AbortController | null>(null);
  const loadQueue = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    if (!allowed || !userId) {
      setEvents([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setQueueError("");
    try {
      const rows: ReviewEvent[] = [];
      for (let from = 0; ; from += 200) {
        const { data, error } = await getSupabaseBrowserClient()
          .from("events")
          .select(
            "id,title,slug,status,organizer_name,date,time,venue_name,city,description,image_url,capacity,submitted_at,organizer_notes,review_notes,ticket_types(id,name,price,quantity_total,quantity_available,claim_limit_per_contact,is_active)",
          )
          .in("status", [
            "pending_review",
            "changes_requested",
            "published",
            "rejected",
          ])
          .order("submitted_at", { ascending: false, nullsFirst: false })
          .order("id")
          .range(from, from + 199)
          .abortSignal(controller.signal);
        if (error) throw error;
        const page = (data ?? []) as unknown as ReviewEvent[];
        rows.push(...page);
        if (page.length < 200) break;
      }
      if (!controller.signal.aborted) setEvents(rows);
    } catch {
      if (!controller.signal.aborted) {
        setEvents([]);
        setQueueError(
          "We couldn’t load the review workspace. Refresh to try again.",
        );
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [allowed, userId]);
  useEffect(() => {
    const timer = window.setTimeout(() => void loadQueue(), 0);
    return () => {
      clearTimeout(timer);
      request.current?.abort();
    };
  }, [loadQueue]);
  async function review(
    event: ReviewEvent,
    action: "approve_publish" | "request_changes" | "reject",
  ) {
    if (busy.current || event.status !== "pending_review") return;
    const reason = reasons[event.id]?.trim();
    if (action !== "approve_publish" && !reason) {
      setActionError({
        id: event.id,
        message: "Add a review reason so the organiser knows what to change.",
      });
      return;
    }
    busy.current = true;
    setActing(event.id);
    setActionError(null);
    try {
      const response = await fetch("/api/admin/events/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId: event.id, action, reason }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok)
        throw new Error(
          body?.error || "We couldn’t save this decision. Please try again.",
        );
      toast.success(
        action === "approve_publish"
          ? "Event approved and published."
          : "Review decision saved.",
      );
      await loadQueue();
    } catch (error) {
      setActionError({
        id: event.id,
        message:
          error instanceof Error ? error.message : "Review action failed.",
      });
    } finally {
      busy.current = false;
      setActing(null);
    }
  }
  if (isLoading)
    return (
      <div className={styles.page}>
        <div className={`container ${styles.content}`} role="status">
          <div className={styles.empty}>
            <RefreshCw size={28} />
            <p>Loading your admin workspace…</p>
          </div>
        </div>
      </div>
    );
  if (!allowed)
    return (
      <div className={styles.page}>
        <div className={`container ${styles.content}`}>
          <section className={styles.empty}>
            <ShieldCheck size={32} />
            <span className="ft-eyebrow">FUTURE TIMES ADMIN</span>
            <h1>
              {!user
                ? "Your admin workspace awaits."
                : profileError
                  ? "Let’s verify your account."
                  : "Super-admin access required."}
            </h1>
            <p>
              {profileError
                ? "Your account permissions could not be verified. Retry before continuing."
                : "Sign in with an active super-admin account to review events and manage publication."}
            </p>
            {!user ? (
              <Link href="/login?next=/admin" className={styles.primary}>
                Sign in <ArrowUpRight size={16} />
              </Link>
            ) : profileError ? (
              <button
                className={styles.primary}
                onClick={() => window.location.reload()}
              >
                Retry verification
              </button>
            ) : (
              <Link href="/profile" className={styles.secondary}>
                View profile
              </Link>
            )}
          </section>
        </div>
      </div>
    );
  const visible = events.filter(
    (event) =>
      event.status === view &&
      [event.title, event.organizer_name, event.city]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <div className={styles.page}>
      <div className={`container ${styles.content}`}>
        <header className={styles.heading}>
          <div>
            <span className="ft-eyebrow">FUTURE TIMES SUPER ADMIN</span>
            <h1>
              Good events. <span>In good hands.</span>
            </h1>
            <p>
              Review the details, give clear feedback and bring the next good
              time to life.
            </p>
          </div>
          <div className={styles.actions}>
            <Link href="/checkin" className={styles.secondary}>
              Check in <ArrowUpRight size={16} />
            </Link>
            <Link href="/dashboard?view=create" className={styles.primary}>
              <Plus size={16} />
              Create event
            </Link>
          </div>
        </header>
        <div className={styles.stats}>
          {[
            {
              label: "Awaiting review",
              status: "pending_review",
              icon: ClipboardList,
              detail: "Ready for your decision",
            },
            {
              label: "Changes requested",
              status: "changes_requested",
              icon: Send,
              detail: "With organisers for updates",
            },
            {
              label: "Published",
              status: "published",
              icon: CalendarDays,
              detail: "Events currently published",
            },
          ].map(({ label, status, icon: Icon, detail }) => (
            <section key={status} className={styles.stat}>
              <div>
                {label}
                <Icon size={18} />
              </div>
              <strong>
                {loading
                  ? "…"
                  : queueError
                    ? "—"
                    : events.filter((e) => e.status === status).length}
              </strong>
              <small>{detail}</small>
            </section>
          ))}
        </div>
        <div className={styles.toolbar}>
          <nav className={styles.tabs} aria-label="Event review status">
            {views.map((item) => (
              <button
                key={item.id}
                aria-pressed={view === item.id}
                onClick={() => setView(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>
          <button
            className={styles.secondary}
            disabled={loading || !!acting}
            onClick={() => void loadQueue()}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>
        <label className={styles.search}>
          <Search size={18} />
          <span className="sr-only">Search events, organisers or cities</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search events, organisers or cities…"
            type="search"
          />
        </label>
        <p
          className={styles.muted}
          style={{ margin: "16px 0 24px" }}
          role="status"
        >
          {loading
            ? "Loading events…"
            : queueError
              ? "Event list unavailable"
              : `${visible.length} ${visible.length === 1 ? "event" : "events"} in this view`}
        </p>
        {queueError ? (
          <div className={styles.error} role="alert">
            <AlertCircle size={18} />
            <p>{queueError}</p>
          </div>
        ) : loading ? (
          <section className={styles.empty} role="status">
            <RefreshCw size={24} />
            <p>Getting your review queue ready…</p>
          </section>
        ) : !visible.length ? (
          <section className={styles.empty}>
            <CheckCircle2 size={32} />
            <h2>
              {query
                ? "No matching events."
                : view === "pending_review"
                  ? "All caught up."
                  : "Nothing in this view yet."}
            </h2>
            <p>
              {query
                ? "Try a different event name, organiser or city."
                : "Events will appear here as they move through the review process."}
            </p>
          </section>
        ) : (
          <div className={styles.stack}>
            {visible.map((event) => {
              const pending = event.status === "pending_review",
                status = EVENT_STATUSES[event.status];
              const inventory = event.ticket_types ?? [],
                canPublish =
                  inventory.some((t) => t.is_active && t.quantity_total > 0) &&
                  !!event.capacity &&
                  inventory
                    .filter((t) => t.is_active)
                    .reduce((n, t) => n + t.quantity_total, 0) <=
                    event.capacity;
              return (
                <article
                  key={event.id}
                  className={`${styles.panel} ${styles.reviewCard}`}
                >
                  <div className={styles.reviewTop}>
                    <div className={styles.art}>
                      {event.image_url ? (
                        <Image
                          src={event.image_url}
                          alt=""
                          fill
                          unoptimized
                          sizes="(max-width:480px) 90vw,160px"
                        />
                      ) : (
                        <CalendarDays size={32} />
                      )}
                    </div>
                    <div className={styles.reviewBody}>
                      <span
                        className={styles.badge}
                        data-tone={pending ? "warning" : status?.tone}
                      >
                        {status?.label ?? event.status.replaceAll("_", " ")}
                      </span>
                      <h2>{event.title}</h2>
                      <p className={styles.muted}>
                        {event.organizer_name || "Event organiser"}
                      </p>
                      <div className={styles.meta}>
                        <span>
                          <CalendarDays size={14} />
                          {event.date} · {event.time?.slice(0, 5)} CAT
                        </span>
                        <span>
                          <MapPin size={14} />
                          {[event.venue_name, event.city]
                            .filter(Boolean)
                            .join(", ") || "Venue to be confirmed"}
                        </span>
                      </div>
                      {event.submitted_at && (
                        <div className={styles.meta}>
                          <span>
                            <Clock3 size={14} />
                            Submitted{" "}
                            {new Date(event.submitted_at).toLocaleDateString(
                              "en-GB",
                              {
                                timeZone: "Africa/Harare",
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              },
                            )}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                  <p className={styles.description}>
                    {event.description || "No description provided."}
                  </p>
                  {event.organizer_notes && (
                    <div className={styles.notice}>
                      <ClipboardList size={17} />
                      <p>
                        <strong>Organiser note</strong>
                        <br />
                        {event.organizer_notes}
                      </p>
                    </div>
                  )}
                  {event.review_notes && (
                    <div className={styles.notice}>
                      <Send size={17} />
                      <p>
                        <strong>Review feedback</strong>
                        <br />
                        {event.review_notes}
                      </p>
                    </div>
                  )}
                  <div style={{ marginTop: 24 }}>
                    <h3 className={styles.actions}>
                      <Ticket size={17} />
                      Ticket inventory
                    </h3>
                    <p className={styles.muted}>
                      Event capacity:{" "}
                      {event.capacity?.toLocaleString() ?? "Not set"}
                    </p>
                    {inventory.length ? (
                      <div className={styles.inventory}>
                        {inventory.map((t) => (
                          <div key={t.id}>
                            <strong>
                              {t.name}
                              {!t.is_active ? " · inactive" : ""}
                            </strong>
                            <p>
                              {Number(t.price) === 0
                                ? "Free"
                                : `USD ${Number(t.price).toFixed(2)}`}{" "}
                              · {t.quantity_total} total
                              <br />
                              {t.quantity_available} available · max{" "}
                              {t.claim_limit_per_contact} per contact
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className={styles.error}>
                        <AlertCircle size={17} />
                        <p>
                          No ticket inventory is configured. The organiser must
                          save the event’s price and capacity and resubmit
                          before publication.
                        </p>
                      </div>
                    )}
                  </div>
                  {pending ? (
                    <>
                      <label className={styles.field}>
                        Review reason
                        <textarea
                          maxLength={2000}
                          value={reasons[event.id] ?? ""}
                          onChange={(e) =>
                            setReasons((v) => ({
                              ...v,
                              [event.id]: e.target.value,
                            }))
                          }
                          placeholder="Explain any changes or the reason for rejection"
                          disabled={!!acting}
                        />
                        <small>
                          Required when requesting changes or rejecting an
                          event.
                        </small>
                      </label>
                      {actionError?.id === event.id && (
                        <div className={styles.error} role="alert">
                          <AlertCircle size={17} />
                          <p>{actionError.message}</p>
                        </div>
                      )}
                      <div className={styles.actions}>
                        <button
                          className={styles.primary}
                          disabled={!!acting || !canPublish}
                          onClick={() => void review(event, "approve_publish")}
                        >
                          <CheckCircle2 size={16} />
                          {acting === event.id
                            ? "Saving…"
                            : "Approve & publish"}
                        </button>
                        <button
                          className={styles.secondary}
                          disabled={!!acting}
                          onClick={() => void review(event, "request_changes")}
                        >
                          <Send size={16} />
                          Request changes
                        </button>
                        <button
                          className={styles.danger}
                          disabled={!!acting}
                          onClick={() => void review(event, "reject")}
                        >
                          <XCircle size={16} />
                          Reject
                        </button>
                      </div>
                      {!canPublish && (
                        <p className={styles.muted} style={{ marginTop: 12 }}>
                          Publication requires active ticket inventory within
                          the event’s capacity.
                        </p>
                      )}
                    </>
                  ) : event.status === "published" ? (
                    <div className={styles.actions} style={{ marginTop: 24 }}>
                      <Link
                        className={styles.secondary}
                        href={`/events/${event.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        View published event <ArrowUpRight size={16} />
                      </Link>
                    </div>
                  ) : (
                    <p className={styles.muted} style={{ marginTop: 24 }}>
                      {event.status === "changes_requested"
                        ? "Waiting for the organiser to update and resubmit this event."
                        : "This submission has been rejected."}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
