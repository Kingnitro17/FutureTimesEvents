import assert from "node:assert/strict";
import test from "node:test";
import {
  ZIMBABWE_LOCATIONS,
  findLocation,
  searchLocations,
  nearestLocation,
} from "../lib/zimbabwe-locations.ts";
import {
  parseDiscoveryPreferences,
  EMPTY_PREFERENCES,
  welcomeDestination,
  matchesInterests,
  EVENT_INTERESTS,
} from "../lib/discovery-preferences.ts";
test("all 45 app cities are unique, searchable by province, and have usable area coordinates", () => {
  assert.equal(ZIMBABWE_LOCATIONS.length, 45);
  assert.equal(
    new Set(ZIMBABWE_LOCATIONS.map((city) => city.normalizedName)).size,
    45,
  );
  assert.equal(ZIMBABWE_LOCATIONS.filter((city) => city.major).length, 10);
  for (const name of [
    "Bindura",
    "Shamva",
    "Ruwa",
    "Norton",
    "Beitbridge",
    "Gokwe",
    "Epworth",
    "Binga",
    "Centenary",
    "Banket",
    "Mhangura",
    "Filabusi",
  ])
    assert.equal(findLocation(name)?.name, name);
  assert.ok(
    searchLocations("Manicaland").some((city) => city.name === "Chipinge"),
  );
  assert.ok(searchLocations("  hwa ").some((city) => city.name === "Hwange"));
  assert.equal(searchLocations("unknownplace").length, 0);
  for (const city of ZIMBABWE_LOCATIONS) {
    assert.ok(Number.isFinite(city.lat) && Number.isFinite(city.lng));
    assert.ok(city.lat < 0 && city.lng > 0);
  }
});
test("nearest city resolves real nearby positions and rejects invalid or far-away locations", () => {
  assert.equal(nearestLocation(-17.8286, 31.0534)?.name, "Harare");
  assert.equal(nearestLocation(-20.15, 28.5833)?.name, "Bulawayo");
  assert.equal(nearestLocation(51.5, -0.1), null);
  assert.equal(nearestLocation(NaN, 31), null);
});
test("saved discovery preferences recover safely, validate choices and never persist precise coordinates", () => {
  for (const raw of [null, "broken", "null", "[]", '{"version":2}'])
    assert.deepEqual(parseDiscoveryPreferences(raw), EMPTY_PREFERENCES);
  const parsed = parseDiscoveryPreferences(
    JSON.stringify({
      version: 1,
      completed: true,
      city: "  bindura ",
      interests: ["Music", "Sports", "Music", "made up", 5],
      lat: -17,
      lng: 31,
    }),
  );
  assert.deepEqual(parsed, {
    version: 1,
    completed: true,
    city: "Bindura",
    interests: ["Music", "Sports"],
  });
  assert.equal(
    parseDiscoveryPreferences('{"version":1,"city":"<bad>","interests":{}}')
      .city,
    "",
  );
  assert.equal(EVENT_INTERESTS.length, 10);
});
test("welcome keeps intended internal destinations without external redirects or onboarding loops", () => {
  for (const value of [
    null,
    "https://example.com",
    "//example.com",
    "/\\evil",
    "/welcome?next=/welcome",
    "/auth/callback",
    "/login",
    "/reset-password",
  ])
    assert.equal(welcomeDestination(value), "/");
  assert.equal(
    welcomeDestination("/events/a-show?ticket=general"),
    "/events/a-show?ticket=general",
  );
  assert.equal(welcomeDestination("/tickets"), "/tickets");
});
test("interest discovery matches supported categories and tags without restricting the regular feed", () => {
  assert.equal(
    matchesInterests({ category: "sports", tags: [] }, ["Sports"]),
    true,
  );
  assert.equal(
    matchesInterests({ category: "arts", tags: [] }, ["Culture"]),
    true,
  );
  assert.equal(
    matchesInterests({ category: "music", tags: ["Family"] }, ["Family"]),
    true,
  );
  assert.equal(
    matchesInterests({ category: "business", tags: [] }, ["Music"]),
    false,
  );
  assert.equal(matchesInterests({ category: "music", tags: [] }, []), false);
});
