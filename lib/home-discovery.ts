export type DiscoveryDate = "upcoming" | "today" | "this_week" | "this_month";
export interface DiscoveryEvent {
  dateISO: string;
  city: string;
  title: string;
  venue: string;
  category: string;
  description: string;
  tags: string[];
  featured: boolean;
  attendees: number;
}
export interface DiscoveryFilters {
  city: string;
  query: string;
  category: string;
  date: DiscoveryDate;
}
export function zimbabweToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Harare",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
export function filterDiscovery<T extends DiscoveryEvent>(
  events: T[],
  filters: DiscoveryFilters,
  today: string,
): T[] {
  const end = new Date(`${today}T00:00:00Z`);
  if (filters.date === "this_week") end.setUTCDate(end.getUTCDate() + 7);
  if (filters.date === "this_month") end.setUTCMonth(end.getUTCMonth() + 1, 0);
  const lastDate = end.toISOString().slice(0, 10);
  const query = filters.query.trim().toLowerCase();
  return events
    .filter((event) => {
      if (!event.dateISO || event.dateISO < today) return false;
      if (filters.date !== "upcoming" && event.dateISO > lastDate) return false;
      if (
        filters.city &&
        event.city.trim().toLowerCase() !== filters.city.toLowerCase()
      )
        return false;
      if (filters.category !== "all" && event.category !== filters.category)
        return false;
      return (
        !query ||
        [event.title, event.venue, event.city, event.description, ...event.tags]
          .join(" ")
          .toLowerCase()
          .includes(query)
      );
    })
    .sort((a, b) => a.dateISO.localeCompare(b.dateISO));
}
export function discoveryHref(filters: DiscoveryFilters) {
  const params = new URLSearchParams({ date: filters.date });
  if (filters.city) params.set("city", filters.city);
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.category !== "all") params.set("cat", filters.category);
  return `/events?${params}`;
}
