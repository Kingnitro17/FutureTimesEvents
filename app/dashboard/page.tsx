"use client";
import CityOptions from "@/components/onboarding/CityOptions";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  QrCode,
  RefreshCw,
  CalendarDays,
  MapPin,
  ArrowUpRight,
  ArrowRight,
  Ticket,
  Users,
  CheckCircle2,
  LayoutDashboard,
  BarChart3,
  FilePlus2,
  ShieldCheck,
  AlertCircle,
  Send,
  ImagePlus,
  ClipboardList,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import toast from "react-hot-toast";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { useOrganizerWorkspace } from "@/lib/useOrganizerWorkspace";
import {
  organizerSummary,
  EVENT_STATUSES,
  type WorkspaceEvent,
} from "@/lib/organizer-workspace";
import { WEB_SERVICES } from "@/lib/web-services";
import { eventDraftSchema, eventDraftError } from "@/lib/event-draft";
import { zimbabweToday } from "@/lib/home-discovery";
import styles from "./dashboard.module.css";
function EventArtwork({ event }: { event: WorkspaceEvent }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={styles.eventArt}>
      {event.image_url && !failed ? (
        <Image
          src={event.image_url}
          alt=""
          fill
          unoptimized
          sizes="80px"
          onError={() => setFailed(true)}
        />
      ) : (
        <CalendarDays size={24} aria-hidden />
      )}
    </div>
  );
}
export default function DashboardPage() {
  const { user, isLoading, profileError, isOrganizer, isAdmin } = useAuth();
  const workspace = useOrganizerWorkspace(
    user && (isOrganizer || isAdmin) ? user.id : undefined,
  );
  const [eventFilter, setEventFilter] = useState("all");
  const [activeTab, setActiveTab] = useState<
    "overview" | "events" | "analytics" | "create"
  >("overview");
  const router = useRouter();
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("view") === "create") {
      const timer = window.setTimeout(() => setActiveTab("create"), 0);
      return () => clearTimeout(timer);
    }
  }, []);

  const [newEvent, setNewEvent] = useState({
    title: "",
    category: "Music",
    date: "",
    time: "",
    venue: "",
    city: "",
    price: "",
    capacity: "",
    description: "",
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [savedDraftId, setSavedDraftId] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState("");
  const [retainedImage, setRetainedImage] = useState("");
  const [formKey, setFormKey] = useState(0);
  const inventoryConfigured =
    !!editingId &&
    workspace.events.some(
      (event) => event.id === editingId && event.status === "changes_requested",
    );
  const draftIdRef = useRef<string | null>(null);
  const busyRef = useRef(false);
  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || busyRef.current) return;
    setFormError("");
    const parsed = eventDraftSchema.safeParse(newEvent);
    if (!parsed.success) {
      setFormError(
        parsed.error.issues[0]?.message || "Check your event details.",
      );
      return;
    }
    busyRef.current = true;
    setIsCreating(true);
    const eventId = editingId ?? draftIdRef.current ?? crypto.randomUUID();
    draftIdRef.current = eventId;
    try {
      let imageUrl = retainedImage;
      if (imageFile) {
        if (
          !["image/jpeg", "image/png", "image/webp"].includes(imageFile.type) ||
          imageFile.size > 5 * 1024 * 1024
        )
          throw new Error("Choose a JPG, PNG or WebP image up to 5 MB.");
        const ext = (
          {
            "image/jpeg": "jpg",
            "image/png": "png",
            "image/webp": "webp",
          } as Record<string, string>
        )[imageFile.type];
        const path = `${user.id}/${eventId}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage
          .from("events")
          .upload(path, imageFile, {
            upsert: false,
            contentType: imageFile.type,
          });
        if (error)
          throw new Error(
            "Your image couldn’t be uploaded. Your details are saved in this form; please retry.",
          );
        imageUrl = supabase.storage.from("events").getPublicUrl(path)
          .data.publicUrl;
        setRetainedImage(imageUrl);
        setImageFile(null);
      }
      const value = parsed.data;
      const payload = {
        title: value.title,
        category: value.category.toLowerCase(),
        category_label: value.category,
        date: value.date,
        time: value.time,
        venue: value.venue,
        venue_name: value.venue,
        city: value.city,
        description: value.description,
        capacity: value.capacity,
        price: value.price,
        image_url: imageUrl,
        starts_at: `${value.date}T${value.time}:00+02:00`,
        timezone: "Africa/Harare",
      };
      const result = editingId
        ? await supabase
            .from("events")
            .update(payload)
            .eq("id", editingId)
            .eq("organizer_id", user.id)
            .in("status", ["draft", "changes_requested"])
            .select("id")
            .single()
        : await supabase
            .from("events")
            .insert({
              ...payload,
              id: eventId,
              slug: `${
                value.title
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "-")
                  .replace(/^-|-$/g, "") || "event"
              }-${eventId.slice(0, 8)}`,
              organizer_id: user.id,
              created_by: user.id,
              organizer_name: user.name,
              status: "draft",
            })
            .select("id")
            .single();
      if (result.error) {
        setFormError(eventDraftError(result.error));
        return;
      }
      setSavedDraftId(result.data.id);
      toast.success("Draft saved. Submit it when you’re ready for review.");
      setEditingId(result.data.id);
      router.refresh();
      void workspace.refetch();
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : eventDraftError(error),
      );
    } finally {
      busyRef.current = false;
      setIsCreating(false);
    }
  };
  function editDraft(event: WorkspaceEvent) {
    if (busyRef.current) return;
    setEditingId(event.id);
    draftIdRef.current = event.id;
    setSavedDraftId(null);
    setFormError("");
    setRetainedImage(event.image_url ?? "");
    setImageFile(null);
    setFormKey((key) => key + 1);
    setNewEvent({
      title: event.title,
      category: event.category_label ?? "Music",
      date: event.date ?? "",
      time: event.time?.slice(0, 5) ?? "",
      venue: event.venue_name || event.venue || "",
      city: event.city ?? "",
      price: String(event.price ?? 0),
      capacity: String(event.capacity ?? ""),
      description: event.description ?? "",
    });
    setActiveTab("create");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function startNewDraft() {
    if (busyRef.current) return;
    setEditingId(null);
    draftIdRef.current = null;
    setSavedDraftId(null);
    setRetainedImage("");
    setImageFile(null);
    setFormError("");
    setFormKey((key) => key + 1);
    setNewEvent({
      title: "",
      category: "Music",
      date: "",
      time: "",
      venue: "",
      city: "",
      price: "",
      capacity: "",
      description: "",
    });
    setActiveTab("create");
  }

  const submitDraft = async (draftId = savedDraftId) => {
    if (!draftId || busyRef.current) return;
    busyRef.current = true;
    setIsCreating(true);
    try {
      const response = await fetch("/api/events/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId: draftId }),
      });
      const body = await response.json().catch(() => ({
        error: "We couldn’t submit the event. Please retry.",
      }));
      if (!response.ok)
        throw new Error(body.error || "Could not submit event.");
      toast.success(
        body.notificationQueued
          ? "Event submitted for super-admin review."
          : "Event submitted; notification delivery is queued for retry.",
      );
      setSavedDraftId(null);
      setEditingId(null);
      draftIdRef.current = null;
      void workspace.refetch();
      setActiveTab("events");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not submit event.",
      );
    } finally {
      busyRef.current = false;
      setIsCreating(false);
    }
  };

  if (isLoading)
    return (
      <div className={styles.page}>
        <div
          className={`container ${styles.content}`}
          role="status"
          aria-label="Loading organiser workspace"
        >
          <div className={styles.skeleton}>
            <span />
            <span />
          </div>
        </div>
      </div>
    );
  if (!user || profileError || (!isOrganizer && !isAdmin))
    return (
      <div className={styles.page}>
        <div className={`container ${styles.content}`}>
          <section className={`${styles.panel} ${styles.gated}`}>
            <ShieldCheck size={32} />
            <span className="ft-eyebrow">FUTURE TIMES ORGANISERS</span>
            <h1>
              {!user
                ? "Your next event starts here."
                : profileError
                  ? "Let’s verify your account."
                  : "Organiser access required."}
            </h1>
            <p>
              {!user
                ? "Sign in to plan your events, manage admissions and keep every detail together."
                : profileError
                  ? "We couldn’t verify your organiser profile. Please retry to continue."
                  : "Organiser access is assigned by an administrator after your event and identity are verified."}
            </p>
            {!user ? (
              <Link href="/login?next=/dashboard" className={styles.primary}>
                Sign in <ArrowUpRight size={16} />
              </Link>
            ) : profileError ? (
              <button
                onClick={() => window.location.reload()}
                className={styles.primary}
              >
                <RefreshCw size={16} />
                Retry verification
              </button>
            ) : (
              <Link href="/profile" className={styles.primary}>
                View your profile <ArrowUpRight size={16} />
              </Link>
            )}
          </section>
        </div>
      </div>
    );
  const summary = organizerSummary(workspace.events, workspace.tickets);
  const stats = [
    {
      label: "Your events",
      value: summary.events,
      icon: CalendarDays,
      detail: "Drafts, submissions and published events",
      unavailable: !!workspace.error,
    },
    {
      label: "Published",
      value: summary.published,
      icon: LayoutDashboard,
      detail: "Events currently published",
      unavailable: !!workspace.error,
    },
    {
      label: "Admissions",
      value: summary.issued,
      icon: Ticket,
      detail: "Active and checked-in tickets",
      unavailable: !!workspace.error || !!workspace.ticketError,
    },
    {
      label: "Checked in",
      value: summary.checkedIn,
      icon: Users,
      detail: "Admissions verified at the gate",
      unavailable: !!workspace.error || !!workspace.ticketError,
    },
  ];
  const tabs = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "events", label: "My events", icon: CalendarDays },
    { id: "analytics", label: "Insights", icon: BarChart3 },
    { id: "create", label: "Create event", icon: FilePlus2 },
  ] as const;
  const filteredEvents = workspace.events.filter(
    (event) => eventFilter === "all" || event.status === eventFilter,
  );
  function eventCard(event: WorkspaceEvent) {
    const status = EVENT_STATUSES[event.status] ?? {
      label: event.status.replaceAll("_", " "),
      tone: "muted",
    };
    const counts = summary.byEvent[event.id];
    return (
      <article key={event.id} className={styles.eventCard}>
        <EventArtwork event={event} />
        <div className={styles.eventBody}>
          <span className={styles.status} data-tone={status.tone}>
            {status.label}
          </span>
          <h3>{event.title}</h3>
          <div className={styles.eventMeta}>
            <span>
              <CalendarDays size={14} />
              {event.date
                ? new Date(`${event.date}T12:00:00+02:00`).toLocaleDateString(
                    "en-GB",
                    {
                      timeZone: "Africa/Harare",
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    },
                  )
                : "Date to be announced"}
              {event.time ? ` · ${event.time.slice(0, 5)}` : ""}
            </span>
            <span>
              <MapPin size={14} />
              {[event.venue_name || event.venue, event.city]
                .filter(Boolean)
                .join(", ") || "Venue to be announced"}
            </span>
            {!workspace.ticketError && (
              <span>
                <Ticket size={14} />
                {counts?.issued ?? 0} tickets · {counts?.checkedIn ?? 0} checked
                in
              </span>
            )}
          </div>
          {event.organizer_notes && (
            <p className={styles.reviewNote}>{event.organizer_notes}</p>
          )}
          {event.review_notes && (
            <p className={styles.reviewNote}>
              <strong>Review feedback:</strong> {event.review_notes}
            </p>
          )}
          <div className={styles.eventActions}>
            {["draft", "changes_requested"].includes(event.status) && (
              <button
                className={styles.secondary}
                disabled={isCreating}
                onClick={() => editDraft(event)}
              >
                Edit event <ArrowUpRight size={14} />
              </button>
            )}
            {event.status === "published" && (
              <Link
                className={styles.secondary}
                href={`/events/${event.slug || event.id}`}
              >
                View event <ArrowUpRight size={14} />
              </Link>
            )}
            {["draft", "changes_requested"].includes(event.status) && (
              <button
                className={styles.secondary}
                disabled={isCreating}
                onClick={() => void submitDraft(event.id)}
              >
                <Send size={14} />
                Submit for review
              </button>
            )}
          </div>
        </div>
      </article>
    );
  }
  function eventContent(limit?: number) {
    if (workspace.loading)
      return (
        <div
          className={styles.eventList}
          role="status"
          aria-label="Loading your events"
        >
          {[0, 1].map((i) => (
            <div className={styles.skeleton} key={i}>
              <span />
              <span />
            </div>
          ))}
        </div>
      );
    if (workspace.error)
      return <p>Refresh the workspace to load your events.</p>;
    const selected = limit ? workspace.events.slice(0, limit) : filteredEvents;
    return selected.length ? (
      <div className={limit ? styles.eventList : styles.eventGrid}>
        {selected.map(eventCard)}
      </div>
    ) : (
      <div className={styles.empty}>
        <CalendarDays size={32} />
        <h3>
          {eventFilter === "all"
            ? "Make your next moment."
            : "No events in this view."}
        </h3>
        <p>
          {eventFilter === "all"
            ? "Create a draft, add the details and send it to our team for review."
            : "Choose another status to see more of your events."}
        </p>
        {eventFilter === "all" ? (
          <button className={styles.primary} onClick={startNewDraft}>
            <Plus size={16} />
            Create your first event
          </button>
        ) : (
          <button
            className={styles.secondary}
            onClick={() => setEventFilter("all")}
          >
            View all events
          </button>
        )}
      </div>
    );
  }
  const error = workspace.error || workspace.ticketError;
  return (
    <div className={styles.page}>
      <div className={`container ${styles.content}`}>
        <header className={styles.heading}>
          <div>
            <span className="ft-eyebrow">FROM THE IDEA TO THE ENCORE</span>
            <h1>
              Organiser <span>workspace.</span>
            </h1>
            <p>
              Welcome back, {user.name?.split(" ")[0] || "there"}. Your events,
              your guests and everything that makes it happen.
            </p>
          </div>
          <div className={styles.headerActions}>
            <Link href="/checkin" className={styles.secondary}>
              <QrCode size={16} />
              Check in
            </Link>
            <button className={styles.primary} onClick={startNewDraft}>
              <Plus size={16} />
              Create event
            </button>
          </div>
        </header>
        <div className={styles.stats}>
          {stats.map(({ label, value, icon: Icon, detail, unavailable }) => (
            <section className={styles.stat} key={label}>
              <div>
                <span>{label}</span>
                <Icon size={18} />
              </div>
              <strong
                aria-label={`${label}: ${workspace.loading ? "loading" : unavailable ? "unavailable" : value}`}
              >
                {workspace.loading
                  ? "…"
                  : unavailable
                    ? "—"
                    : value.toLocaleString()}
              </strong>
              <small>{detail}</small>
            </section>
          ))}
        </div>
        <div className={styles.toolbar}>
          <nav className={styles.tabs} aria-label="Organiser workspace views">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                aria-pressed={activeTab === id}
                onClick={() => setActiveTab(id)}
              >
                <Icon size={16} />
                {label}
              </button>
            ))}
          </nav>
          <button
            className={styles.refresh}
            aria-label="Refresh organiser workspace"
            disabled={workspace.loading}
            onClick={() => void workspace.refetch()}
          >
            <RefreshCw size={17} />
          </button>
        </div>
        {error && (
          <div className={styles.error} role="alert">
            <AlertCircle size={19} />
            <p>{error}</p>
            <button
              className={styles.secondary}
              onClick={() => void workspace.refetch()}
              disabled={workspace.loading}
            >
              Try again
            </button>
          </div>
        )}
        {activeTab === "overview" && (
          <>
            <div className={styles.overview}>
              <section className={styles.panel}>
                <div className={styles.panelHeading}>
                  <h2>Your latest events.</h2>
                  <button
                    onClick={() => {
                      setEventFilter("all");
                      setActiveTab("events");
                    }}
                  >
                    View all <ArrowRight size={14} className="inline" />
                  </button>
                </div>
                {eventContent(3)}
              </section>
              <aside className={styles.panel}>
                <div className={styles.welcome}>
                  <div className={styles.avatar}>
                    {user.initials || user.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <strong>{user.name}</strong>
                    <small>Your organiser account</small>
                  </div>
                </div>
                <p>
                  Keep the details together, from your first draft to the front
                  gate.
                </p>
                <div className={styles.checklist}>
                  <div>
                    <ClipboardList size={19} />
                    <div>
                      <strong>
                        {workspace.loading
                          ? "…"
                          : workspace.error
                            ? "—"
                            : summary.drafts}{" "}
                        drafts
                      </strong>
                      <p>
                        Build the event details before sending them for review.
                      </p>
                    </div>
                  </div>
                  <div>
                    <ShieldCheck size={19} />
                    <div>
                      <strong>
                        {workspace.loading
                          ? "…"
                          : workspace.error
                            ? "—"
                            : summary.inReview}{" "}
                        in review
                      </strong>
                      <p>
                        Publication follows approval from the Future Times team.
                      </p>
                    </div>
                  </div>
                  <div>
                    <QrCode size={19} />
                    <div>
                      <strong>Ready for your guests</strong>
                      <p>Use server-verified check-in for assigned events.</p>
                    </div>
                  </div>
                </div>
                <Link className={styles.secondary} href="/equipment-hire">
                  Plan your event setup <ArrowUpRight size={16} />
                </Link>
              </aside>
            </div>
            <section className={styles.services}>
              <div className={styles.sectionHeading}>
                <div>
                  <h2>Good events need a great setup.</h2>
                  <p>Six services, provided by the Future Times Events team.</p>
                </div>
                <Link href="/equipment-hire" className={styles.textButton}>
                  Explore all <ArrowUpRight size={15} />
                </Link>
              </div>
              <div className={styles.serviceGrid}>
                {WEB_SERVICES.map((service) => (
                  <Link
                    className={styles.serviceCard}
                    href={`/equipment-hire/${service.slug}`}
                    key={service.slug}
                  >
                    <div className={styles.serviceArt}>
                      <Image
                        src={service.image}
                        alt=""
                        fill
                        sizes="(max-width:640px) 45vw, (max-width:1024px) 28vw, 15vw"
                      />
                    </div>
                    <div>
                      <span>{service.name}</span>
                      <ArrowUpRight size={14} />
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          </>
        )}
        {activeTab === "events" && (
          <section>
            <div className={styles.eventToolbar}>
              <p>
                {workspace.loading
                  ? "Loading your events…"
                  : `${filteredEvents.length} ${filteredEvents.length === 1 ? "event" : "events"}`}
              </p>
              <label>
                <span className="sr-only">Event status</span>
                <select
                  value={eventFilter}
                  onChange={(event) => setEventFilter(event.target.value)}
                >
                  <option value="all">All statuses</option>
                  {[
                    ...new Set(workspace.events.map((event) => event.status)),
                  ].map((status) => (
                    <option key={status} value={status}>
                      {EVENT_STATUSES[status]?.label ||
                        status.replaceAll("_", " ")}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {eventContent()}
          </section>
        )}
        {activeTab === "analytics" && (
          <section className={styles.insights}>
            <div className={styles.panel}>
              <div className={styles.panelHeading}>
                <div>
                  <h2>A little insight. Better events.</h2>
                  <p>
                    Admissions issued in the last 14 days, in Zimbabwe time.
                  </p>
                </div>
              </div>
              {workspace.loading ? (
                <p role="status">Loading ticket activity…</p>
              ) : error ? (
                <p>Refresh to load verified ticket activity.</p>
              ) : summary.activity.some((day) => day.tickets > 0) ? (
                <div className={styles.chart}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={summary.activity}
                      margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
                    >
                      <CartesianGrid stroke="var(--border)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: "var(--text-muted)" }}
                        minTickGap={24}
                      />
                      <YAxis
                        allowDecimals={false}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                      />
                      <Tooltip
                        contentStyle={{
                          background: "var(--bg-card)",
                          border: "1px solid var(--border)",
                          borderRadius: 12,
                          fontSize: 12,
                        }}
                        cursor={{ fill: "var(--bg-secondary)" }}
                      />
                      <Bar
                        dataKey="tickets"
                        name="Admissions"
                        fill="var(--accent)"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={32}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className={styles.empty}>
                  <BarChart3 size={28} />
                  <h3>Your activity will build here.</h3>
                  <p>
                    No active or checked-in tickets were issued during this
                    period.
                  </p>
                </div>
              )}
            </div>
            <div className={styles.insightGrid}>
              <div className={styles.panel}>
                <h2>Your admission picture.</h2>
                <div className={styles.breakdown}>
                  <div>
                    <span>Ready for entry</span>
                    <strong>
                      {error || workspace.loading
                        ? "—"
                        : summary.issued - summary.checkedIn}
                    </strong>
                  </div>
                  <div>
                    <span>Checked in</span>
                    <strong>
                      {error || workspace.loading ? "—" : summary.checkedIn}
                    </strong>
                  </div>
                  <div>
                    <span>Total valid admissions</span>
                    <strong>
                      {error || workspace.loading ? "—" : summary.issued}
                    </strong>
                  </div>
                </div>
                <p className={styles.insightNote}>
                  Cancelled and revoked tickets are excluded. Counts come from
                  your events’ ticket records.
                </p>
              </div>
              <div className={styles.panel}>
                <h2>At the front gate.</h2>
                <p className={styles.insightNote}>
                  Check-in confirms each admission against the server before
                  entry. Open the scanner for events assigned to your account.
                </p>
                <Link className={`${styles.secondary} mt-6`} href="/checkin">
                  <QrCode size={16} />
                  Open check-in
                </Link>
              </div>
            </div>
          </section>
        )}
        {activeTab === "create" && (
          <div className={styles.createLayout}>
            <section className={styles.panel}>
              <div className={styles.panelHeading}>
                <div>
                  <h2>
                    {editingId ? "Make it even better." : "Make it an event."}
                  </h2>
                  <p>Save a draft, then submit it for review.</p>
                </div>
              </div>
              <form
                key={formKey}
                className={styles.form}
                onSubmit={handleCreateEvent}
                onChangeCapture={() => setSavedDraftId(null)}
              >
                {formError && (
                  <div className={styles.error} role="alert">
                    <AlertCircle size={18} />
                    <p>{formError}</p>
                  </div>
                )}
                <fieldset disabled={isCreating}>
                  <label>
                    Event name
                    <input
                      value={newEvent.title}
                      onChange={(event) =>
                        setNewEvent({ ...newEvent, title: event.target.value })
                      }
                      placeholder="Give your next good time a name"
                      required
                      maxLength={200}
                    />
                  </label>
                  <label>
                    Event image
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(event) => {
                        const file = event.target.files?.[0] ?? null;
                        if (
                          file &&
                          (!["image/jpeg", "image/png", "image/webp"].includes(
                            file.type,
                          ) ||
                            file.size > 5 * 1024 * 1024)
                        ) {
                          toast.error(
                            "Choose a JPG, PNG or WebP image up to 5 MB.",
                          );
                          event.target.value = "";
                          setImageFile(null);
                          return;
                        }
                        setImageFile(file);
                      }}
                    />
                    <small>
                      <ImagePlus size={12} className="inline" />{" "}
                      {imageFile
                        ? imageFile.name
                        : "Choose a JPG, PNG or WebP image, up to 5 MB."}
                    </small>
                  </label>
                  <label>
                    Category
                    <select
                      value={newEvent.category}
                      onChange={(event) =>
                        setNewEvent({
                          ...newEvent,
                          category: event.target.value,
                        })
                      }
                    >
                      {[
                        "Music",
                        "Sports",
                        "Community",
                        "Festival",
                        "Expo",
                        "Arts",
                        "Nightlife",
                        "Business",
                      ].map((category) => (
                        <option key={category}>{category}</option>
                      ))}
                    </select>
                  </label>
                  <div className={styles.formRow}>
                    <label>
                      Date
                      <input
                        type="date"
                        min={zimbabweToday()}
                        value={newEvent.date}
                        onChange={(event) =>
                          setNewEvent({ ...newEvent, date: event.target.value })
                        }
                        required
                      />
                    </label>
                    <label>
                      Time
                      <input
                        type="time"
                        value={newEvent.time}
                        onChange={(event) =>
                          setNewEvent({ ...newEvent, time: event.target.value })
                        }
                        required
                      />
                    </label>
                  </div>
                  <div className={styles.formRow}>
                    <label>
                      Venue
                      <input
                        value={newEvent.venue}
                        onChange={(event) =>
                          setNewEvent({
                            ...newEvent,
                            venue: event.target.value,
                          })
                        }
                        placeholder="Venue name or address"
                        required
                        maxLength={200}
                      />
                    </label>
                    <label>
                      City
                      <CityOptions id="event-city-options" />
                      <input
                        list="event-city-options"
                        value={newEvent.city}
                        onChange={(event) =>
                          setNewEvent({ ...newEvent, city: event.target.value })
                        }
                        placeholder="e.g. Harare"
                        required
                        maxLength={100}
                      />
                    </label>
                  </div>
                  <div className={styles.formRow}>
                    <label>
                      Ticket price (USD)
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        readOnly={inventoryConfigured}
                        value={newEvent.price}
                        onChange={(event) =>
                          setNewEvent({
                            ...newEvent,
                            price: event.target.value,
                          })
                        }
                        placeholder="0 for free entry"
                        required
                      />
                    </label>
                    <label>
                      Capacity
                      <input
                        type="number"
                        min="1"
                        step="1"
                        readOnly={inventoryConfigured}
                        value={newEvent.capacity}
                        onChange={(event) =>
                          setNewEvent({
                            ...newEvent,
                            capacity: event.target.value,
                          })
                        }
                        placeholder="How many guests?"
                        required
                      />
                    </label>
                  </div>
                  {inventoryConfigured && (
                    <p className={styles.reviewNote}>
                      Ticket inventory is already configured. Contact the Future
                      Times team to change price or capacity.
                    </p>
                  )}
                  <label>
                    About the event
                    <textarea
                      rows={5}
                      value={newEvent.description}
                      onChange={(event) =>
                        setNewEvent({
                          ...newEvent,
                          description: event.target.value,
                        })
                      }
                      placeholder="Tell people what they can look forward to"
                      required
                      maxLength={10000}
                    />
                  </label>
                </fieldset>
                {savedDraftId && (
                  <div className={styles.draftNotice} role="status">
                    <strong>Draft saved.</strong>
                    <p>
                      Your event is saved to your account. Send it to the Future
                      Times team when you’re ready for review.
                    </p>
                    <button
                      className={styles.secondary}
                      disabled={isCreating}
                      type="button"
                      onClick={() => void submitDraft()}
                    >
                      <Send size={16} />
                      Submit saved draft for review
                    </button>
                  </div>
                )}
                <div className={styles.formActions}>
                  <button
                    type="button"
                    className={styles.secondary}
                    onClick={() => setActiveTab("overview")}
                  >
                    Back to overview
                  </button>
                  <button
                    type="submit"
                    disabled={isCreating}
                    className={styles.primary}
                  >
                    {isCreating
                      ? "Saving…"
                      : editingId
                        ? "Save changes"
                        : "Save draft"}
                    <ArrowRight size={16} />
                  </button>
                </div>
              </form>
            </section>
            <aside className={styles.panel}>
              <span className="ft-eyebrow">A GOOD PLAN STARTS HERE</span>
              <div className={styles.checklist}>
                <div>
                  <CheckCircle2 size={19} />
                  <div>
                    <strong>Set the scene</strong>
                    <p>
                      Use a clear image, a useful description and the correct
                      venue.
                    </p>
                  </div>
                </div>
                <div>
                  <CalendarDays size={19} />
                  <div>
                    <strong>Keep the details clear</strong>
                    <p>Event dates and times use Zimbabwe time (CAT).</p>
                  </div>
                </div>
                <div>
                  <ShieldCheck size={19} />
                  <div>
                    <strong>Review before going live</strong>
                    <p>
                      A draft is private to your workflow. Publication follows
                      the existing approval process.
                    </p>
                  </div>
                </div>
              </div>
              <Link className={styles.textButton} href="/equipment-hire">
                Explore our event services <ArrowUpRight size={16} />
              </Link>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
