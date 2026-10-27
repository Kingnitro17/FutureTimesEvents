interface EventTiming {
  date: string | null;
  time: string | null;
  starts_at: string;
  end_time?: string | null;
  ends_at?: string | null;
  status: string;
}
export function eventEndIso(event: EventTiming) {
  if (event.ends_at && Number.isFinite(Date.parse(event.ends_at)))
    return new Date(event.ends_at).toISOString();
  if (!event.date || !event.end_time) return null;
  const end = Date.parse(`${event.date}T${event.end_time}+02:00`),
    start = Date.parse(event.starts_at);
  if (!Number.isFinite(end)) return null;
  return new Date(
    end + (Number.isFinite(start) && end < start ? 86400000 : 0),
  ).toISOString();
}
export function eventBookingState(event: EventTiming, now = new Date()) {
  if (event.status === "cancelled")
    return {
      closed: true,
      label: "Event cancelled",
      detail:
        "Ticket reservations are closed. Contact the organiser about an existing booking.",
    };
  if (event.status === "postponed")
    return {
      closed: true,
      label: "New date to be confirmed",
      detail:
        "Ticket reservations are paused while the organiser confirms the new date.",
    };
  const end = eventEndIso(event);
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Harare",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  if (
    event.status === "completed" ||
    event.status === "archived" ||
    (end ? Date.parse(end) < now.getTime() : !!event.date && event.date < today)
  )
    return {
      closed: true,
      label: "Event ended",
      detail:
        "This experience has ended. Your existing tickets remain in your wallet.",
    };
  if (event.status === "sold_out")
    return {
      closed: true,
      label: "Sold out",
      detail: "All available tickets for this event have been reserved.",
    };
  if (event.status !== "published")
    return {
      closed: true,
      label: "Reservations unavailable",
      detail: "Tickets are not currently open for this event.",
    };
  return { closed: false, label: "Tickets available", detail: "" };
}
function escapeCalendar(value: string) {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll("\r\n", "\n")
    .replaceAll("\r", "\n")
    .replaceAll("\n", "\\n")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,");
}
const utcStamp = (date: Date) =>
  date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
export function eventCalendar(
  event: EventTiming & {
    id: string;
    title: string;
    venue_name: string;
    address: string;
    city: string;
    description: string;
  },
  url: string,
  now = new Date(),
) {
  if (!Number.isFinite(Date.parse(event.starts_at))) return null;
  const end = eventEndIso(event);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Future Times Events//Web//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${event.id}@futuretimesevents.com`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART:${utcStamp(new Date(event.starts_at))}`,
    ...(end ? [`DTEND:${utcStamp(new Date(end))}`] : []),
    `SUMMARY:${escapeCalendar(event.title)}`,
    `LOCATION:${escapeCalendar([event.venue_name, event.address, event.city].filter(Boolean).join(", "))}`,
    `DESCRIPTION:${escapeCalendar(event.description)}`,
    `URL:${escapeCalendar(url)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  // Fold by UTF-8 byte length so emoji and non-ASCII names remain valid in calendar apps.
  return (
    lines
      .map((line) => {
        const chunks: string[] = [];
        let part = "",
          bytes = 0;
        for (const character of line) {
          const size = new TextEncoder().encode(character).length;
          if (bytes + size > 73) {
            chunks.push(part);
            part = " ";
            bytes = 1;
          }
          part += character;
          bytes += size;
        }
        chunks.push(part);
        return chunks.join("\r\n");
      })
      .join("\r\n") + "\r\n"
  );
}
