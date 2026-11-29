import test from "node:test";
import assert from "node:assert/strict";
import { eventMapLocation, eventMapDestination } from "../lib/event-map.ts";
test("venue coordinates take precedence over area locations", () => {
  assert.deepEqual(
    eventMapLocation({ lat: -20.12, lng: 28.62, city: "Bulawayo" }),
    { lat: -20.12, lng: 28.62, approximate: false },
  );
  assert.equal(
    eventMapDestination({
      lat: -20.12,
      lng: 28.62,
      city: "Bulawayo",
      venue: "Country Club",
      address: "",
    }),
    "-20.12,28.62",
  );
});
test("directions never use approximate area coordinates as an exact venue", () => {
  assert.equal(
    eventMapDestination({
      ...eventMapLocation({ city: "Bulawayo" }),
      city: "Bulawayo",
      venue: "Country Club",
      address: "Lochview Road",
    }),
    "Country Club, Lochview Road, Bulawayo, Zimbabwe",
  );
  assert.equal(
    eventMapDestination({
      city: " Harare ",
      venue: "TBA",
      address: " 10 Main Street ",
    }),
    "10 Main Street, Harare, Zimbabwe",
  );
});
test("all current upcoming event areas remain discoverable without inventing exact venue coordinates", () => {
  for (const city of [
    "Bulawayo",
    "Mutare",
    "Honde Valley",
    "Bindura",
    "Marondera",
  ])
    assert.equal(
      eventMapLocation({ city, lat: null, lng: null }).approximate,
      true,
      city,
    );
  assert.equal(eventMapLocation({ city: "  BULAWAYO " }).approximate, true);
  assert.equal(eventMapLocation({ city: "Unknown venue" }), null);
  assert.equal(
    eventMapLocation({ city: "Mutare", lat: NaN, lng: Infinity }).approximate,
    true,
  );
  assert.equal(
    eventMapDestination({
      lat: null,
      lng: null,
      city: "Bulawayo",
      venue: "Country Club",
      address: "Lochview Road",
    }),
    "Country Club, Lochview Road, Bulawayo, Zimbabwe",
  );
});
