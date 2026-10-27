"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import styles from "@/components/workspace/workspace.module.css";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  CalendarDays,
  MapPin,
  Ticket,
  AlertCircle,
  CheckCircle2,
  Clock,
  Keyboard,
  LogOut,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  User,
  Wifi,
  WifiOff,
  XCircle,
} from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { ScanResult } from "@/components/scanner/CameraScanner";

const supabase = getSupabaseBrowserClient();

const CameraScanner = dynamic(
  () => import("@/components/scanner/CameraScanner"),
  {
    ssr: false,
    loading: () => (
      <div
        className="h-72 flex items-center justify-center"
        role="status"
        aria-label="Loading camera scanner"
      >
        <div className="w-9 h-9 rounded-full border-4 border-[var(--accent)] border-t-transparent animate-spin" />
      </div>
    ),
  },
);

interface EventInfo {
  id: string;
  slug: string;
  title: string;
  starts_at: string | null;
  venue: string;
  status: string;
  gate: string | null;
}

interface ScanLog {
  id: string;
  result: ScanResult["result"];
  attendeeName?: string;
  ticketNumber?: string;
  time: Date;
}

interface CheckInStats {
  eventId: string;
  totalIssued: number;
  totalCheckedIn: number;
}

interface StaffAssignmentRow {
  gate: string | null;
  events: {
    id: string;
    slug: string;
    title: string;
    starts_at: string | null;
    venue: string | null;
    venue_name: string | null;
    status: string;
  } | null;
}

function scanResultLabel(result: ScanResult["result"]) {
  const labels: Record<ScanResult["result"], string> = {
    valid_checked_in: "Admitted",
    already_checked_in: "Already scanned",
    not_found: "Ticket not found",
    wrong_event: "Wrong event",
    cancelled: "Ticket cancelled",
    revoked: "Ticket revoked",
    event_not_open: "Check-in not open",
    invalid_token: "Invalid QR token",
    invalid_status: "Ticket is not valid",
    error: "System error",
  };
  return labels[result];
}

