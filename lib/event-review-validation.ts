export interface ReviewInventory {
  price: number | string;
  quantity_total: number;
  quantity_available: number;
  is_active: boolean;
}
export function publicationIssue(
  event: {
    capacity: number | null;
    starts_at: string | null;
    title?: string;
    venue_name?: string | null;
  },
  inventory: ReviewInventory[],
  now = Date.now(),
) {
  if (
    !event.starts_at ||
    !Number.isFinite(Date.parse(event.starts_at)) ||
    Date.parse(event.starts_at) <= now
  )
    return "Set a future event start time before publication.";
  if (
    !event.capacity ||
    !Number.isInteger(event.capacity) ||
    event.capacity < 1
  )
    return "Set a valid event capacity before publication.";
  const active = inventory.filter((item) => item.is_active);
  if (!active.length || !active.some((item) => item.quantity_total > 0))
    return "Configure active ticket inventory before publication.";
  if (
    active.some(
      (item) =>
        !Number.isInteger(item.quantity_total) ||
        item.quantity_total < 0 ||
        !Number.isInteger(item.quantity_available) ||
        item.quantity_available < 0 ||
        item.quantity_available > item.quantity_total ||
        !Number.isFinite(Number(item.price)) ||
        Number(item.price) < 0,
    )
  )
    return "Correct invalid ticket prices or quantities before publication.";
  if (
    active.reduce((sum, item) => sum + item.quantity_total, 0) > event.capacity
  )
    return "Ticket inventory exceeds the event capacity.";
  return null;
}
