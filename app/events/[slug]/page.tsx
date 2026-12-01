"use client";

import EventDirections from "@/components/events/EventDirections";
import EventLike from "@/components/events/EventLike";
import FollowOrganizer from "@/components/events/FollowOrganizer";
import EventExtras from "@/components/events/EventExtras";
import EventVenueMap from "@/components/events/EventVenueMap";
import { useEffect, useState } from "react";
import SaveEventButton from "@/components/events/EventSave";
import { eventBookingState, eventCalendar } from "@/lib/event-detail";
import styles from "./event-detail.module.css";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  MapPin,
  Mail,
  Share2,
  ShieldCheck,
  Ticket,
} from "lucide-react";
import TicketClaimForm, {
  type ClaimableTicketType,
  type TicketClaimReference,
} from "@/components/events/TicketClaimForm";
import WhosGoing from "@/components/events/WhosGoing";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import {
  formatEventDate,
  formatEventDateTimeRange,
  formatEventTime,
} from "@/lib/dateUtils";

interface EventFaq {
  id: string;
  question: string;
  answer: string;
  sort_order: number;
}

interface EventSponsor {
  id: string;
  name: string;
  logo_url: string | null;
  website_url: string | null;
  tier: string;
  sort_order: number;
}

interface EventScheduleItem {
  id: string;
  title: string;
  description: string | null;
  performer: string | null;
  starts_at: string;
  ends_at: string | null;
  stage: string | null;
  sort_order: number;
}

interface EventData {
  id: string;
  title: string;
  subtitle: string | null;
  description: string;
  long_description: string;
  category: string;
  category_label: string;
  date: string | null;
  time: string | null;
  end_time: string | null;
  starts_at: string;
  ends_at: string | null;
  doors_open_at: string | null;
  timezone: string;
  venue_name: string;
  venue: string | null;
  address: string;
  city: string;
  lat: number | null;
  lng: number | null;
  image_url: string | null;
  landscape_image_url: string | null;
  cover_image_url: string | null;
  capacity: number;
  attendees: number;
  status: string;
  dress_code: string | null;
  age_guidance: string | null;
  event_rules: string | null;
  organizer_name: string;
  contact_email: string | null;
  ticket_types: ClaimableTicketType[];
  event_faqs: EventFaq[];
  event_sponsors: EventSponsor[];
  event_schedule_items: EventScheduleItem[];
}

interface ClaimedTicketReference {
  ticketId: string;
  ticketNumber: string;
}

interface EventFetchResult {
  event: EventData | null;
  relatedDataErrors: string[];
}

class EventLoadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EventLoadError";
  }
}

interface BookingPanelProps {
  event: EventData;
  ticketTypes: ClaimableTicketType[];
  isCompleted: boolean;
  isSoldOut: boolean;
  priceLabel: string;
  availabilityLabel: string;
  dateTimeRange: string;
  claimedTickets: ClaimedTicketReference[];
  claimRequiresQrReissue: boolean;
  closedLabel?: string;
  closedDetail?: string;
  onSuccess: (
    tickets: TicketClaimReference[],
    options: { requiresQrReissue: boolean; ticketTypeId?: string },
  ) => void;
}

