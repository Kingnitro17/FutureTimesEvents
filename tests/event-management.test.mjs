import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url),
  ts = require("typescript");
const root = path.resolve(import.meta.dirname, "..");
function load(
  relative,
  overrides = {},
  env = { SUPABASE_SERVICE_ROLE_KEY: "test-server-key" },
) {
  const code = ts.transpileModule(
    fs.readFileSync(path.join(root, relative), "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    },
  ).outputText;
  const loadedModule = { exports: {} };
  new Function("require", "module", "exports", "process", code)(
    (id) =>
      id in overrides
        ? overrides[id]
        : id.startsWith("@/")
          ? load(id.slice(2) + ".ts", overrides, env)
          : require(id),
    loadedModule,
    loadedModule.exports,
    { env },
  );
  return loadedModule.exports;
}
const { eventDraftSchema, eventDraftError } = load("lib/event-draft.ts");
const { publicationIssue } = load("lib/event-review-validation.ts");
const eventId = "11111111-1111-4111-8111-111111111111";
const draft = {
  title: "Future celebration",
  category: "Music",
  date: "2099-12-01",
  time: "18:00",
  venue: "Test venue",
  city: "Harare",
  price: "12.50",
  capacity: "100",
  description: "An event with clear details.",
};
test("event drafts validate calendar dates, CAT start time, integer capacity and currency precision", () => {
  const parsed = eventDraftSchema.parse(draft);
  assert.equal(parsed.price, 12.5);
  assert.equal(parsed.capacity, 100);
  for (const invalid of [
    { title: "   " },
    { date: "2099-02-30" },
    { time: "25:01" },
    { date: "2020-01-01" },
    { price: "" },
    { price: "-1" },
    { price: "1.001" },
    { capacity: "1.2" },
    { capacity: "0" },
  ])
    assert.equal(
      eventDraftSchema.safeParse({ ...draft, ...invalid }).success,
      false,
      JSON.stringify(invalid),
    );
  assert.match(eventDraftError({ code: "42501" }), /permission/);
});
test("publication rejects absent, inactive, over-capacity and malformed ticket inventory", () => {
  const event = { capacity: 100, starts_at: "2099-12-01T18:00:00+02:00" };
  const tier = {
    price: 0,
    quantity_total: 100,
    quantity_available: 100,
    is_active: true,
  };
  assert.equal(publicationIssue(event, [tier]), null);
  for (const inventory of [
    [],
    [{ ...tier, is_active: false }],
    [{ ...tier, quantity_total: 101 }],
    [{ ...tier, quantity_available: 101 }],
    [{ ...tier, price: -1 }],
    [{ ...tier, quantity_total: 1.5 }],
  ])
    assert.ok(publicationIssue(event, inventory));
  assert.match(
    publicationIssue({ ...event, starts_at: "2000-01-01" }, [tier]),
    /future/,
  );
});
function fixture(options = {}) {
  const writes = [],
    filters = [];
  const state = {
    event: {
      id: eventId,
      organizer_id: "owner",
      status: "draft",
      title: "Test event",
      organizer_name: "Organiser",
      capacity: 100,
      price: 10,
      starts_at: "2099-12-01T18:00:00+02:00",
      updated_at: "2026-10-01T12:00:00Z",
      published_at: null,
      ...options.event,
    },
    inventory: options.inventory ?? [],
  };
  const db = {
    from(table) {
      let op = "select",
        payload;
      const chain = {
        select() {
          return chain;
        },
        eq(key, value) {
          filters.push({ table, key, value });
          return chain;
        },
        maybeSingle() {
          return Promise.resolve(resolve());
        },
        single() {
          return Promise.resolve(resolve());
        },
        update(value) {
          op = "update";
          payload = value;
          return chain;
        },
        insert(value) {
          op = "insert";
          payload = value;
          return chain;
        },
        upsert(value, config) {
          op = "upsert";
          payload = value;
          assert.equal(config.ignoreDuplicates, true);
          return chain;
        },
        then(a, b) {
          return Promise.resolve(resolve()).then(a, b);
        },
      };
      function resolve() {
        if (op !== "select") {
          writes.push({ table, op, payload });
          if (table === "ticket_types") state.inventory = [{ ...payload }];
          return {
            data: table === "events" ? { ...state.event, ...payload } : payload,
            error: null,
          };
        }
        if (table === "profiles")
          return {
            data: {
              role: options.role ?? "event_manager",
              account_status: options.active === false ? "suspended" : "active",
            },
            error: null,
          };
        if (table === "events") return { data: state.event, error: null };
        if (table === "ticket_types")
          return { data: state.inventory, error: null };
        return { data: null, error: null, count: 0 };
      }
      return chain;
    },
  };
  const overrides = {
    "@/lib/supabase/server": {
      createSupabaseServerClient: async () => ({
        auth: {
          getUser: async () => ({
            data: { user: options.anonymous ? null : { id: "owner" } },
          }),
        },
      }),
    },
    "@/lib/supabase/admin": { getSupabaseAdminClient: () => db },
    "@/lib/events/review": { queueEventReviewNotifications: async () => null },
  };
  const handler = load(
    options.review
      ? "app/api/admin/events/review/route.ts"
      : "app/api/events/submit/route.ts",
    overrides,
    options.noKey ? {} : { SUPABASE_SERVICE_ROLE_KEY: "test-only" },
  ).POST;
  const send = (body) =>
    handler(
      new Request("http://localhost/api/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    );
  return { send, writes, filters };
}
test("submitting own draft creates one general admission tier from the saved price and capacity", async () => {
  const f = fixture();
  const response = await f.send({ eventId });
  assert.equal(response.status, 200);
  const ticket = f.writes.find((w) => w.table === "ticket_types");
  assert.equal(ticket.payload.price, 10);
  assert.equal(ticket.payload.quantity_total, 100);
  assert.equal(ticket.payload.id, eventId);
  assert.equal(
    f.writes.find((w) => w.table === "events").payload.status,
    "pending_review",
  );
  assert.ok(f.filters.some((f) => f.key === "updated_at"));
});
test("submission preserves existing custom inventory and rejects unrelated event owners", async () => {
  const f = fixture({
    inventory: [
      {
        id: "custom",
        price: 20,
        quantity_total: 50,
        quantity_available: 25,
        is_active: true,
      },
    ],
  });
  assert.equal((await f.send({ eventId })).status, 200);
  assert.equal(
    f.writes.some((w) => w.table === "ticket_types"),
    false,
  );
  const unrelated = fixture({ event: { organizer_id: "someone-else" } });
  assert.equal((await unrelated.send({ eventId })).status, 404);
  assert.equal(unrelated.writes.length, 0);
});
test("review fails closed for attendees, organisers, suspended admins and empty inventory", async () => {
  for (const config of [
    { role: "attendee" },
    { role: "event_manager" },
    { role: "super_admin", active: false },
  ]) {
    const f = fixture({
      ...config,
      review: true,
      event: { status: "pending_review" },
    });
    assert.equal(
      (await f.send({ eventId, action: "approve_publish" })).status,
      403,
    );
    assert.equal(f.writes.length, 0);
  }
  const empty = fixture({
    review: true,
    role: "super_admin",
    event: { status: "pending_review" },
  });
  assert.equal(
    (await empty.send({ eventId, action: "approve_publish" })).status,
    422,
  );
  assert.equal(empty.writes.length, 0);
});
test("super-admin publication checks status and revision, while changes require a reason", async () => {
  const f = fixture({
    review: true,
    role: "super_admin",
    event: { status: "pending_review" },
    inventory: [
      {
        price: 0,
        quantity_total: 100,
        quantity_available: 100,
        is_active: true,
      },
    ],
  });
  assert.equal(
    (await f.send({ eventId, action: "approve_publish" })).status,
    200,
  );
  assert.equal(f.writes[0].payload.status, "published");
  assert.ok(
    f.filters.some((v) => v.key === "status" && v.value === "pending_review"),
  );
  assert.ok(f.filters.some((v) => v.key === "updated_at"));
  const missingReason = fixture({
    review: true,
    role: "super_admin",
    event: { status: "pending_review" },
  });
  assert.equal(
    (await missingReason.send({ eventId, action: "request_changes" })).status,
    400,
  );
});
test("missing server configuration returns a clear error and cannot change data", async () => {
  const f = fixture({ noKey: true });
  const response = await f.send({ eventId });
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /draft is safe/);
  assert.equal(f.writes.length, 0);
  const anon = fixture({ anonymous: true, noKey: true });
  assert.equal((await anon.send({ eventId })).status, 401);
});

test("the create form saves a validated owned draft and keeps errors recoverable", async () => {
  const React = require("react");
  async function run(error) {
    let hook = 0;
    const writes = [],
      updates = [];
    const client = {
      from(table) {
        const query = {
          insert(payload) {
            writes.push({ table, payload });
            return query;
          },
          select() {
            return query;
          },
          single: async () => ({ data: error ? null : { id: eventId }, error }),
        };
        return query;
      },
    };
    const overrides = {
      react: {
        ...React,
        useEffect: () => {},
        useRef: (value) => ({ current: value }),
        useState: (initial) => {
          const index = hook++;
          return [
            index === 1 ? "create" : index === 2 ? draft : initial,
            (value) => updates.push({ index, value }),
          ];
        },
      },
      "next/navigation": { useRouter: () => ({ refresh: () => {} }) },
      "next/image": { __esModule: true, default: "img" },
      "next/link": { __esModule: true, default: "a" },
      recharts: new Proxy({}, { get: () => () => null }),
      "react-hot-toast": {
        __esModule: true,
        default: { success: () => {}, error: () => {} },
      },
      "@/components/onboarding/CityOptions": {
        __esModule: true,
        default: () => null,
      },
      "@/lib/auth-context": {
        useAuth: () => ({
          user: { id: "owner", name: "Test owner" },
          isOrganizer: true,
          isAdmin: false,
          isLoading: false,
          profileError: null,
        }),
      },
      "@/lib/supabase": { supabase: client },
      "@/lib/useOrganizerWorkspace": {
        useOrganizerWorkspace: () => ({
          events: [],
          tickets: [],
          loading: false,
          error: "",
          ticketError: "",
          refetch: async () => {},
        }),
      },
      "./dashboard.module.css": { __esModule: true, default: {} },
    };
    const tree = load("app/dashboard/page.tsx", overrides).default();
    function findForm(node) {
      if (!node || typeof node !== "object") return null;
      if (node.type === "form") return node;
      for (const child of React.Children.toArray(node.props?.children)) {
        const form = findForm(child);
        if (form) return form;
      }
      return null;
    }
    const form = findForm(tree);
    assert.ok(form, "the create view contains a real form");
    await form.props.onSubmit({ preventDefault() {} });
    return { writes, updates };
  }
  const valid = await run(null);
  assert.equal(valid.writes.length, 1);
  assert.equal(valid.writes[0].payload.organizer_id, "owner");
  assert.equal(valid.writes[0].payload.created_by, "owner");
  assert.equal(valid.writes[0].payload.status, "draft");
  assert.equal(valid.writes[0].payload.price, 12.5);
  assert.equal(valid.writes[0].payload.starts_at, "2099-12-01T18:00:00+02:00");
  const failed = await run({ code: "42501" });
  assert.ok(
    failed.updates.some(
      (update) =>
        typeof update.value === "string" && update.value.includes("permission"),
    ),
  );
});
