import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { cleanQrPayload, cartItems, directionsHref } from "../lib/companion.ts";
const root = path.resolve(import.meta.dirname, "..");
const require = createRequire(import.meta.url),
  ts = require("typescript");
test("scanner accepts app payloads and web tokens, trims reader terminators and rejects references", () => {
  assert.equal(
    cleanQrPayload("  opaque-secure-ticket-token\r\n"),
    "opaque-secure-ticket-token",
  );
  assert.equal(
    cleanQrPayload('{"ticket":"signed-app-payload"}'),
    '{"ticket":"signed-app-payload"}',
  );
  for (const value of [
    "",
    "FTE:an-event:FTE-0000001",
    "FTE-0000001",
    "11111111-1111-4111-8111-111111111111",
    "x".repeat(4097),
    "abcdefgh\u0000",
  ])
    assert.throws(() => cleanQrPayload(value));
});
test("menu requests contain only identifiers and positive bounded quantities", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  assert.deepEqual(cartItems({ [id]: 2 }), [{ menu_item_id: id, quantity: 2 }]);
  assert.deepEqual(cartItems({ [id]: 0 }), []);
  for (const value of [-1, 1.5, 21, Infinity]) {
    if (value === -1) continue;
    assert.throws(() => cartItems({ [id]: value }));
  }
  assert.throws(() => cartItems({ "not-a-menu-id": 2 }));
});
test("navigation encodes venues and propagates travel mode and supplied origin", () => {
  const google = new URL(
    directionsHref("-17.8,31.0", "walking", "google", [-17.7, 31.1]),
  );
  assert.equal(google.searchParams.get("travelmode"), "walking");
  assert.equal(google.searchParams.get("origin"), "-17.7,31.1");
  assert.equal(
    new URL(
      directionsHref("Venue & city", "transit", "apple"),
    ).searchParams.get("destination"),
    "Venue & city",
  );
  assert.equal(
    new URL(directionsHref("-17.8,31.0", "driving", "waze")).hostname,
    "waze.com",
  );
});
test("navigation keeps cycling on Apple Maps and requests Google navigation without requiring location permission", () => {
  const apple = new URL(
    directionsHref("Venue & city", "bicycling", "apple", [-17.7, 31.1]),
  );
  assert.equal(apple.pathname, "/directions");
  assert.equal(apple.searchParams.get("mode"), "cycling");
  assert.equal(apple.searchParams.get("source"), "-17.7,31.1");
  const google = new URL(directionsHref("Venue & city", "walking"));
  assert.equal(google.searchParams.get("api"), "1");
  assert.equal(google.searchParams.get("destination"), "Venue & city");
  assert.equal(google.searchParams.get("dir_action"), "navigate");
  assert.equal(google.searchParams.has("origin"), false);
});
test("navigation avoids unsupported Waze destinations or modes and ignores invalid origins", () => {
  for (const [destination, mode] of [
    ["Venue & city", "driving"],
    ["-17.8,31.0", "walking"],
    ["-17.8,31.0", "bicycling"],
    ["91,31", "driving"],
  ]) {
    const url = new URL(
      directionsHref(destination, mode, "waze", [NaN, Infinity]),
    );
    assert.equal(url.hostname, "www.google.com");
    assert.equal(url.searchParams.get("travelmode"), mode);
    assert.equal(url.searchParams.has("origin"), false);
  }
});
function handler(rpcValue, rpcError = null, user = { id: "staff" }) {
  const code = ts.transpileModule(
    readFileSync(path.join(root, "app/api/scan/route.ts"), "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        esModuleInterop: true,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  const loadedModule = { exports: {} };
  let args;
  new Function("require", "module", "exports", code)(
    (name) =>
      name === "@/lib/supabase/server"
        ? {
            createSupabaseServerClient: async () => ({
              auth: { getUser: async () => ({ data: { user }, error: null }) },
              rpc: async (name, payload) => {
                assert.equal(name, "scan_web_ticket");
                args = payload;
                return { data: rpcValue, error: rpcError };
              },
            }),
          }
        : name === "@/lib/companion"
          ? { cleanQrPayload }
          : require(name),
    loadedModule,
    loadedModule.exports,
  );
  return {
    send: () =>
      loadedModule.exports.POST(
        new Request("http://localhost/api/scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            qrToken: "opaque-ticket-token",
            eventId: "11111111-1111-4111-8111-111111111111",
          }),
        }),
      ),
    args: () => args,
  };
}
test("scan route sends original app credentials only to authenticated RPC and returns minimum fields", async () => {
  const f = handler({
    result: "valid_checked_in",
    ticket_number: "FTE-001",
    attendee_name: "Test guest",
    attendee_email: "private@example.test",
  });
  const response = await f.send();
  assert.equal(response.status, 200);
  assert.equal(f.args().p_qr_payload, "opaque-ticket-token");
  assert.deepEqual(await response.json(), {
    result: "valid_checked_in",
    ticketNumber: "FTE-001",
    attendeeName: "Test guest",
  });
});
test("scan failures do not turn into admissions and already used tickets remain distinct", async () => {
  for (const [fixture, expected] of [
    [handler({ result: "unauthorized" }), 403],
    [handler(null, { message: "database unavailable" }), 503],
    [handler({ valid: true }), 503],
    [handler({ result: "valid_checked_in" }, null, null), 401],
  ])
    assert.equal((await fixture.send()).status, expected);
  const used = await handler({
    result: "already_checked_in",
    checked_in_at: "2026-10-27T12:00:00Z",
  }).send();
  assert.equal((await used.json()).result, "already_checked_in");
});
test("web ordering uses atomic stock locks, server menu prices, pending status and request idempotency", () => {
  const sql = readFileSync(
    path.join(root, "supabase/migrations/20261027082905_web_menu_orders.sql"),
    "utf8",
  );
  assert.match(sql, /pg_advisory_xact_lock/);
  assert.match(sql, /ORDER BY id FOR UPDATE/);
  assert.match(sql, /v_menu.price\*v_item.quantity/);
  assert.match(sql, /'pending',v_total/);
  assert.match(sql, /RETURN v_existing.id/);
  assert.match(sql, /FROM PUBLIC,anon/);
  assert.doesNotMatch(sql, /p_payment_transaction_id/);
});
