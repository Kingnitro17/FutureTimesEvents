import test from "node:test";
import assert from "node:assert/strict";
import { organizerSummary } from "../lib/organizer-workspace.ts";
const event = {
  id: "own-event",
  title: "Our event",
  status: "published",
  slug: "our-event",
  date: "2026-10-23",
  time: "18:00",
  venue_name: null,
  venue: null,
  city: null,
  image_url: null,
  capacity: 100,
  description: null,
  organizer_notes: null,
};
const ticket = (
  id,
  status,
  event_id = "own-event",
  issued_at = "2026-10-22T22:30:00Z",
) => ({ id, status, event_id, issued_at });
test("organiser totals only count own valid admissions and deduplicate rows", () => {
  const rows = [
    ticket("one", "issued"),
    ticket("one", "issued"),
    ticket("two", "checked_in"),
    ticket("three", "cancelled"),
    ticket("four", "revoked"),
    ticket("other", "issued", "unrelated-event"),
  ];
  const summary = organizerSummary(
    [event],
    rows,
    new Date("2026-10-23T10:00:00Z"),
  );
  assert.equal(summary.events, 1);
  assert.equal(summary.published, 1);
  assert.equal(summary.issued, 2);
  assert.equal(summary.checkedIn, 1);
  assert.deepEqual(summary.byEvent["own-event"], { issued: 2, checkedIn: 1 });
  assert.equal(summary.byEvent["unrelated-event"], undefined);
});
test("ticket activity respects Zimbabwe midnight and excludes dates outside the window", () => {
  const summary = organizerSummary(
    [event],
    [
      ticket("cat", "issued"),
      ticket("older", "issued", "own-event", "2026-09-01T12:00:00Z"),
    ],
    new Date("2026-10-23T10:00:00Z"),
  );
  assert.equal(summary.activity.length, 14);
  assert.equal(summary.activity.at(-1).date, "2026-10-23");
  assert.equal(summary.activity.at(-1).tickets, 1);
  assert.equal(
    summary.activity.reduce((sum, day) => sum + day.tickets, 0),
    1,
  );
});
test("empty workspaces have no sample sales or invented breakdowns", () => {
  const summary = organizerSummary([], [], new Date("2026-10-23T10:00:00Z"));
  assert.equal(summary.issued, 0);
  assert.equal(summary.checkedIn, 0);
  assert.equal(
    summary.activity.every((day) => day.tickets === 0),
    true,
  );
  assert.deepEqual(summary.byEvent, {});
});
