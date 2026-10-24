export interface WorkspaceEvent {
  category_label?: string;
  price?: number | string | null;
  review_notes?: string | null;
  id: string;
  title: string;
  slug: string | null;
  status: string;
  date: string | null;
  time: string | null;
  venue_name: string | null;
  venue: string | null;
  city: string | null;
  image_url: string | null;
  capacity: number | null;
  description: string | null;
  organizer_notes: string | null;
}
export interface WorkspaceTicket {
  id: string;
  event_id: string;
  status: string;
  issued_at: string;
}
export const EVENT_STATUSES: Record<string, { label: string; tone: string }> = {
  draft: { label: "Draft", tone: "muted" },
  pending_review: { label: "In review", tone: "purple" },
  changes_requested: { label: "Changes requested", tone: "amber" },
  published: { label: "Published", tone: "green" },
  rejected: { label: "Not approved", tone: "muted" },
  cancelled: { label: "Cancelled", tone: "muted" },
  completed: { label: "Completed", tone: "muted" },
};
export function organizerSummary(
  events: WorkspaceEvent[],
  tickets: WorkspaceTicket[],
  now = new Date(),
) {
  const own = new Set(events.map((event) => event.id));
  const unique = [
    ...new Map(
      tickets
        .filter((ticket) => own.has(ticket.event_id))
        .map((ticket) => [ticket.id, ticket]),
    ).values(),
  ];
  const admitted = unique.filter(
    (ticket) => ticket.status === "issued" || ticket.status === "checked_in",
  );
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Harare",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const today = formatter.format(now);
  const start = new Date(`${today}T12:00:00Z`);
  const activity = Array.from({ length: 14 }, (_, index) => {
    const day = new Date(start);
    day.setUTCDate(day.getUTCDate() - 13 + index);
    const date = day.toISOString().slice(0, 10);
    return {
      date,
      label: day.toLocaleDateString("en-GB", {
        timeZone: "Africa/Harare",
        month: "short",
        day: "numeric",
      }),
      tickets: 0,
    };
  });
  const byDate = new Map(activity.map((day) => [day.date, day]));
  const byEvent: Record<string, { issued: number; checkedIn: number }> = {};
  for (const ticket of admitted) {
    const event = byEvent[ticket.event_id] ?? { issued: 0, checkedIn: 0 };
    event.issued++;
    if (ticket.status === "checked_in") event.checkedIn++;
    byEvent[ticket.event_id] = event;
    const date = new Date(ticket.issued_at);
    if (Number.isFinite(date.getTime())) {
      const day = byDate.get(formatter.format(date));
      if (day) day.tickets++;
    }
  }
  return {
    events: own.size,
    published: events.filter((event) => event.status === "published").length,
    issued: admitted.length,
    checkedIn: admitted.filter((ticket) => ticket.status === "checked_in")
      .length,
    inReview: events.filter((event) => event.status === "pending_review")
      .length,
    drafts: events.filter((event) => event.status === "draft").length,
    activity,
    byEvent,
  };
}
