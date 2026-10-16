import test from "node:test";
import assert from "node:assert/strict";
import {
  bookingRequestSchema,
  hireDatesSchema,
  availabilitySchema,
  serviceSchema,
} from "../lib/hire-validation.ts";

const start = new Date(Date.now() + 86400000).toISOString();
const end = new Date(Date.now() + 172800000).toISOString();
const request = {
  serviceId: "50fbaf99-7946-4d02-b4c5-700256e61b99",
  eventId: "5a05687e-2e42-40c9-a7a2-f7df681f0cb7",
  quantity: 1,
  notes: "",
  start,
  end,
};
test("hire periods must be future dates with a later end", () => {
  assert.equal(hireDatesSchema.safeParse({ start, end }).success, true);
  assert.equal(hireDatesSchema.safeParse({ start, end: start }).success, false);
  assert.equal(
    hireDatesSchema.safeParse({ start: end, end: start }).success,
    false,
  );
  assert.equal(
    hireDatesSchema.safeParse({ start: "2000-01-01T00:00:00Z", end }).success,
    false,
  );
});
test("hire requests reject invalid event ownership references and quantities before RPC", () => {
  assert.equal(bookingRequestSchema.safeParse(request).success, true);
  for (const quantity of [0, -1, 1.5, NaN])
    assert.equal(
      bookingRequestSchema.safeParse({ ...request, quantity }).success,
      false,
    );
  assert.equal(
    bookingRequestSchema.safeParse({ ...request, eventId: "" }).success,
    false,
  );
  assert.equal(
    bookingRequestSchema.safeParse({ ...request, notes: "a".repeat(2001) })
      .success,
    false,
  );
});
test("invalid availability responses cannot be shown as confirmed stock", () => {
  assert.equal(availabilitySchema.safeParse(null).success, false);
  assert.equal(availabilitySchema.safeParse({ total: 3 }).success, false);
  assert.deepEqual(
    availabilitySchema.parse({ total: 3, booked: 3, available: 0 }),
    { total: 3, booked: 3, available: 0 },
  );
});
test("catalogue accepts database numeric strings without inventing price or stock", () => {
  const service = {
    id: request.serviceId,
    name: "Stage",
    category: "stages",
    description: null,
    image_url: null,
    base_price: "800.00",
    currency: "USD",
    unit: "day",
    deposit_percent: 30,
    total_quantity: 1,
  };
  assert.equal(serviceSchema.parse(service).base_price, 800);
  assert.equal(
    serviceSchema.safeParse({ ...service, base_price: "unknown" }).success,
    false,
  );
  assert.equal(
    serviceSchema.safeParse({ ...service, total_quantity: -1 }).success,
    false,
  );
});
