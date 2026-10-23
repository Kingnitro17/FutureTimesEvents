"use client";
import { webServiceForPackage } from "@/lib/web-services";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import HireArtwork from "./HireArtwork";
import { z } from "zod";
import { ArrowLeft, ArrowUpRight, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import {
  serviceSchema,
  availabilitySchema,
  hireDatesSchema,
  bookingRequestSchema,
  formatMoney,
  labelCategory,
  type HireService,
} from "@/lib/services";

export default function HireDetail({ id }: { id: string }) {
  const { user, isLoading } = useAuth();
  const [service, setService] = useState<HireService | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [events, setEvents] = useState<{ id: string; title: string }[]>([]);
  const [eventError, setEventError] = useState("");
  const [eventId, setEventId] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");
  const [available, setAvailable] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState("");
  const [bookingId, setBookingId] = useState("");
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (!z.string().uuid().safeParse(id).success) throw new Error();
        const { data, error } = await getSupabaseBrowserClient()
          .from("ft_services")
          .select("*")
          .eq("id", id)
          .eq("is_active", true)
          .maybeSingle();
        if (error || !data) throw new Error();
        const parsed = serviceSchema.parse(data);
        const offering = webServiceForPackage(parsed);
        if (!offering) throw new Error("Not currently offered");
        if (active) setService({ ...parsed, image_url: offering.image });
      } catch {
        if (active)
          setLoadError(
            "This service could not be loaded. It may no longer be available.",
          );
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id, attempt]);
  useEffect(() => {
    let active = true;
    if (!user) return;
    const userId = user.id;
    async function loadEvents() {
      try {
        const { data, error } = await getSupabaseBrowserClient()
          .from("events")
          .select("id,title")
          .eq("organizer_id", userId)
          .order("created_at", { ascending: false });
        if (error) throw error;
        const rows = z
          .array(z.object({ id: z.string().uuid(), title: z.string() }))
          .parse(data);
        if (active) setEvents(rows);
      } catch {
        if (active)
          setEventError(
            "We couldn’t load your events. Refresh this page to try again.",
          );
      }
    }
    void loadEvents();
    return () => {
      active = false;
    };
  }, [user]);
  async function checkOrRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busyRef.current || bookingId || !service) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      // Input times are explicitly Zimbabwe time, regardless of the browser timezone.
      const dates = hireDatesSchema.parse({
        start: new Date(`${start}:00+02:00`).toISOString(),
        end: new Date(`${end}:00+02:00`).toISOString(),
      });
      const client = getSupabaseBrowserClient();
      const { data, error: availabilityError } = await client.rpc(
        "check_service_availability",
        { p_service_id: id, p_start_time: dates.start, p_end_time: dates.end },
      );
      if (availabilityError)
        throw new Error("Availability could not be checked. Please try again.");
      const result = availabilitySchema.parse(data);
      setAvailable(result.available);
      if (result.available < quantity)
        throw new Error(
          `Only ${Math.max(0, result.available)} available for these dates. Try fewer items or different dates.`,
        );
      const submitter = (event.nativeEvent as SubmitEvent)
        .submitter as HTMLButtonElement | null;
      if (submitter?.value !== "request") return;
      const request = bookingRequestSchema.parse({
        serviceId: id,
        eventId,
        quantity,
        notes,
        ...dates,
      });
      const { data: booking, error: bookingError } = await client.rpc(
        "request_service_booking",
        {
          p_service_id: request.serviceId,
          p_event_id: request.eventId,
          p_quantity: request.quantity,
          p_start_time: request.start,
          p_end_time: request.end,
          p_notes: request.notes || null,
        },
      );
      if (bookingError)
        throw new Error(
          "The booking request could not be completed. Check My hire bookings before retrying, or sign in again.",
        );
      setBookingId(z.string().uuid().parse(booking));
    } catch (error) {
      setError(
        error instanceof z.ZodError
          ? error.issues[0].message
          : error instanceof RangeError
            ? "Choose valid start and end times."
            : error instanceof Error
              ? error.message
              : "Something went wrong. Please try again.",
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="container ft-page collection-page hire-detail">
      <Link href="/equipment-hire" className="ft-text-link">
        <ArrowLeft size={16} /> All equipment & services
      </Link>
      {loading ? (
        <div className="ft-empty mt-8" role="status">
          Loading service…
        </div>
      ) : loadError || !service ? (
        <div className="ft-empty mt-8">
          <h1>Let’s try that again</h1>
          <p>{loadError}</p>
          <button
            className="ft-button ft-button-outline"
            onClick={() => {
              setLoading(true);
              setLoadError("");
              setAttempt((n) => n + 1);
            }}
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          <div className="collection-heading">
            <span className="ft-eyebrow">
              {labelCategory(service.category)}
            </span>
            <h1>{service.name}</h1>
            <p>{service.description}</p>
          </div>
          <div className="ft-service-layout">
            <div>
              <div className="ft-service-image">
                <HireArtwork
                  src={service.image_url}
                  category={service.category}
                  priority
                />
              </div>
              <div className="ft-panel">
                <span className="ft-eyebrow">PLAN YOUR SETUP</span>
                <h2 className="mt-4">
                  {formatMoney(service.base_price, service.currency)}{" "}
                  <small className="text-base">/ {service.unit}</small>
                </h2>
                <p className="text-sm">
                  {service.deposit_percent}% deposit. Availability depends on
                  your selected dates. A booking request is not a confirmed
                  reservation.
                </p>
                <p className="text-sm mt-4">
                  Payment and approval are completed in the Future Times app.
                  Your request and its status are available in My hire bookings.
                </p>
              </div>
            </div>
            <div className="ft-panel">
              {isLoading ? (
                <p role="status">Checking your account…</p>
              ) : !user ? (
                <div className="ft-form">
                  <h2>Make it part of your event</h2>
                  <p>
                    Sign in to check availability and request equipment for an
                    event you organise.
                  </p>
                  <Link
                    className="ft-button ft-button-primary"
                    href={`/login?next=${encodeURIComponent(`/equipment-hire/${id}`)}`}
                  >
                    Log in to continue <ArrowUpRight size={16} />
                  </Link>
                </div>
              ) : bookingId ? (
                <div className="ft-form" role="status">
                  <CheckCircle2 size={40} className="text-[var(--accent)]" />
                  <h2>Request created</h2>
                  <p>
                    Your booking is pending payment. Inventory is not reserved
                    yet. Continue in the app to pay the deposit and complete the
                    approval process.
                  </p>
                  <p className="text-xs break-all">Reference: {bookingId}</p>
                  <Link
                    href="/equipment-hire/bookings"
                    className="ft-button ft-button-primary"
                  >
                    View my hire bookings
                  </Link>
                </div>
              ) : (
                <form className="ft-form" onSubmit={checkOrRequest}>
                  <h2>Check your dates</h2>
                  <p className="text-sm">
                    All times are Zimbabwe time (CAT, UTC+2).
                  </p>
                  <fieldset disabled={busy} className="ft-form">
                    <div className="ft-form-row">
                      <label>
                        From
                        <input
                          type="datetime-local"
                          required
                          value={start}
                          onChange={(e) => {
                            setStart(e.target.value);
                            setAvailable(null);
                          }}
                        />
                      </label>
                      <label>
                        Until
                        <input
                          type="datetime-local"
                          required
                          value={end}
                          onChange={(e) => {
                            setEnd(e.target.value);
                            setAvailable(null);
                          }}
                        />
                      </label>
                    </div>
                    <label>
                      Quantity
                      <input
                        type="number"
                        required
                        min={1}
                        max={service.total_quantity}
                        value={quantity}
                        onChange={(e) => {
                          setQuantity(Number(e.target.value));
                          setAvailable(null);
                        }}
                      />
                    </label>
                    <button
                      className="ft-button ft-button-outline"
                      type="submit"
                      value="check"
                    >
                      {busy ? "Checking…" : "Check availability"}
                    </button>
                    {available !== null && (
                      <p className="ft-notice" role="status">
                        {Math.max(0, available)} available for these dates.
                        Availability is checked again when you request.
                      </p>
                    )}
                    <label>
                      Your event
                      <select
                        value={eventId}
                        onChange={(e) => setEventId(e.target.value)}
                      >
                        <option value="">Choose an event you organise</option>
                        {events.map((event) => (
                          <option key={event.id} value={event.id}>
                            {event.title}
                          </option>
                        ))}
                      </select>
                    </label>
                    {eventError ? (
                      <p role="alert" className="ft-notice ft-error">
                        {eventError}
                      </p>
                    ) : (
                      !events.length && (
                        <p className="text-sm">
                          No organiser events to choose from yet.{" "}
                          <Link href="/dashboard" className="underline">
                            Create an event
                          </Link>{" "}
                          before requesting equipment.
                        </p>
                      )
                    )}
                    <label>
                      Anything we should know?{" "}
                      <span className="font-normal">(optional)</span>
                      <textarea
                        rows={3}
                        maxLength={2000}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Setup details, access requirements…"
                      />
                    </label>
                    <p className="ft-notice">
                      Catalogue estimate:{" "}
                      <strong>
                        {formatMoney(
                          service.base_price * quantity,
                          service.currency,
                        )}
                      </strong>{" "}
                      for {quantity} {quantity === 1 ? "unit" : "units"}.
                      Deposit estimate:{" "}
                      {formatMoney(
                        (service.base_price *
                          quantity *
                          service.deposit_percent) /
                          100,
                        service.currency,
                      )}
                      . Final amounts are set by the booking service.
                    </p>
                    <button
                      className="ft-button ft-button-primary"
                      type="submit"
                      value="request"
                      disabled={!eventId || busy || quantity < 1}
                    >
                      Create booking request <ArrowUpRight size={16} />
                    </button>
                  </fieldset>
                  {error && (
                    <p className="ft-notice ft-error" role="alert">
                      {error}
                    </p>
                  )}
                  <Link
                    href="/equipment-hire/bookings"
                    className="ft-text-link"
                  >
                    My hire bookings <ArrowUpRight size={16} />
                  </Link>
                </form>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
