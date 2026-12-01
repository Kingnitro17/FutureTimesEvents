import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url),
  React = require("react"),
  ts = require("typescript");
const root = path.resolve(import.meta.dirname, "..");
function fixture(step, options = {}) {
  let hook = 0;
  const updates = [],
    saved = [],
    redirects = [];
  const preferences = {
    ready: true,
    city: "Harare",
    interests: ["Music", "Sports"],
    completed: false,
    completeOnboarding: (...values) => {
      saved.push(values);
      return true;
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
          index === 0
            ? step
            : index in (options.state ?? {})
              ? options.state[index]
              : initial,
          (value) => updates.push({ index, value }),
        ];
      },
    },
    "next/link": { __esModule: true, default: "a" },
    "next/image": { __esModule: true, default: () => null },
    "next/navigation": {
      useRouter: () => ({ replace: (value) => redirects.push(value) }),
      useSearchParams: () =>
        new URLSearchParams(options.params ?? "next=/tickets"),
    },
    "@/components/home/DiscoveryLocation": {
      useDiscoveryLocation: () => preferences,
    },
    "@/lib/discovery-preferences": require(
      path.join(root, "lib/discovery-preferences.ts"),
    ),
    "@/lib/zimbabwe-locations": require(
      path.join(root, "lib/zimbabwe-locations.ts"),
    ),
    "./onboarding.module.css": { __esModule: true, default: {} },
    "react-hot-toast": { __esModule: true, default: () => {} },
  };
  const source = ts.transpileModule(
    fs.readFileSync(
      path.join(root, "components/onboarding/WelcomeFlow.tsx"),
      "utf8",
    ),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    },
  ).outputText;
  const loadedModule = { exports: {} };
  new Function("require", "module", "exports", "window", source)(
    (id) => (id in overrides ? overrides[id] : require(id)),
    loadedModule,
    loadedModule.exports,
    {
      requestAnimationFrame: (callback) => {
        callback();
        return 1;
      },
      scrollTo: () => {},
    },
  );
  const shell = loadedModule.exports.default();
  const tree = shell.type(shell.props);
  function nodes(node, predicate, result = []) {
    if (!node || typeof node !== "object") return result;
    if (predicate(node)) result.push(node);
    for (const child of React.Children.toArray(node.props?.children))
      nodes(child, predicate, result);
    return result;
  }
  const text = (node) =>
    typeof node === "string" || typeof node === "number"
      ? String(node)
      : node && typeof node === "object"
        ? React.Children.toArray(node.props?.children).map(text).join("")
        : "";
  const button = (label) =>
    nodes(
      tree,
      (node) => node.type === "button" && text(node).includes(label),
    )[0];
  return { tree, nodes, text, button, updates, saved, redirects };
}
test("welcome renders a real three-step progress indicator with a next action", () => {
  const f = fixture(0);
  assert.equal(f.nodes(f.tree, (node) => node.type === "li").length, 3);
  assert.equal(
    f.nodes(f.tree, (node) => node.props?.["aria-current"] === "step").length,
    1,
  );
  assert.ok(f.text(f.tree).includes("45 cities and towns"));
  f.button("get started").props.onClick();
  assert.deepEqual(f.updates[0], { index: 0, value: 1 });
});
test("interest choices enforce the minimum without blocking the skip action", () => {
  const f = fixture(1, { state: { 2: [] } });
  assert.equal(
    f.nodes(
      f.tree,
      (node) => node.type === "button" && "aria-pressed" in node.props,
    ).length,
    10,
  );
  assert.equal(f.button("Continue").props.disabled, true);
  assert.equal(f.button("Skip for now").props.disabled, false);
});
test("location search reaches towns outside the major-city list and finish preserves the intended route", () => {
  const f = fixture(2, { state: { 1: "Filabusi", 3: "Filabusi" } });
  assert.ok(f.text(f.tree).includes("Matabeleland South"));
  assert.equal(
    f.nodes(
      f.tree,
      (node) => node.type === "button" && node.props?.["aria-pressed"] === true,
    ).length,
    1,
  );
  f.button("Find my good times").props.onClick();
  assert.deepEqual(f.saved, [["Filabusi", ["Music", "Sports"]]]);
  assert.deepEqual(f.redirects, ["/tickets"]);
});
test("skipping keeps existing preferences and prevents unsafe exit links", () => {
  const f = fixture(2, {
    state: { 1: "Mutare", 2: ["Culture", "Family"] },
    params: "next=https://example.com",
  });
  f.button("Skip for now").props.onClick();
  assert.deepEqual(f.saved, [["Harare", ["Music", "Sports"]]]);
  assert.deepEqual(f.redirects, ["/"]);
  f.button("Skip for now").props.onClick();
  assert.equal(f.saved.length, 1);
});

function accountGate(options = {}) {
  const redirects = [],
    removed = [],
    effects = [];
  const overrides = {
    react: { useEffect: (effect) => effects.push(effect) },
    "next/navigation": {
      usePathname: () => options.path ?? "/profile",
      useRouter: () => ({ replace: (value) => redirects.push(value) }),
    },
    "@/lib/auth-context": {
      useAuth: () => ({
        user: options.guest ? null : { id: "new-account" },
        isLoading: false,
      }),
    },
    "@/components/home/DiscoveryLocation": {
      useDiscoveryLocation: () => ({
        ready: true,
        completed: !!options.completed,
      }),
    },
    "@/lib/discovery-preferences": require(
      path.join(root, "lib/discovery-preferences.ts"),
    ),
  };
  const code = ts.transpileModule(
    fs.readFileSync(
      path.join(root, "components/onboarding/OnboardingAccountGate.tsx"),
      "utf8",
    ),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  const loadedModule = { exports: {} };
  new Function("require", "module", "exports", "localStorage", code)(
    (id) => overrides[id] ?? require(id),
    loadedModule,
    loadedModule.exports,
    {
      getItem: () => {
        if (options.blocked) throw Error("Blocked storage");
        return "pending" in options ? options.pending : "/tickets";
      },
      removeItem: (key) => removed.push(key),
    },
  );
  loadedModule.exports.default();
  effects.forEach((effect) => effect());
  return { redirects, removed };
}
test("email-confirmed signups enter welcome from their landing page with the intended destination", () => {
  assert.deepEqual(accountGate().redirects, ["/welcome?next=%2Ftickets"]);
  assert.deepEqual(accountGate({ guest: true }).redirects, []);
  assert.deepEqual(accountGate({ pending: null }).redirects, []);
  assert.deepEqual(accountGate({ path: "/reset-password" }).redirects, []);
  assert.deepEqual(accountGate({ path: "/events/a-show" }).redirects, []);
});
test("already completed onboarding continues directly and unavailable storage cannot trap users", () => {
  const completed = accountGate({ completed: true });
  assert.deepEqual(completed.redirects, ["/tickets"]);
  assert.equal(completed.removed.length, 1);
  assert.deepEqual(accountGate({ blocked: true }).redirects, []);
  assert.deepEqual(accountGate({ pending: "https://example.com" }).redirects, [
    "/welcome?next=%2F",
  ]);
});
