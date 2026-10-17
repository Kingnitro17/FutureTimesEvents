"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import styles from "./tickets.module.css";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ArrowUpRight,
  ChevronUp,
  Download,
  MapPin,
  QrCode,
  RefreshCw,
  Share2,
  Ticket as TicketIcon,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "@/lib/auth-context";
import { useTickets } from "@/lib/useTickets";
import { downloadTicketPng } from "@/lib/tickets/downloadTicket";
import QRDisplay from "@/components/tickets/QRDisplay";
import type { WalletTicket } from "@/types";

const STATUS = {
  issued: {
    label: "Active",
    badgeClass: styles.activeStatus,
    Icon: TicketIcon,
  },
  checked_in: {
    label: "Checked in",
    badgeClass: styles.usedStatus,
    Icon: CheckCircle2,
  },
  cancelled: {
    label: "Cancelled",
    badgeClass: styles.inactiveStatus,
    Icon: AlertCircle,
  },
  revoked: {
    label: "Revoked",
    badgeClass: styles.inactiveStatus,
    Icon: AlertCircle,
  },
} as const;

type WalletFilter = "all" | "active" | "used";

function storageKey(ticketId: string) {
  return `fte:ticket:qr:${ticketId}`;
}

function formatEventDate(ticket: WalletTicket) {
  const value = ticket.event.startsAt ? new Date(ticket.event.startsAt) : null;
  if (!value || Number.isNaN(value.getTime())) return "Date to be announced";
  return value.toLocaleString("en-ZW", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Harare",
  });
}

function EventArtwork({ ticket }: { ticket: WalletTicket }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={styles.artwork}>
      {ticket.event.image && !failed ? (
        <Image
          src={ticket.event.image}
          alt=""
          fill
          unoptimized
          sizes="(max-width: 640px) 80px, 112px"
          onError={() => setFailed(true)}
        />
      ) : (
        <TicketIcon size={28} aria-hidden />
      )}
    </div>
  );
}

