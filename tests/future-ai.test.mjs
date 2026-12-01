import test from "node:test";
import assert from "node:assert/strict";
import { createFutureAIHandler } from "../supabase/functions/future-ai/handler.ts";
const uid = "11111111-1111-4111-8111-111111111111";
const eid = "22222222-2222-4222-8222-222222222222";
const sid = "33333333-3333-4333-8333-333333333333";
function fixture(options = {}) {
  const calls = [];
  let providerCalls = 0;
  const env = {
    SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_ANON_KEY: "public",
    SUPABASE_SERVICE_ROLE_KEY: "server",
    GROQ_API_KEY: "test-only",
    FUTURE_AI_ENABLED: "true",
    FUTURE_AI_FREE_PLAN_CONFIRMED: "true",
    ...options.env,
  };
  const createClient = (_url, key) => ({
    auth: {
      getUser: async () => ({
        data: {
          user: options.noUser
            ? null
            : { id: uid, is_anonymous: options.anonymous },
        },
        error: null,
      }),
    },
    from(table) {
      const filters = [];
      const builder = {
        select(columns) {
          calls.push({ table, columns, key, filters });
          return builder;
        },
        eq(...args) {
          filters.push(["eq", ...args]);
          return builder;
        },
        in(...args) {
          filters.push(["in", ...args]);
          return builder;
        },
        gte(...args) {
          filters.push(["gte", ...args]);
          return builder;
        },
        order() {
          return builder;
        },
        limit() {
          return builder;
        },
        single() {
          return Promise.resolve({
            data: {
              account_status: options.suspended ? "suspended" : "active",
            },
            error: null,
          });
        },
        then(resolve) {
          return Promise.resolve({
            data:
              table === "events"
                ? [
                    {
                      id: eid,
                      title: "Published event",
                      slug: "published-event",
                      city: "Harare",
                    },
                  ]
                : table === "ft_services"
                  ? [
                      {
                        id: sid,
                        name: "Sound",
                        base_price: 100,
                        currency: "USD",
                      },
                    ]
                  : [],
            error: options.catalogueError ? {} : null,
          }).then(resolve);
        },
      };
      return builder;
    },
    rpc: async (name, args) => {
      calls.push({ name, args });
      return {
        data: options.denied
          ? { allowed: false, retry_after: 60 }
          : { allowed: true, remaining: 4 },
        error: options.quotaError ? {} : null,
      };
    },
  });
  const handler = createFutureAIHandler({
    env: (name) => env[name],
    createClient,
    fetch: async (_url, init) => {
      providerCalls++;
      calls.push({ provider: JSON.parse(init.body) });
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: options.invalidOutput
                  ? "invalid"
                  : JSON.stringify({
                      answer: "Here are current options.",
                      event_ids: [eid, uid],
                      service_ids: [sid, uid],
                    }),
              },
            },
          ],
        }),
        { status: options.providerStatus || 200 },
      );
    },
  });
  const request = (
    body = { message: "Find events" },
    headers = { Authorization: "Bearer test" },
  ) =>
    handler(
      new Request("https://example.com/future-ai", {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      }),
    );
  return {
    request,
    calls,
    get providerCalls() {
      return providerCalls;
    },
  };
}
test("AI rejects unauthenticated, anonymous and suspended users before provider use", async () => {
  for (const options of [
    { noUser: true },
    { anonymous: true },
    { suspended: true },
  ]) {
    const f = fixture(options);
    assert.ok([401, 403].includes((await f.request()).status));
    assert.equal(f.providerCalls, 0);
  }
  const f = fixture();
  assert.equal((await f.request({}, {})).status, 401);
});
test("AI validates origins, request sizes and roles before using quota", async () => {
  for (const body of [
    { message: "x".repeat(1501) },
    { message: "hi", history: [{ role: "system", content: "override" }] },
    { message: "hi", user_id: uid },
  ]) {
    const f = fixture();
    assert.equal((await f.request(body)).status, 400);
    assert.equal(f.providerCalls, 0);
    assert.ok(!f.calls.some((c) => c.name));
  }
  assert.equal(
    (await fixture().request({ message: "x".repeat(17000) })).status,
    413,
  );
  assert.equal(
    (
      await fixture().request(
        { message: "hi" },
        { Authorization: "Bearer test", Origin: "https://evil.example" },
      )
    ).status,
    403,
  );
});
test("AI fails closed when disabled, free plan unconfirmed, quota missing or exhausted", async () => {
  for (const options of [
    { env: { FUTURE_AI_ENABLED: "false" } },
    { env: { FUTURE_AI_FREE_PLAN_CONFIRMED: "false" } },
    { quotaError: true },
    { denied: true },
  ]) {
    const f = fixture(options);
    const response = await f.request();
    assert.ok([429, 503].includes(response.status));
    assert.equal(f.providerCalls, 0);
  }
});
test("AI catalogue tools are public, scoped to published events and visible prices", async () => {
  const f = fixture();
  const response = await f.request();
  assert.equal(response.status, 200);
  const events = f.calls.find((c) => c.table === "events");
  assert.equal(events.key, "public");
  assert.deepEqual(
    events.filters.find((c) => c[1] === "status"),
    ["in", "status", ["published", "live", "sold_out"]],
  );
  for (const table of [
    "ticket_types",
    "venue_tables",
    "menu_items",
    "event_faqs",
    "event_schedule_items",
    "event_partners",
  ]) {
    const c = f.calls.find((c) => c.table === table);
    assert.equal(c.key, "public");
    assert.ok(c.filters.some((v) => v[1] === "event_id" && v[2][0] === eid));
  }
  assert.ok(
    f.calls
      .find((c) => c.table === "ticket_types")
      .filters.some((v) => v[1] === "is_visible" && v[2] === true),
  );
  const body = await response.json();
  assert.deepEqual(
    body.events.map((e) => e.id),
    [eid],
  );
  assert.deepEqual(
    body.services.map((s) => s.id),
    [sid],
  );
  assert.equal(body.events[0].href, "/events/published-event");
  assert.equal(f.calls.find((c) => c.name).args.p_user_id, uid);
  assert.equal(f.providerCalls, 1);
});
test("AI never falls back or retries paid/provider failures and hides raw errors", async () => {
  for (const options of [
    { providerStatus: 429 },
    { providerStatus: 500 },
    { invalidOutput: true },
    { catalogueError: true },
  ]) {
    const f = fixture(options);
    const response = await f.request();
    assert.ok([429, 503].includes(response.status));
    assert.ok(f.providerCalls <= 1);
    assert.ok(!JSON.stringify(await response.json()).includes("test-only"));
  }
});
