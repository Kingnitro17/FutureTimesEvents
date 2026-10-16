"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { z } from "zod";
import { ArrowLeft, RefreshCw, PackageCheck } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import {
  bookingSchema,
  formatMoney,
  hireTime,
  type HireBooking,
} from "@/lib/services";
const statuses: Record<string, string> = {
  draft: "Draft",
  pending_payment: "Awaiting payment",
  deposit_paid: "Deposit paid",
  pending_review: "Awaiting approval",
  approved: "Approved",
  active: "Active",
  completed: "Completed",
  cancelled: "Cancelled",
  rejected: "Rejected",
};
export default function HireBookings() {
  const { user, isLoading } = useAuth();
  const [bookings, setBookings] = useState<HireBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState("");
  const busyRef = useRef(false);
  const [confirm, setConfirm] = useState("");
  useEffect(() => {
    if (!user) return;
    let active = true;
    async function load() {
      try {
        const { data, error } = await getSupabaseBrowserClient()
          .from("ft_service_bookings")
          .select(
            "id,service_id,quantity,start_time,end_time,total_price,deposit_amount,currency,status,rejection_reason,service:ft_services(name),event:events(title)",
          )
          .eq("organizer_id", user!.id)
          .order("created_at", { ascending: false });
        if (error) throw error;
        const rows = z.array(bookingSchema).parse(data);
        if (active) setBookings(rows);
      } catch {
        if (active)
          setError("We couldn’t load your bookings. Please try again.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [user, attempt]);
  function refresh() {
    setError("");
    setLoading(true);
    setAttempt((n) => n + 1);
  }
  async function cancel(id: string) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(id);
    setError("");
    try {
      const { error } = await getSupabaseBrowserClient().rpc(
        "cancel_service_booking",
        { p_booking_id: z.string().uuid().parse(id) },
      );
      if (error) throw error;
      setConfirm("");
      refresh();
    } catch {
      setError(
        "This booking could not be cancelled. Its payment or status may have changed. Refresh to check.",
      );
    } finally {
      busyRef.current = false;
      setBusy("");
    }
  }
  return (
    <div className="container ft-page collection-page">
      <Link href="/equipment-hire" className="ft-text-link">
        <ArrowLeft size={16} /> Equipment & services
      </Link>
      <div className="ft-section-heading collection-heading">
        <div>
          <span className="ft-eyebrow">ALL YOUR PLANS, TOGETHER</span>
          <h1>My hire bookings</h1>
          <p>Track the equipment and services for your events.</p>
        </div>
        {user && (
          <button
            className="ft-menu-toggle"
            aria-label="Refresh bookings"
            disabled={loading}
            onClick={refresh}
          >
            <RefreshCw size={20} />
          </button>
        )}
      </div>
      {isLoading ? (
        <div className="ft-empty">Checking your account…</div>
      ) : !user ? (
        <div className="ft-empty">
          <PackageCheck size={36} />
          <h2>Your setup starts here</h2>
          <p>Sign in to see your hire bookings.</p>
          <Link
            href="/login?next=%2Fequipment-hire%2Fbookings"
            className="ft-button ft-button-primary"
          >
            Log in
          </Link>
        </div>
      ) : (
        <>
          {error && (
            <div className="ft-notice ft-error mb-6" role="alert">
              {error}{" "}
              <button className="underline" onClick={refresh}>
                Try again
              </button>
            </div>
          )}
          {loading ? (
            <div className="ft-empty" role="status">
              Loading bookings…
            </div>
          ) : !bookings.length && !error ? (
            <div className="ft-empty">
              <PackageCheck size={36} />
              <h2>Make space for something great</h2>
              <p>Your equipment requests will appear here.</p>
              <Link
                className="ft-button ft-button-primary"
                href="/equipment-hire"
              >
                Explore equipment hire
              </Link>
            </div>
          ) : (
            <div className="ft-bookings">
              {bookings.map((booking) => (
                <article className="ft-panel" key={booking.id}>
                  <div className="ft-booking">
                    <div>
                      <span className="ft-eyebrow">
                        {statuses[booking.status] ??
                          booking.status.replaceAll("_", " ")}
                      </span>
                      <h2 className="mt-2">
                        <Link href={`/equipment-hire/${booking.service_id}`}>
                          {booking.service?.name ?? "Event service"}
                        </Link>
                      </h2>
                      <p>
                        {booking.event?.title ?? "Your event"} · Quantity{" "}
                        {booking.quantity}
                      </p>
                      <p>
                        {hireTime(booking.start_time)} –{" "}
                        {hireTime(booking.end_time)} CAT
                      </p>
                    </div>
                    <div>
                      <strong>
                        {formatMoney(booking.total_price, booking.currency)}
                      </strong>
                      <p>
                        Deposit:{" "}
                        {formatMoney(booking.deposit_amount, booking.currency)}
                      </p>
                    </div>
                  </div>
                  {booking.status === "pending_payment" && (
                    <p className="ft-notice mt-6">
                      Payment is still required. Continue in the Future Times
                      app to pay the deposit. This request does not reserve
                      equipment.
                    </p>
                  )}
                  {booking.rejection_reason && (
                    <p className="ft-notice mt-6">
                      Review note: {booking.rejection_reason}
                    </p>
                  )}
                  {["draft", "pending_payment"].includes(booking.status) && (
                    <div className="mt-6">
                      {confirm === booking.id ? (
                        <div className="ft-actions">
                          <p className="text-sm">Cancel this unpaid request?</p>
                          <button
                            disabled={!!busy}
                            className="ft-button ft-button-outline"
                            onClick={() => void cancel(booking.id)}
                          >
                            {busy ? "Cancelling…" : "Yes, cancel request"}
                          </button>
                          <button
                            className="ft-text-link"
                            onClick={() => setConfirm("")}
                          >
                            Keep request
                          </button>
                        </div>
                      ) : (
                        <button
                          className="ft-text-link"
                          onClick={() => setConfirm(booking.id)}
                        >
                          Cancel unpaid request
                        </button>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