export default function TicketsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const { tickets, loading, error, refetch } = useTickets(user);
  const [filter, setFilter] = useState<WalletFilter>("all");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [qrTokens, setQrTokens] = useState<Record<string, string>>({});
  const [recoveringId, setRecoveringId] = useState<string | null>(null);

  const readSessionToken = (ticket: WalletTicket) => {
    if (ticket.status !== "issued") {
      sessionStorage.removeItem(storageKey(ticket.id));
      return null;
    }
    return sessionStorage.getItem(storageKey(ticket.id));
  };

  const clearSessionToken = (ticketId: string) => {
    sessionStorage.removeItem(storageKey(ticketId));
    setQrTokens((current) => {
      const next = { ...current };
      delete next[ticketId];
      return next;
    });
  };

  const validateSessionToken = async (ticket: WalletTicket, token: string) => {
    try {
      const response = await fetch(`/api/tickets/${ticket.id}/view`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qrToken: token }),
        cache: "no-store",
      });
      const result = (await response.json()) as {
        qrTokenValid?: boolean;
        ticket?: { status?: string };
      };

      if (
        response.ok &&
        result.ticket?.status &&
        result.ticket.status !== ticket.status
      ) {
        void refetch();
      }

      if (
        response.ok &&
        result.qrTokenValid === true &&
        result.ticket?.status === "issued"
      ) {
        return token;
      }
    } catch {
      // Keep the credential hidden when its validity cannot be confirmed.
    }

    clearSessionToken(ticket.id);
    return null;
  };

  const openTicket = async (ticket: WalletTicket) => {
    const isOpen = expanded === ticket.id;
    setExpanded(isOpen ? null : ticket.id);
    if (isOpen) return;

    const token = readSessionToken(ticket);
    if (!token) return;

    const validated = await validateSessionToken(ticket, token);
    if (validated) {
      setQrTokens((current) => ({ ...current, [ticket.id]: validated }));
    }
  };

  const recoverQr = async (ticket: WalletTicket) => {
    const existing = readSessionToken(ticket);
    if (existing) {
      const validated = await validateSessionToken(ticket, existing);
      if (validated) {
        setQrTokens((current) => ({ ...current, [ticket.id]: validated }));
        return validated;
      }
    }

    const confirmed = window.confirm(
      "Recovering this QR creates a new secure code and invalidates any older downloaded copy. Continue?",
    );
    if (!confirmed) return null;

    setRecoveringId(ticket.id);
    try {
      const response = await fetch(`/api/tickets/${ticket.id}/qr/reissue`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const result = (await response.json()) as {
        qrToken?: string;
        error?: string;
      };

      if (!response.ok || !result.qrToken) {
        throw new Error(result.error ?? "Could not recover this QR code.");
      }

      sessionStorage.setItem(storageKey(ticket.id), result.qrToken);
      setQrTokens((current) => ({
        ...current,
        [ticket.id]: result.qrToken as string,
      }));
      toast.success("A new secure QR code is ready.");
      return result.qrToken;
    } catch (reissueError) {
      toast.error(
        reissueError instanceof Error
          ? reissueError.message
          : "Could not recover this QR.",
      );
      return null;
    } finally {
      setRecoveringId(null);
    }
  };

  const downloadTicket = async (ticket: WalletTicket) => {
    try {
      const stored = readSessionToken(ticket);
      const token = stored
        ? ((await validateSessionToken(ticket, stored)) ??
          (await recoverQr(ticket)))
        : await recoverQr(ticket);
      if (!token) return;
      await downloadTicketPng(ticket, token);
      toast.success(`${ticket.ticketNumber} downloaded.`);
    } catch (downloadError) {
      toast.error(
        downloadError instanceof Error
          ? downloadError.message
          : "Download failed.",
      );
    }
  };

  const shareEvent = async (ticket: WalletTicket) => {
    const url = `${window.location.origin}/events/${ticket.event.slug}`;
    const data = {
      title: ticket.event.title,
      text: `I have a ticket for ${ticket.event.title} at ${ticket.event.venue}.`,
      url,
    };

    try {
      if (navigator.share) {
        await navigator.share(data);
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Event link copied.");
      }
    } catch (shareError) {
      if (
        shareError instanceof DOMException &&
        shareError.name === "AbortError"
      )
        return;
      toast.error("Could not share this event.");
    }
  };

  const counts = {
    all: tickets.length,
    active: tickets.filter((ticket) => ticket.status === "issued").length,
    used: tickets.filter((ticket) => ticket.status === "checked_in").length,
  };
  const filtered = tickets.filter((ticket) => {
    if (filter === "active") return ticket.status === "issued";
    if (filter === "used") return ticket.status === "checked_in";
    return true;
  });
  const pending = authLoading || loading;
  const empty =
    filter === "active"
      ? {
          title: "No active tickets right now.",
          description: "Your tickets ready for entry will appear here.",
        }
      : filter === "used"
        ? {
            title: "No checked-in tickets yet.",
            description:
              "Tickets you’ve used at the entrance will appear here.",
          }
        : {
            title: "Your next good time starts here.",
            description:
              "Find an event you love. Your tickets will be waiting right here.",
          };

  return (
    <div className={styles.page}>
      <div className={`container ${styles.content}`}>
        <header className={styles.heading}>
          <div>
            <span className="ft-eyebrow">READY WHEN YOU ARE.</span>
            <h1>
              My <span>tickets.</span>
            </h1>
            <p>
              Your plans, all in one place. From the first booking to the front
              gate.
            </p>
          </div>
          <Link href="/events" className={styles.discoverLink}>
            Discover events <ArrowUpRight size={17} aria-hidden />
          </Link>
        </header>

        {!authLoading && !user ? (
          <section
            className={styles.empty}
            aria-labelledby="wallet-signin-title"
          >
            <span className={styles.emptyIcon}>
              <TicketIcon size={28} aria-hidden />
            </span>
            <span className="ft-eyebrow">YOUR FUTURE TIMES WALLET</span>
            <h2 id="wallet-signin-title">Your tickets are one sign-in away.</h2>
            <p>
              Sign in with the account you use on the app or website to find
              your tickets.
            </p>
            <Link href="/login?next=/tickets" className={styles.primaryButton}>
              Sign in <ArrowUpRight size={16} aria-hidden />
            </Link>
          </section>
        ) : (
          <>
            <div className={styles.toolbar}>
              <div
                className={styles.filters}
                role="group"
                aria-label="Filter tickets"
              >
                {(
                  [
                    { value: "all", label: "All tickets" },
                    { value: "active", label: "Active" },
                    { value: "used", label: "Checked in" },
                  ] as const
                ).map(({ value, label }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setFilter(value)}
                    aria-pressed={filter === value}
                  >
                    {label}
                    {!pending && !error && <span>{counts[value]}</span>}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className={styles.refreshButton}
                disabled={pending}
                onClick={() => void refetch()}
                aria-label="Refresh tickets"
              >
                <RefreshCw size={17} aria-hidden />
              </button>
            </div>

            {error && !authLoading ? (
              <section className={styles.error} role="alert">
                <AlertCircle size={22} aria-hidden />
                <div>
                  <h2>We couldn’t load your tickets.</h2>
                  <p>Please try again. Your bookings haven’t changed.</p>
                </div>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  disabled={loading}
                  onClick={() => void refetch()}
                >
                  Try again
                </button>
              </section>
            ) : pending ? (
              <div
                className={styles.list}
                role="status"
                aria-label="Loading tickets"
              >
                {[0, 1].map((index) => (
                  <div className={styles.skeleton} key={index} aria-hidden>
                    <div />
                    <div>
                      <span />
                      <span />
                      <span />
                    </div>
                  </div>
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <section
                className={styles.empty}
                aria-labelledby="wallet-empty-title"
              >
                <span className={styles.emptyIcon}>
                  <TicketIcon size={28} aria-hidden />
                </span>
                <span className="ft-eyebrow">
                  A LITTLE SOMETHING TO LOOK FORWARD TO
                </span>
                <h2 id="wallet-empty-title">{empty.title}</h2>
                <p>{empty.description}</p>
                {filter === "all" ? (
                  <Link href="/events" className={styles.primaryButton}>
                    Explore events <ArrowUpRight size={16} aria-hidden />
                  </Link>
                ) : (
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => setFilter("all")}
                  >
                    View all tickets
                  </button>
                )}
              </section>
            ) : (
              <>
                <div className={styles.listHeading} aria-live="polite">
                  <span>
                    {filtered.length}{" "}
                    {filtered.length === 1 ? "ticket" : "tickets"} in your
                    wallet
                  </span>
                  <span>One ticket. One admission.</span>
                </div>
                <div className={styles.list}>
                  {filtered.map((ticket) => {
                    const status = STATUS[ticket.status];
                    const StatusIcon = status.Icon;
                    const isOpen = expanded === ticket.id;
                    const qrToken = qrTokens[ticket.id];
                    const isRecovering = recoveringId === ticket.id;
                    return (
                      <article key={ticket.id} className={styles.ticket}>
                        <div className={styles.ticketSummary}>
                          <EventArtwork key={ticket.event.id} ticket={ticket} />
                          <div className={styles.eventInfo}>
                            <div className={styles.statusRow}>
                              <span
                                className={`${styles.status} ${status.badgeClass}`}
                              >
                                <StatusIcon size={13} aria-hidden />
                                {status.label}
                              </span>
                            </div>
                            <h2>{ticket.event.title}</h2>
                            <div className={styles.facts}>
                              <span>
                                <Calendar size={15} aria-hidden />
                                {formatEventDate(ticket)}
                              </span>
                              <span>
                                <MapPin size={15} aria-hidden />
                                {ticket.event.venue || "Venue to be announced"}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className={styles.ticketFooter}>
                          <div className={styles.admission}>
                            <strong>{ticket.ticketType.name}</strong>
                            <span>{ticket.ticketNumber}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void openTicket(ticket)}
                            className={styles.ticketToggle}
                            aria-expanded={isOpen}
                            aria-controls={
                              isOpen ? `ticket-${ticket.id}-details` : undefined
                            }
                            aria-label={`${isOpen ? "Hide details" : "Show ticket"} for ${ticket.event.title}, ${ticket.ticketNumber}`}
                          >
                            {ticket.status === "issued" && !isOpen && (
                              <QrCode size={16} aria-hidden />
                            )}
                            {isOpen
                              ? "Hide details"
                              : ticket.status === "issued"
                                ? "Show ticket"
                                : "View details"}
                            {isOpen ? (
                              <ChevronUp size={16} aria-hidden />
                            ) : (
                              <ChevronDown size={16} aria-hidden />
                            )}
                          </button>
                        </div>

                        {isOpen && (
                          <div
                            id={`ticket-${ticket.id}-details`}
                            className={styles.details}
                          >
                            <div className={styles.detailsBody}>
                              <dl className={styles.detailFields}>
                                <div>
                                  <dt>Ticket holder</dt>
                                  <dd>{ticket.holderName}</dd>
                                  <dd className={styles.detailMuted}>
                                    {ticket.holderEmail}
                                  </dd>
                                </div>
                                <div>
                                  <dt>Admission</dt>
                                  <dd>{ticket.ticketType.name}</dd>
                                  <dd className={styles.detailMuted}>
                                    Issued{" "}
                                    {new Date(
                                      ticket.issuedAt,
                                    ).toLocaleDateString("en-ZW", {
                                      timeZone: "Africa/Harare",
                                    })}
                                  </dd>
                                </div>
                              </dl>
                              {ticket.status === "checked_in" && (
                                <div className={styles.entryNote}>
                                  <CheckCircle2 size={18} aria-hidden />
                                  <div>
                                    <strong>You’re checked in.</strong>
                                    <p>
                                      This ticket has already been used for
                                      entry.
                                    </p>
                                    {ticket.checkedInAt && (
                                      <p>
                                        {new Date(
                                          ticket.checkedInAt,
                                        ).toLocaleString("en-ZW", {
                                          timeZone: "Africa/Harare",
                                        })}
                                        {ticket.gate ? ` · ${ticket.gate}` : ""}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              )}
                              {(ticket.status === "cancelled" ||
                                ticket.status === "revoked") && (
                                <p className={styles.inactiveNote}>
                                  This ticket is {status.label.toLowerCase()}{" "}
                                  and can’t be used for entry.
                                </p>
                              )}
                              <div className={styles.actions}>
                                <Link
                                  href={`/ticket/${ticket.id}`}
                                  className={styles.secondaryButton}
                                >
                                  <TicketIcon size={16} aria-hidden />
                                  Open ticket
                                </Link>
                                {ticket.status === "issued" && (
                                  <button
                                    type="button"
                                    disabled={isRecovering}
                                    onClick={() => void downloadTicket(ticket)}
                                    className={styles.secondaryButton}
                                  >
                                    <Download size={16} aria-hidden />
                                    Download
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => void shareEvent(ticket)}
                                  className={styles.textButton}
                                >
                                  <Share2 size={16} aria-hidden />
                                  Share event
                                </button>
                                <Link
                                  href={`/events/${ticket.event.slug}`}
                                  className={styles.textButton}
                                >
                                  View event{" "}
                                  <ArrowUpRight size={16} aria-hidden />
                                </Link>
                              </div>
                            </div>
                            <div className={styles.qrPanel}>
                              {ticket.status !== "issued" ? (
                                <>
                                  <StatusIcon size={32} aria-hidden />
                                  <strong>QR no longer active</strong>
                                  <p>
                                    Keep this ticket as a memory of your plans.
                                  </p>
                                </>
                              ) : qrToken ? (
                                <>
                                  <QRDisplay
                                    token={qrToken}
                                    size={180}
                                    label={`Entry QR for ${ticket.ticketNumber}`}
                                  />
                                  <p>Present this code at the entrance.</p>
                                </>
                              ) : (
                                <>
                                  <span className={styles.qrIcon}>
                                    <QrCode size={28} aria-hidden />
                                  </span>
                                  <strong>Your entry code</strong>
                                  <p>
                                    Show your secure QR when you’re ready to go
                                    in.
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => void recoverQr(ticket)}
                                    disabled={isRecovering}
                                    className={styles.primaryButton}
                                  >
                                    {isRecovering ? (
                                      <RefreshCw size={16} aria-hidden />
                                    ) : (
                                      <QrCode size={16} aria-hidden />
                                    )}
                                    {isRecovering ? "Preparing…" : "Show QR"}
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </>
            )}
            <p className={styles.walletNote}>
              <TicketIcon size={15} aria-hidden />
              The same Future Times account. On the app and the web.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
