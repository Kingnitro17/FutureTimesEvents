import assert from "node:assert/strict";
import test from "node:test";
import {
  eventBookingState,
  eventCalendar,
  eventEndIso,
} from "../lib/event-detail.ts";
import {
  MOBILE_DESTINATIONS,
  activeMobileDestination,
  hideMobileNavigation,
} from "../lib/mobile-navigation.ts";
const event = {
  id: "11111111-1111-4111-8111-111111111111",
  date: "2026-10-27",
  time: "20:00:00",
  starts_at: "2026-10-27T18:00:00Z",
  end_time: "02:00:00",
  status: "published",
  title: "Future Times",
  venue_name: "Harare venue",
  address: "",
  city: "Harare",
  description: "An evening together.",
};
test("overnight events remain bookable until their real local end time", () => {
  assert.equal(eventEndIso(event), "2026-10-28T00:00:00.000Z");
  assert.equal(
    eventBookingState(event, new Date("2026-10-27T23:00:00Z")).closed,
    false,
  );
  assert.equal(
    eventBookingState(event, new Date("2026-10-28T00:01:00Z")).label,
    "Event ended",
  );
  assert.equal(
    eventBookingState(
      { ...event, ends_at: "2026-10-28T03:00:00Z" },
      new Date("2026-10-28T02:00:00Z"),
    ).closed,
    false,
  );
});
test("cancelled, postponed, ended and sold-out events have honest distinct booking states", () => {
  const now = new Date("2026-10-27T10:00:00Z");
  assert.equal(
    eventBookingState({ ...event, status: "cancelled" }, now).label,
    "Event cancelled",
  );
  assert.equal(
    eventBookingState({ ...event, status: "postponed" }, now).label,
    "New date to be confirmed",
  );
  assert.equal(
    eventBookingState({ ...event, status: "sold_out" }, now).label,
    "Sold out",
  );
  assert.equal(
    eventBookingState({ ...event, status: "draft" }, now).closed,
    true,
  );
  assert.equal(
    eventBookingState({ ...event, date: "2026-10-25", end_time: null }, now)
      .label,
    "Event ended",
  );
});
test("calendar downloads use UTC, escape authored content and preserve UTF-8 while folding lines", () => {
  const content = eventCalendar(
    {
      ...event,
      title: "A, B; C\nSECOND:header",
      description: "é🎵".repeat(80),
    },
    "https://www.futuretimesevents.com/events/test",
    new Date("2026-10-01T00:00:00Z"),
  );
  assert.ok(content.includes("DTSTART:20261027T180000Z\r\n"));
  assert.ok(content.includes("DTEND:20261028T000000Z\r\n"));
  assert.ok(content.includes("SUMMARY:A\\, B\\; C\\nSECOND:header"));
  for (const line of content.split("\r\n"))
    assert.ok(new TextEncoder().encode(line).length <= 75);
  assert.equal(
    eventCalendar(
      { ...event, starts_at: "not a date" },
      "https://example.test",
    ),
    null,
  );
  assert.ok(
    !eventCalendar(
      { ...event, end_time: null },
      "https://example.test",
    ).includes("DTEND:"),
  );
});
test("mobile destinations match the Flutter dock and detail screens use their own action bar", () => {
  assert.deepEqual(
    MOBILE_DESTINATIONS.map((item) => item.label),
    ["Home", "Discover", "Hire", "Tickets", "Profile"],
  );
  assert.equal(activeMobileDestination("/events/a-show"), "/events");
  assert.equal(activeMobileDestination("/community"), "/profile");
  assert.equal(
    activeMobileDestination("/equipment-hire/cabanas"),
    "/equipment-hire",
  );
  for (const route of [
    "/events/a-show",
    "/ticket/id",
    "/checkin",
    "/checkout/id",
    "/login",
  ])
    assert.equal(hideMobileNavigation(route), true, route);
  for (const route of ["/", "/events", "/tickets", "/map", "/profile"])
    assert.equal(hideMobileNavigation(route), false, route);
  assert.equal(hideMobileNavigation("/events-other"), false);
});