function formatPrice(value: number): string {
  if (value === 0) return "Free";

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function normalizeCoordinate(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatTimeValue(value?: string | null): string {
  if (!value) return "Time to be announced";

  if (!value.includes("T")) {
    return formatEventTime(value);
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Time to be announced";

  return new Intl.DateTimeFormat("en-ZW", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Africa/Harare",
  }).format(parsed);
}

function renderFormattedEventDescription(text: string) {
  if (!text) return null;

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const elements: React.ReactNode[] = [];
  let bulletGroup: string[] = [];

  const flushBullets = (keyPrefix: string) => {
    if (bulletGroup.length > 0) {
      elements.push(
        <ul
          key={`${keyPrefix}-ul`}
          className="mt-2 mb-4 space-y-2 pl-5 list-disc text-sm sm:text-base leading-relaxed text-[var(--text-secondary)]"
        >
          {bulletGroup.map((bullet, idx) => (
            <li key={`${keyPrefix}-li-${idx}`}>{bullet}</li>
          ))}
        </ul>,
      );
      bulletGroup = [];
    }
  };

  lines.forEach((line, idx) => {
    if (/^[-*•]\s+/.test(line)) {
      bulletGroup.push(line.replace(/^[-*•]\s+/, ""));
      return;
    }

    flushBullets(`bullets-${idx}`);

    const boldHeadingMatch = line.match(/^\*\*(.+?)\*\*:?$/);
    if (boldHeadingMatch) {
      const headingText = boldHeadingMatch[1].trim();
      elements.push(
        <h3
          key={`h3-${idx}`}
          className="mt-5 mb-2 font-bold text-base sm:text-lg text-[var(--text)] tracking-tight"
        >
          {headingText}
        </h3>,
      );
      return;
    }

    const cleanedLine = line.replace(/\*\*(.*?)\*\*/g, "$1");
    elements.push(
      <p
        key={`p-${idx}`}
        className="mt-3 text-sm sm:text-base leading-relaxed text-[var(--text-secondary)]"
      >
        {cleanedLine}
      </p>,
    );
  });

  flushBullets("final-bullets");

  return <div className="space-y-1">{elements}</div>;
}

function normalizeTicketType(
  ticketType: ClaimableTicketType,
): ClaimableTicketType {
  return {
    ...ticketType,
    description: ticketType.description ?? null,
    price: Number(ticketType.price) || 0,
    quantity_available: Math.max(0, Number(ticketType.quantity_available) || 0),
    claim_limit_per_contact: Math.max(
      1,
      Number(ticketType.claim_limit_per_contact) || 1,
    ),
    claim_opens_at: ticketType.claim_opens_at ?? null,
    claim_closes_at: ticketType.claim_closes_at ?? null,
    is_active: ticketType.is_active !== false,
    is_visible: ticketType.is_visible !== false,
    sort_order: Number(ticketType.sort_order) || 0,
  };
}

function normalizeEventData(value: unknown): EventData | null {
  if (!value || typeof value !== "object") return null;

  const raw = value as Partial<EventData>;
  if (!raw.id || !raw.title) return null;

  const venueName =
    raw.venue_name?.trim() || raw.venue?.trim() || "Venue to be announced";
  const date = raw.date ?? (raw.starts_at ? raw.starts_at.slice(0, 10) : null);
  const time = raw.time ?? null;
  const startsAt =
    raw.starts_at || (date ? `${date}T${time || "00:00:00"}+02:00` : "");

  const ticketTypes = Array.isArray(raw.ticket_types)
    ? raw.ticket_types
        .map(normalizeTicketType)
        .sort(
          (first, second) => (first.sort_order ?? 0) - (second.sort_order ?? 0),
        )
    : [];

  return {
    id: raw.id,
    title: raw.title,
    subtitle: raw.subtitle ?? null,
    description: raw.description ?? "",
    long_description: raw.long_description ?? "",
    category: raw.category ?? "lounge",
    category_label: raw.category_label ?? raw.category ?? "Event",
    date,
    time,
    end_time: raw.end_time ?? null,
    starts_at: startsAt,
    ends_at: raw.ends_at ?? null,
    doors_open_at: raw.doors_open_at ?? null,
    timezone: raw.timezone ?? "Africa/Harare",
    venue_name: venueName,
    venue: raw.venue ?? null,
    address: raw.address ?? "",
    city: raw.city ?? "",
    lat: normalizeCoordinate(raw.lat),
    lng: normalizeCoordinate(raw.lng),
    image_url: raw.image_url ?? null,
    landscape_image_url: raw.landscape_image_url ?? null,
    cover_image_url: raw.cover_image_url ?? null,
    capacity: Math.max(0, Number(raw.capacity) || 0),
    attendees: Math.max(0, Number(raw.attendees) || 0),
    status: raw.status ?? "published",
    dress_code: raw.dress_code ?? null,
    age_guidance: raw.age_guidance ?? null,
    event_rules: raw.event_rules ?? null,
    organizer_name: raw.organizer_name?.trim() || "Future Times Events",
    contact_email: raw.contact_email ?? null,
    ticket_types: ticketTypes,
    event_faqs: Array.isArray(raw.event_faqs) ? raw.event_faqs : [],
    event_sponsors: Array.isArray(raw.event_sponsors) ? raw.event_sponsors : [],
    event_schedule_items: Array.isArray(raw.event_schedule_items)
      ? raw.event_schedule_items
      : [],
  };
}

async function fetchEvent(slug: string): Promise<EventFetchResult> {
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      slug,
    );
  const supabase = getSupabaseBrowserClient();

  let query = supabase
    .from("events")
    .select("*")
    .in("status", ["published", "sold_out", "completed", "postponed"]);

  query = isUuid ? query.eq("id", slug) : query.eq("slug", slug);

  const { data: eventRow, error: eventError } = await query.maybeSingle();
  if (eventError) {
    throw new EventLoadError(eventError.message);
  }
  if (!eventRow) {
    return { event: null, relatedDataErrors: [] };
  }

  const [ticketTypesResult, faqsResult, sponsorsResult, scheduleResult] =
    await Promise.all([
      supabase
        .from("ticket_types")
        .select("*")
        .eq("event_id", eventRow.id)
        .order("sort_order", { ascending: true }),
      supabase
        .from("event_faqs")
        .select("*")
        .eq("event_id", eventRow.id)
        .order("sort_order", { ascending: true }),
      supabase
        .from("event_sponsors")
        .select("*")
        .eq("event_id", eventRow.id)
        .order("sort_order", { ascending: true }),
      supabase
        .from("event_schedule_items")
        .select("*")
        .eq("event_id", eventRow.id)
        .order("sort_order", { ascending: true }),
    ]);

  const relatedDataErrors = [
    ticketTypesResult.error ? "ticket availability" : null,
    faqsResult.error ? "frequently asked questions" : null,
    sponsorsResult.error ? "event partners" : null,
    scheduleResult.error ? "event schedule" : null,
  ].filter((label): label is string => Boolean(label));

  const event = normalizeEventData({
    ...eventRow,
    ticket_types: ticketTypesResult.data ?? [],
    event_faqs: faqsResult.data ?? [],
    event_sponsors: sponsorsResult.data ?? [],
    event_schedule_items: scheduleResult.data ?? [],
  });

  if (!event) {
    throw new EventLoadError("The event response was incomplete.");
  }

  return { event, relatedDataErrors };
}

function BookingPanel({
  event,
  ticketTypes,
  isCompleted,
  isSoldOut,
  priceLabel,
  availabilityLabel,
  dateTimeRange,
  claimedTickets,
  claimRequiresQrReissue,
  onSuccess,
  closedLabel,
  closedDetail,
}: BookingPanelProps) {
  return (
    <section className={styles.panel} aria-labelledby="booking-panel-title">
      <div className={styles.bookingTitle}>
        <h2 id="booking-panel-title">Your next good time.</h2>
        <Ticket size={22} aria-hidden />
      </div>
      {claimedTickets.length > 0 ? (
        <div role="status" aria-live="polite">
          <CheckCircle2
            size={32}
            style={{ color: "var(--accent)", marginBottom: 16 }}
            aria-hidden
          />
          <h3>
            {claimRequiresQrReissue
              ? "Already reserved."
              : "You’re on the list."}
          </h3>
          <p className={styles.muted} style={{ margin: "12px 0 20px" }}>
            {claimRequiresQrReissue
              ? "Open your wallet to recover the secure QR for your booking."
              : `${claimedTickets.length} ${claimedTickets.length === 1 ? "ticket is" : "tickets are"} ready. Keep your QR handy for the gate.`}
          </p>
          {claimRequiresQrReissue ? (
            <Link href="/tickets" className={styles.primary}>
              Open ticket wallet <ArrowUpRight size={16} />
            </Link>
          ) : (
            <div className={styles.ticketLinks}>
              {claimedTickets.map((ticket) => (
                <Link href={`/ticket/${ticket.ticketId}`} key={ticket.ticketId}>
                  <span>{ticket.ticketNumber}</span>
                  <ArrowUpRight size={16} />
                </Link>
              ))}
            </div>
          )}
        </div>
      ) : isCompleted || isSoldOut ? (
        <div role="status">
          <h3>
            {closedLabel ||
              (isCompleted ? "Event ended" : "No tickets available")}
          </h3>
          <p className={styles.muted} style={{ margin: "12px 0 20px" }}>
            {closedDetail ||
              "Reservations are not currently available for this event."}
          </p>
          <Link href="/events" className={styles.button}>
            Discover more events <ArrowUpRight size={16} />
          </Link>
        </div>
      ) : (
        <>
          <div className={styles.bookingPrice}>
            <strong>{priceLabel}</strong>
            <span>{availabilityLabel}</span>
          </div>
          <p className={styles.muted} style={{ marginBottom: 24 }}>
            {dateTimeRange} · {event.venue_name}
          </p>
          <TicketClaimForm
            event={event}
            ticketTypes={ticketTypes}
            onSuccess={onSuccess}
          />
        </>
      )}
      <p className={styles.bookingNote}>
        <ShieldCheck size={15} />
        <span>
          Each admission has its own QR code. Keep yours private and ready for
          check-in.
        </span>
      </p>
    </section>
  );
}

export default function EventSlugPage() {
  const params = useParams();
  const slug = params?.slug as string;

  const [event, setEvent] = useState<EventData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [relatedDataErrors, setRelatedDataErrors] = useState<string[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const [shareStatus, setShareStatus] = useState("");
  const [heroFailed, setHeroFailed] = useState(false);
  const [claimedTickets, setClaimedTickets] = useState<
    ClaimedTicketReference[]
  >([]);
  const [claimRequiresQrReissue, setClaimRequiresQrReissue] = useState(false);

  useEffect(() => {
    if (!slug) return;

    let ignore = false;

    async function fetchData() {
      setLoading(true);
      setNotFound(false);
      setLoadError(null);
      setRelatedDataErrors([]);

      try {
        const { event: loadedEvent, relatedDataErrors: relatedErrors } =
          await fetchEvent(slug);
        if (ignore) return;

        if (!loadedEvent) {
          setEvent(null);
          setNotFound(true);
        } else {
          setClaimedTickets([]);
          setClaimRequiresQrReissue(false);
          setNotFound(false);
          setRelatedDataErrors(relatedErrors);
          setHeroFailed(false);
          setEvent(loadedEvent);
        }
      } catch (error: unknown) {
        if (ignore) return;
        console.error("[Event detail] load failed:", error);
        setEvent(null);
        setNotFound(false);
        setLoadError(
          "We could not load this event right now. Check your connection and try again.",
        );
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    void fetchData();

    return () => {
      ignore = true;
    };
  }, [slug, reloadKey]);

  if (loading)
    return (
      <div className={styles.page}>
        <div
          className={`container ${styles.container}`}
          role="status"
          aria-label="Loading event"
        >
          <div className={styles.hero}>
            <div className={styles.loadingArt} />
            <div>
              <div className={styles.loadingLine} />
              <div className={styles.loadingLine} />
              <div className={styles.loadingLine} />
            </div>
          </div>
        </div>
      </div>
    );
  if (loadError)
    return (
      <div className={styles.page}>
        <div className="container">
          <section className={styles.empty} role="alert">
            <Ticket size={36} />
            <h1>A small pause.</h1>
            <p>{loadError}</p>
            <button
              className={styles.primary}
              onClick={() => setReloadKey((key) => key + 1)}
            >
              Try again
            </button>
          </section>
        </div>
      </div>
    );
  if (notFound || !event)
    return (
      <div className={styles.page}>
        <div className="container">
          <section className={styles.empty}>
            <Ticket size={36} />
            <h1>This event isn’t available.</h1>
            <p>
              It may have moved or no longer be published. There are more good
              times to discover.
            </p>
            <Link href="/events" className={styles.primary}>
              Explore events <ArrowUpRight size={16} />
            </Link>
          </section>
        </div>
      </div>
    );

  const visibleTicketTypes = event.ticket_types.filter(
    (ticketType) => ticketType.is_active && ticketType.is_visible !== false,
  );
  const availableTicketTypes = visibleTicketTypes.filter(
    (ticketType) => ticketType.quantity_available > 0,
  );
  const availableTicketCount = availableTicketTypes.reduce(
    (total, ticketType) => total + ticketType.quantity_available,
    0,
  );
  const availablePrices = availableTicketTypes.map(
    (ticketType) => ticketType.price,
  );
  const minPrice =
    availablePrices.length > 0 ? Math.min(...availablePrices) : 0;
  const maxPrice =
    availablePrices.length > 0 ? Math.max(...availablePrices) : 0;
  const priceLabel =
    availablePrices.length === 0
      ? "Unavailable"
      : minPrice === 0 && maxPrice > 0
        ? "Free & paid"
        : minPrice === maxPrice
          ? formatPrice(minPrice)
          : `From ${formatPrice(minPrice)}`;
  const availabilityLabel =
    availableTicketCount === 1
      ? "1 ticket left"
      : `${availableTicketCount} tickets left`;
  const sales = eventBookingState(event);
  const isCompleted = sales.label === "Event ended";
  const isSoldOut =
    sales.closed ||
    visibleTicketTypes.length === 0 ||
    availableTicketTypes.length === 0;
  const formattedDate = formatEventDate(event.date, event.time);
  const formattedTime = formatEventTime(event.time);
  const formattedEndTime = event.end_time
    ? formatEventTime(event.end_time)
    : null;
  const dateTimeRange = formatEventDateTimeRange(
    event.date,
    event.time,
    event.end_time,
  );
  const mobileHeroImage =
    event.image_url || event.cover_image_url || event.landscape_image_url;
  const desktopHeroImage =
    event.landscape_image_url || event.cover_image_url || event.image_url;
  const hasCoordinates =
    typeof event.lat === "number" &&
    typeof event.lng === "number" &&
    Number.isFinite(event.lat) &&
    Number.isFinite(event.lng) &&
    Math.abs(event.lat) <= 90 &&
    Math.abs(event.lng) <= 180;
  const locationQuery = hasCoordinates
    ? `${event.lat},${event.lng}`
    : [event.venue_name, event.address, event.city].filter(Boolean).join(", ");
  const sortedSchedule = [...event.event_schedule_items].sort(
    (first, second) => {
      if (first.sort_order !== second.sort_order) {
        return first.sort_order - second.sort_order;
      }
      return (
        new Date(first.starts_at).getTime() -
        new Date(second.starts_at).getTime()
      );
    },
  );
  const sortedFaqs = [...event.event_faqs].sort(
    (first, second) => first.sort_order - second.sort_order,
  );
  const sortedSponsors = [...event.event_sponsors].sort(
    (first, second) => first.sort_order - second.sort_order,
  );
  const goodToKnow = [
    event.doors_open_at
      ? { label: "Doors open", value: formatTimeValue(event.doors_open_at) }
      : null,
    event.dress_code ? { label: "Dress code", value: event.dress_code } : null,
    event.age_guidance
      ? { label: "Age guidance", value: event.age_guidance }
      : null,
    event.event_rules
      ? { label: "Entry rules", value: event.event_rules }
      : null,
  ].filter((item): item is { label: string; value: string } => Boolean(item));

  const handleClaimSuccess = (
    tickets: TicketClaimReference[],
    options: { requiresQrReissue: boolean; ticketTypeId?: string },
  ) => {
    setClaimedTickets(
      tickets.map(({ ticketId, ticketNumber }) => ({
        ticketId,
        ticketNumber,
      })),
    );
    setClaimRequiresQrReissue(options.requiresQrReissue);

    if (!options.requiresQrReissue) {
      setEvent((current) => {
        if (!current) return current;
        return {
          ...current,
          attendees: current.attendees + tickets.length,
          ticket_types: current.ticket_types.map((ticketType) =>
            ticketType.id === options.ticketTypeId
              ? {
                  ...ticketType,
                  quantity_available: Math.max(
                    ticketType.quantity_available - tickets.length,
                    0,
                  ),
                }
              : ticketType,
          ),
        };
      });
    }
  };

  function downloadCalendar() {
    const contents = eventCalendar(
      event!,
      window.location.origin + window.location.pathname,
    );
    if (!contents) return;
    const url = URL.createObjectURL(
      new Blob([contents], { type: "text/calendar;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "future-times-event.ics";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setShareStatus("Calendar downloaded");
  }

  const handleShare = async () => {
    const shareData = {
      title: event.title,
      text: event.subtitle || `View ${event.title} on Future Times Events`,
      url: window.location.href,
    };

    try {
      if (typeof navigator.share === "function") {
        await navigator.share(shareData);
        setShareStatus("Shared");
        return;
      }

      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareData.url);
        setShareStatus("Link copied");
        return;
      }

      setShareStatus("Copy this page URL from your browser");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setShareStatus("Could not share this event");
    }
  };

  return (
    <div className={styles.page}>
      <article className={`container ${styles.container}`}>
        <div className={styles.breadcrumbs}>
          <Link href="/events">
            <ArrowLeft size={16} />
            All events
          </Link>
          <div className={styles.actions}>
            <SaveEventButton eventId={event.id} />
            <button
              className={styles.button}
              onClick={() => void handleShare()}
              aria-label="Share this event"
            >
              <Share2 size={17} />
              <span>{shareStatus === "Link copied" ? "Copied" : "Share"}</span>
            </button>
          </div>
        </div>
        <header className={styles.hero}>
          <div className={styles.art}>
            {(desktopHeroImage || mobileHeroImage) && !heroFailed ? (
              <Image
                unoptimized
                src={(desktopHeroImage || mobileHeroImage)!}
                alt={`${event.title} event artwork`}
                fill
                priority
                sizes="(max-width:640px) calc(100vw - 32px),(max-width:1200px) 44vw,520px"
                onError={() => setHeroFailed(true)}
              />
            ) : (
              <div className={styles.fallback}>
                <Ticket size={48} />
                <span>{event.category_label}</span>
              </div>
            )}
          </div>
          <div className={styles.heroCopy}>
            {mobileHeroImage && /^https?:\/\//.test(mobileHeroImage) && (
              <a className={styles.button} href={mobileHeroImage} target="_blank" rel="noopener noreferrer">
                View complete event poster
              </a>
            )}
            <div className={styles.category}>
              {event.category_label}
              {sales.closed && (
                <span className={styles.badge}>{sales.label}</span>
              )}
              {!sales.closed && isSoldOut && (
                <span className={styles.badge}>No tickets available</span>
              )}
            </div>
            <h1>{event.title}</h1>
            {event.subtitle && (
              <p className={styles.subtitle}>{event.subtitle}</p>
            )}
            <div className={styles.quickFacts}>
              <div className={styles.fact}>
                <CalendarDays size={20} />
                <div>
                  <strong>{formattedDate}</strong>
                  <span>
                    {formattedTime}
                    {formattedEndTime && formattedEndTime !== formattedTime
                      ? ` – ${formattedEndTime}`
                      : ""}{" "}
                    · Zimbabwe time (CAT)
                  </span>
                </div>
              </div>
              <div className={styles.fact}>
                <MapPin size={20} />
                <div>
                  <strong>{event.venue_name}</strong>
                  <span>
                    {[event.address, event.city].filter(Boolean).join(", ") ||
                      "Venue details to follow"}
                  </span>
                </div>
              </div>
            </div>
            <div className={styles.actions}>
              <EventLike eventId={event.id} />
              {!isCompleted &&
                !["cancelled", "postponed"].includes(event.status) &&
                Number.isFinite(Date.parse(event.starts_at)) && (
                  <button className={styles.button} onClick={downloadCalendar}>
                    <CalendarPlus size={16} />
                    Add to calendar
                  </button>
                )}
            </div>
            <div className={styles.heroFoot}>
              <div className={styles.price}>
                <small>{sales.closed ? "This event" : "Your admission"}</small>
                <strong>{sales.closed ? sales.label : priceLabel}</strong>
              </div>
              <a className={styles.primary} href="#ticket-form">
                {claimedTickets.length
                  ? "View your tickets"
                  : sales.closed || isSoldOut
                    ? "Ticket details"
                    : "Choose tickets"}
                <ArrowUpRight size={16} />
              </a>
            </div>
          </div>
        </header>
        <span className="sr-only" aria-live="polite">
          {shareStatus}
        </span>
        <nav className={styles.jump} aria-label="Event sections">
          <a href="#about-event">Overview</a>
          <a href="#ticket-form">Tickets</a>
          <a href="#event-location">Venue</a>
          {sortedSchedule.length > 0 && <a href="#event-lineup">Line-up</a>}
          <a href="#plan-your-visit">Food & rides</a>
          {sortedFaqs.length > 0 && <a href="#event-faqs">FAQs</a>}
        </nav>
        {relatedDataErrors.length > 0 && (
          <div className={styles.alert} role="status">
            Some extra event information couldn’t be loaded.{" "}
            <button
              onClick={() => setReloadKey((key) => key + 1)}
              style={{ fontWeight: 600, color: "var(--accent)" }}
            >
              Refresh details
            </button>
          </div>
        )}
        <div className={styles.layout}>
          <div className={styles.main}>
            <section className={styles.panel} id="about-event">
              <span className={styles.eyebrow}>THE EXPERIENCE</span>
              <h2>Make it a moment.</h2>
              <div className={styles.description}>
                {renderFormattedEventDescription(
                  event.long_description || event.description,
                ) || (
                  <p className={styles.muted}>
                    The organiser will share more about this experience soon.
                  </p>
                )}
              </div>
              <div className={styles.organiser}>
                <div className={styles.identity}>
                  <span className={styles.avatar} aria-hidden>
                    {event.organizer_name
                      .split(/\s+/)
                      .map((part) => part[0])
                      .slice(0, 2)
                      .join("")
                      .toUpperCase()}
                  </span>
                  <div>
                    <small>HOSTED BY</small>
                    <strong>{event.organizer_name}</strong>
                  </div>
                </div>
                <FollowOrganizer eventId={event.id} />
              </div>
            </section>
            <section className={styles.panel} aria-labelledby="good-to-know">
              <span className={styles.eyebrow}>BEFORE YOU GO</span>
              <h2 id="good-to-know">The useful details.</h2>
              <dl className={styles.factsGrid}>
                <div>
                  <dt>Date & time</dt>
                  <dd>{dateTimeRange}</dd>
                </div>
                <div>
                  <dt>Admission</dt>
                  <dd>{priceLabel}</dd>
                </div>
                {goodToKnow.map((item) => (
                  <div key={item.label}>
                    <dt>{item.label}</dt>
                    <dd>{item.value}</dd>
                  </div>
                ))}
              </dl>
              {event.contact_email && (
                <a
                  href={`mailto:${event.contact_email}`}
                  className={styles.button}
                  style={{ marginTop: 20 }}
                >
                  <Mail size={16} />
                  Contact organiser
                </a>
              )}
            </section>
            <section className={styles.panel} id="event-location">
              <span className={styles.eyebrow}>MEET YOU THERE</span>
              <h2>{event.venue_name}</h2>
              <p className={styles.muted}>
                {[event.address, event.city].filter(Boolean).join(", ")}
              </p>
              {locationQuery && <EventDirections destination={locationQuery} />}
              <Link className={styles.button} href={`/map?event=${event.id}`}>
                <MapPin size={16} />
                Explore the event map
                <ArrowUpRight size={16} />
              </Link>
              {hasCoordinates && (
                <div className={styles.mapWrap}>
                  <EventVenueMap
                    eventId={event.id}
                    latitude={event.lat!}
                    longitude={event.lng!}
                  />
                </div>
              )}
            </section>
            {sortedSchedule.length > 0 && (
              <section className={styles.panel} id="event-lineup">
                <span className={styles.eyebrow}>WHAT’S ON</span>
                <h2>The line-up.</h2>
                <ol className={styles.timeline}>
                  {sortedSchedule.map((item) => (
                    <li key={item.id}>
                      <time dateTime={item.starts_at}>
                        {formatTimeValue(item.starts_at)}
                      </time>
                      <div>
                        <h3>{item.title}</h3>
                        {item.performer && <p>{item.performer}</p>}
                        {item.description && <p>{item.description}</p>}
                        {item.stage && <p>{item.stage}</p>}
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            <div className={styles.community}>
              <WhosGoing eventId={event.id} />
            </div>
            {sortedFaqs.length > 0 && (
              <section className={styles.panel} id="event-faqs">
                <span className={styles.eyebrow}>A FEW THINGS TO KNOW</span>
                <h2>Your questions, answered.</h2>
                {sortedFaqs.map((faq) => (
                  <div className={styles.faq} key={faq.id}>
                    <button
                      aria-expanded={openFaqId === faq.id}
                      aria-controls={`answer-${faq.id}`}
                      id={`question-${faq.id}`}
                      onClick={() =>
                        setOpenFaqId((current) =>
                          current === faq.id ? null : faq.id,
                        )
                      }
                    >
                      {faq.question}
                      <ChevronDown size={18} />
                    </button>
                    <div
                      id={`answer-${faq.id}`}
                      role="region"
                      aria-labelledby={`question-${faq.id}`}
                      className={styles.faqAnswer}
                      hidden={openFaqId !== faq.id}
                    >
                      {faq.answer}
                    </div>
                  </div>
                ))}
              </section>
            )}
            {sortedSponsors.length > 0 && (
              <section className={styles.panel}>
                <span className={styles.eyebrow}>IN GOOD COMPANY</span>
                <h2>Our event partners.</h2>
                <div className={styles.partners}>
                  {sortedSponsors.map((sponsor) =>
                    /^https?:\/\//i.test(sponsor.website_url ?? "") ? (
                      <a
                        key={sponsor.id}
                        href={sponsor.website_url!}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {sponsor.name}
                        <ArrowUpRight size={14} />
                      </a>
                    ) : (
                      <span key={sponsor.id}>{sponsor.name}</span>
                    ),
                  )}
                </div>
              </section>
            )}
          </div>
          <aside
            className={styles.booking}
            id="ticket-form"
            aria-label="Event tickets"
          >
            <BookingPanel
              event={event}
              ticketTypes={visibleTicketTypes}
              isCompleted={isCompleted}
              isSoldOut={isSoldOut}
              priceLabel={priceLabel}
              availabilityLabel={availabilityLabel}
              dateTimeRange={dateTimeRange}
              claimedTickets={claimedTickets}
              claimRequiresQrReissue={claimRequiresQrReissue}
              onSuccess={handleClaimSuccess}
              closedLabel={sales.closed ? sales.label : undefined}
              closedDetail={sales.closed ? sales.detail : undefined}
            />
          </aside>
        </div>
        <div
          id="plan-your-visit"
          style={{ scrollMarginTop: "calc(var(--nav-h) + 24px)" }}
        >
          <EventExtras
            key={event.id}
            eventId={event.id}
            venue={event.venue_name}
            city={event.city}
            latitude={event.lat}
            longitude={event.lng}
          />
        </div>
      </article>
      <div
        className={styles.ticketBar}
        aria-label="Ticket action"
        data-event-ticket-bar
      >
        <div className={styles.ticketBarInner}>
          <div className={styles.price}>
            <small>
              {claimedTickets.length ? "YOUR TICKETS" : "ADMISSION · USD"}
            </small>
            <strong>
              {claimedTickets.length
                ? `${claimedTickets.length} reserved`
                : priceLabel}
            </strong>
          </div>
          {claimedTickets.length ? (
            <Link href={claimRequiresQrReissue ? "/tickets" : "#ticket-form"}>
              View tickets
              <ArrowUpRight size={16} />
            </Link>
          ) : sales.closed || isSoldOut ? (
            <span className={styles.closed}>
              {sales.closed ? sales.label : "No tickets available"}
            </span>
          ) : (
            <a href="#ticket-form">
              <Ticket size={17} />
              Choose tickets
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