export default function CheckInPage() {
  const router = useRouter();
  const [user, setUser] = useState<{ id: string; email: string } | null>(null);
  const [profile, setProfile] = useState<{
    display_name: string;
    role: string;
  } | null>(null);
  const [assignedEvents, setAssignedEvents] = useState<EventInfo[]>([]);
  const [assignedEvent, setAssignedEvent] = useState<EventInfo | null>(null);
  const [gate, setGate] = useState<string | null>(null);
  const [mode, setMode] = useState<"camera" | "manual">("camera");
  const [manualInput, setManualInput] = useState("");
  const [manualLoading, setManualLoading] = useState(false);
  const [manualResult, setManualResult] = useState<ScanResult | null>(null);
  const [scanLogs, setScanLogs] = useState<ScanLog[]>([]);
  const [stats, setStats] = useState<CheckInStats | null>(null);
  const [statsError, setStatsError] = useState("");
  const [manualError, setManualError] = useState("");
  const manualBusy = useRef(false);
  const statsRequest = useRef(0);
  const currentEvent = useRef<string | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [loadingData, setLoadingData] = useState(true);
  const [setupError, setSetupError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const task = window.setTimeout(() => {
      void (async () => {
        const {
          data: { user: authUser },
        } = await supabase.auth.getUser();

        if (!authUser) {
          router.replace("/login?next=/checkin");
          return;
        }
        if (cancelled) return;

        setUser({ id: authUser.id, email: authUser.email ?? "" });
        const { data: profileData, error: profileError } =
          await supabase.rpc("get_my_profile");
        const userProfile = profileData as {
          id?: string;
          display_name?: string;
          role?: string;
          account_status?: string;
        } | null;

        if (
          profileError ||
          !userProfile ||
          userProfile.id !== authUser.id ||
          userProfile.account_status !== "active"
        ) {
          if (!cancelled) {
            setSetupError("Your active staff profile could not be verified.");
            setLoadingData(false);
          }
          return;
        }
        if (cancelled) return;
        setProfile({
          display_name:
            userProfile.display_name || authUser.email || "Event staff",
          role: userProfile.role || "attendee",
        });

        const { data: staffRows, error: assignmentError } = await supabase
          .from("event_staff")
          .select(
            `
            gate,
            events (
              id,
              slug,
              title,
              starts_at,
              venue,
              venue_name,
              status
            )
          `,
          )
          .eq("user_id", authUser.id)
          .eq("is_active", true)
          .order("assigned_at", { ascending: false });

        if (assignmentError) throw assignmentError;
        let event: EventInfo | null = null;
        const staffAssignments = (staffRows ??
          []) as unknown as StaffAssignmentRow[];
        let availableEvents: EventInfo[] = staffAssignments.flatMap((staff) => {
          if (!staff.events) return [];
          const assigned = staff.events as unknown as {
            id: string;
            slug: string;
            title: string;
            starts_at: string | null;
            venue: string | null;
            venue_name: string | null;
            status: string;
          };
          return [
            {
              id: assigned.id,
              slug: assigned.slug,
              title: assigned.title,
              starts_at: assigned.starts_at,
              venue: assigned.venue_name ?? assigned.venue ?? "",
              status: assigned.status,
              gate: staff.gate,
            },
          ];
        });

        if (availableEvents.length > 0) {
          event = availableEvents[0];
        }
        if (["admin", "super_admin"].includes(userProfile.role || "")) {
          const adminEvents: EventInfo[] = [];
          for (let from = 0; ; from += 200) {
            const { data, error } = await supabase
              .from("events")
              .select("id,slug,title,starts_at,venue,venue_name,status")
              .in("status", ["published", "sold_out"])
              .order("starts_at", { ascending: false })
              .order("id")
              .range(from, from + 199);
            if (error) throw error;
            const rows = data ?? [];
            adminEvents.push(
              ...rows.map((row: StaffAssignmentRow["events"] & {}) => ({
                id: row.id,
                slug: row.slug,
                title: row.title,
                starts_at: row.starts_at,
                venue: row.venue_name ?? row.venue ?? "",
                status: row.status,
                gate: null,
              })),
            );
            if (rows.length < 200) break;
          }
          availableEvents = [
            ...new Map(
              [...adminEvents, ...availableEvents].map((row) => [row.id, row]),
            ).values(),
          ];
          event =
            availableEvents.find((row) => row.id === event?.id) ??
            availableEvents[0] ??
            null;
        }

        if (!cancelled) {
          setAssignedEvents(availableEvents);
          currentEvent.current = event?.id ?? null;
          setAssignedEvent(event);
          setGate(event?.gate ?? null);
          setLoadingData(false);
        }
      })().catch(() => {
        if (!cancelled) {
          setSetupError(
            "We couldn’t load your event assignments. Please retry.",
          );
          setLoadingData(false);
        }
      });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(task);
    };
  }, [router]);

  useEffect(() => {
    const updateOnlineState = () => setIsOnline(navigator.onLine);
    updateOnlineState();
    window.addEventListener("online", updateOnlineState);
    window.addEventListener("offline", updateOnlineState);
    return () => {
      window.removeEventListener("online", updateOnlineState);
      window.removeEventListener("offline", updateOnlineState);
    };
  }, []);

  const fetchStats = useCallback(async (eventId: string) => {
    const revision = ++statsRequest.current;
    try {
      const { data, error } = await supabase.rpc("get_checkin_stats", {
        p_event_id: eventId,
      });
      if (error || !data || typeof data !== "object")
        throw Error("stats unavailable");
      const result = data as {
        result?: string;
        total_issued?: number;
        total_checked_in?: number;
      };
      if (
        result.result !== "success" ||
        !Number.isFinite(Number(result.total_issued)) ||
        !Number.isFinite(Number(result.total_checked_in))
      )
        throw Error("stats unavailable");
      if (revision !== statsRequest.current) return;
      setStats({
        eventId,
        totalIssued: Math.max(Number(result.total_issued), 0),
        totalCheckedIn: Math.max(Number(result.total_checked_in), 0),
      });
      setStatsError("");
    } catch {
      if (revision === statsRequest.current) {
        setStats(null);
        setStatsError(
          "Check-in counts couldn’t be refreshed. Retry to see the latest totals.",
        );
      }
    }
  }, []);

  useEffect(() => {
    if (!assignedEvent?.id) return;
    const eventId = assignedEvent.id;
    const initial = window.setTimeout(() => {
      void fetchStats(eventId);
    }, 0);
    const polling = window.setInterval(() => {
      if (navigator.onLine) void fetchStats(eventId);
    }, 10_000);

    return () => {
      window.clearTimeout(initial);
      window.clearInterval(polling);
    };
  }, [assignedEvent?.id, fetchStats]);

  const assignedEventId = assignedEvent?.id;

  const handleScanResult = useCallback(
    (result: ScanResult) => {
      if (currentEvent.current !== assignedEventId) return;
      setScanLogs((current) =>
        [
          {
            id: crypto.randomUUID(),
            result: result.result,
            attendeeName: result.attendeeName,
            ticketNumber: result.ticketNumber,
            time: new Date(),
          },
          ...current,
        ].slice(0, 20),
      );

      if (result.result === "valid_checked_in" && assignedEventId) {
        void fetchStats(assignedEventId);
      }
    },
    [assignedEventId, fetchStats],
  );

  const handleManualScan = async () => {
    if (
      !manualInput.trim() ||
      !assignedEvent ||
      !isOnline ||
      manualBusy.current ||
      !["published", "sold_out"].includes(assignedEvent.status)
    )
      return;
    manualBusy.current = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    setManualError("");
    setManualLoading(true);
    setManualResult(null);

    try {
      const response = await fetch("/api/scan", {
        signal: controller.signal,
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          qrToken: manualInput.trim(),
          eventId: assignedEvent.id,
          gate,
        }),
      });
      const result = (await response.json()) as ScanResult & { error?: string };
      if (!response.ok)
        setManualError(
          result.error || "We couldn’t verify this ticket. Please retry.",
        );
      const finalResult: ScanResult = response.ok
        ? result
        : { result: "error" };
      setManualResult(finalResult);
      handleScanResult(finalResult);
      if (finalResult.result === "valid_checked_in") setManualInput("");
    } catch {
      const failure: ScanResult = { result: "error" };
      setManualResult(failure);
      handleScanResult(failure);
    } finally {
      window.clearTimeout(timeout);
      manualBusy.current = false;
      setManualLoading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace("/login");
  };

  if (loadingData)
    return (
      <div className={styles.page}>
        <div className={`container ${styles.content}`}>
          <section className={styles.empty} role="status">
            <QrCode size={32} />
            <p>Getting your check-in workspace ready…</p>
          </section>
        </div>
      </div>
    );
  const currentStats = stats?.eventId === assignedEvent?.id ? stats : null;
  const percentage =
    currentStats && currentStats.totalIssued > 0
      ? Math.round(
          (currentStats.totalCheckedIn / currentStats.totalIssued) * 100,
        )
      : 0;
  const eventOpen =
    !!assignedEvent && ["published", "sold_out"].includes(assignedEvent.status);
  return (
    <div className={styles.page}>
      <div className={`container ${styles.content}`}>
        <header className={styles.heading}>
          <div>
            <span className="ft-eyebrow">FUTURE TIMES AT THE GATE</span>
            <h1>
              Great nights. <span>Smooth arrivals.</span>
            </h1>
            <p>Choose your event, scan a ticket and welcome your guests.</p>
          </div>
          <div className={styles.actions}>
            <span
              className={styles.badge}
              data-tone={isOnline ? "success" : "warning"}
            >
              {isOnline ? <Wifi size={14} /> : <WifiOff size={14} />}{" "}
              {isOnline ? "Connected" : "Offline"}
            </span>
            <Link href="/dashboard" className={styles.secondary}>
              Organiser workspace <ArrowUpRight size={16} />
            </Link>
          </div>
        </header>
        {!isOnline && (
          <div className={styles.error} role="alert">
            <WifiOff size={18} />
            <p>
              Reconnect to verify tickets. Admissions are paused while you’re
              offline.
            </p>
          </div>
        )}
        {setupError && (
          <div className={styles.error} role="alert">
            <AlertCircle size={18} />
            <p>{setupError}</p>
            <button
              className={styles.secondary}
              onClick={() => window.location.reload()}
            >
              Try again
            </button>
          </div>
        )}
        {!assignedEvent ? (
          <section className={styles.empty}>
            <ShieldCheck size={32} />
            <h2>No event assigned yet.</h2>
            <p>
              An administrator can assign your account to an event and gate.
              Refresh this page once your assignment is ready.
            </p>
            <button
              className={styles.secondary}
              onClick={() => window.location.reload()}
            >
              <RefreshCw size={16} />
              Refresh assignments
            </button>
          </section>
        ) : (
          <>
            <section
              className={styles.panel}
              style={{ marginBottom: 24 }}
              aria-labelledby="assigned-event-heading"
            >
              {assignedEvents.length > 1 && (
                <label className={styles.eventSelect}>
                  Check in for
                  <select
                    value={assignedEvent.id}
                    disabled={manualLoading}
                    onChange={(e) => {
                      const next = assignedEvents.find(
                        (event) => event.id === e.target.value,
                      );
                      if (!next) return;
                      currentEvent.current = next.id;
                      statsRequest.current++;
                      setAssignedEvent(next);
                      setGate(next.gate);
                      setManualInput("");
                      setManualResult(null);
                      setScanLogs([]);
                      setStats(null);
                      setStatsError("");
                    }}
                  >
                    {assignedEvents.map((event) => (
                      <option key={event.id} value={event.id}>
                        {event.title}
                        {event.gate ? ` · ${event.gate}` : ""}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className={styles.panelHeading}>
                <div>
                  <span className="ft-eyebrow">YOUR EVENT</span>
                  <h2
                    id="assigned-event-heading"
                    className={styles.eventTitle}
                    style={{ marginTop: 8 }}
                  >
                    {assignedEvent.title}
                  </h2>
                  <div className={styles.meta}>
                    <span>
                      <MapPin size={14} />
                      {assignedEvent.venue || "Venue to be confirmed"}
                    </span>
                    {assignedEvent.starts_at && (
                      <span>
                        <CalendarDays size={14} />
                        {new Date(assignedEvent.starts_at).toLocaleString(
                          "en-GB",
                          {
                            timeZone: "Africa/Harare",
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          },
                        )}{" "}
                        CAT
                      </span>
                    )}
                    {gate && (
                      <span>
                        <ShieldCheck size={14} />
                        {gate}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  className={styles.secondary}
                  onClick={() => void fetchStats(assignedEvent.id)}
                  aria-label="Refresh check-in counts"
                >
                  <RefreshCw size={16} />
                </button>
              </div>
              <div
                className={styles.progress}
                role="progressbar"
                aria-label="Guests checked in"
                aria-valuenow={
                  currentStats ? Math.min(percentage, 100) : undefined
                }
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div style={{ width: `${Math.min(percentage, 100)}%` }} />
              </div>
            </section>
            <div className={styles.stats}>
              {[
                {
                  label: "Admissions",
                  value: currentStats?.totalIssued,
                  icon: Ticket,
                  detail: "Tickets issued for this event",
                },
                {
                  label: "Checked in",
                  value: currentStats?.totalCheckedIn,
                  icon: CheckCircle2,
                  detail: "Guests welcomed at the gate",
                },
                {
                  label: "Still to arrive",
                  value: currentStats
                    ? Math.max(
                        0,
                        currentStats.totalIssued - currentStats.totalCheckedIn,
                      )
                    : undefined,
                  icon: Clock,
                  detail: "Issued tickets awaiting check-in",
                },
              ].map(({ label, value, icon: Icon, detail }) => (
                <section className={styles.stat} key={label}>
                  <div>
                    {label}
                    <Icon size={18} />
                  </div>
                  <strong>
                    {value === undefined
                      ? statsError
                        ? "—"
                        : "…"
                      : value.toLocaleString()}
                  </strong>
                  <small>{detail}</small>
                </section>
              ))}
            </div>
            {statsError && (
              <div className={styles.error} role="alert">
                <AlertCircle size={18} />
                <p>{statsError}</p>
              </div>
            )}
            {!eventOpen && (
              <div className={styles.notice}>
                <AlertCircle size={18} />
                <p>
                  Check-in is paused for this event’s current status. Admissions
                  open when the event is published.
                </p>
              </div>
            )}
            <div className={styles.grid}>
              <section className={styles.panel} aria-label="Verify tickets">
                <div className={styles.panelHeading}>
                  <div>
                    <h2>One scan. A warm welcome.</h2>
                    <p>Use your camera or a connected QR scanner.</p>
                  </div>
                  <QrCode size={24} />
                </div>
                <nav
                  className={styles.tabs}
                  aria-label="Scanner input mode"
                  style={{ marginBottom: 24 }}
                >
                  <button
                    onClick={() => setMode("camera")}
                    aria-pressed={mode === "camera"}
                  >
                    <QrCode size={16} className="inline" /> Camera
                  </button>
                  <button
                    onClick={() => setMode("manual")}
                    aria-pressed={mode === "manual"}
                  >
                    <Keyboard size={16} className="inline" /> Handheld input
                  </button>
                </nav>
                {mode === "camera" && eventOpen ? (
                  <CameraScanner
                    key={`${assignedEvent.id}:${gate ?? ""}`}
                    eventId={assignedEvent.id}
                    gate={gate ?? undefined}
                    onScanComplete={handleScanResult}
                  />
                ) : mode === "camera" ? (
                  <p className={styles.muted}>
                    The camera will be available when check-in opens.
                  </p>
                ) : (
                  <div>
                    <h3 style={{ fontWeight: 600, marginBottom: 8 }}>
                      Scan with a connected reader
                    </h3>
                    <p className={styles.muted} style={{ marginBottom: 20 }}>
                      Connect a USB or Bluetooth QR scanner, select the field
                      below and scan the ticket’s QR code.
                    </p>
                    <form
                      className={styles.entry}
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleManualScan();
                      }}
                    >
                      <label className="sr-only" htmlFor="qr-token">
                        QR scanner token
                      </label>
                      <input
                        id="qr-token"
                        type="password"
                        value={manualInput}
                        onChange={(e) => setManualInput(e.target.value)}
                        placeholder="Ready for a QR scan"
                        autoComplete="off"
                        maxLength={4096}
                        disabled={manualLoading || !eventOpen || !isOnline}
                      />
                      <button
                        type="submit"
                        className={styles.primary}
                        disabled={
                          !manualInput.trim() ||
                          manualLoading ||
                          !eventOpen ||
                          !isOnline
                        }
                      >
                        {manualLoading ? (
                          <RefreshCw size={16} />
                        ) : (
                          <Search size={16} />
                        )}{" "}
                        {manualLoading ? "Verifying…" : "Verify ticket"}
                      </button>
                    </form>
                    <p
                      className={styles.muted}
                      style={{ fontSize: 12, marginTop: 12 }}
                    >
                      Use the ticket QR code. A ticket number alone cannot grant
                      entry.
                    </p>
                    {manualResult && (
                      <div
                        className={styles.result}
                        data-result={manualResult.result}
                        role="status"
                        aria-live="assertive"
                      >
                        <strong>{scanResultLabel(manualResult.result)}</strong>
                        {manualResult.attendeeName && (
                          <p>{manualResult.attendeeName}</p>
                        )}
                        {manualResult.ticketNumber && (
                          <p>{manualResult.ticketNumber}</p>
                        )}
                        {manualError && <p>{manualError}</p>}
                      </div>
                    )}
                  </div>
                )}
              </section>
              <section
                className={styles.panel}
                aria-labelledby="recent-scans-heading"
              >
                <div className={styles.panelHeading}>
                  <div>
                    <h2 id="recent-scans-heading">At the gate.</h2>
                    <p>{scanLogs.length} recent scans in this session</p>
                  </div>
                  <Clock size={20} />
                </div>
                <div className={styles.log}>
                  {!scanLogs.length ? (
                    <div
                      className={styles.empty}
                      style={{ border: 0, padding: "32px 8px" }}
                    >
                      <Ticket size={28} />
                      <h3>Your first guest is next.</h3>
                      <p>
                        Scan results will appear here as you welcome people in.
                      </p>
                    </div>
                  ) : (
                    scanLogs.map((log) => (
                      <div
                        className={styles.logRow}
                        key={log.id}
                        data-result={log.result}
                      >
                        {log.result === "valid_checked_in" ? (
                          <CheckCircle2 size={18} />
                        ) : log.result === "already_checked_in" ? (
                          <AlertCircle size={18} />
                        ) : (
                          <XCircle size={18} />
                        )}
                        <div>
                          <strong>{scanResultLabel(log.result)}</strong>
                          {log.attendeeName && <p>{log.attendeeName}</p>}
                          {log.ticketNumber && <p>{log.ticketNumber}</p>}
                        </div>
                        <time dateTime={log.time.toISOString()}>
                          {log.time.toLocaleTimeString("en-GB", {
                            timeZone: "Africa/Harare",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </time>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          </>
        )}
        <footer className={styles.session}>
          <span>
            <User size={14} />
            {profile?.display_name || user?.email || "Event staff"}
          </span>
          <span>
            <ShieldCheck size={14} />
            Each admission is verified online.
          </span>
          <button
            className={styles.secondary}
            onClick={() => void handleLogout()}
          >
            <LogOut size={14} />
            Sign out
          </button>
        </footer>
      </div>
    </div>
  );
}
