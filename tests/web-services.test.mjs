import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import {
  WEB_SERVICES,
  findWebService,
  webServiceForPackage,
  serviceEnquiryHref,
} from "../lib/web-services.ts";
test("editorial service pages retain the six existing brand assets", () => {
  assert.deepEqual(
    WEB_SERVICES.map((service) => service.slug),
    [
      "mascots",
      "cabanas",
      "stage",
      "photography-videography",
      "target-shooting",
      "premium-sound",
    ],
  );
  assert.equal(new Set(WEB_SERVICES.map((service) => service.image)).size, 6);
  for (const service of WEB_SERVICES)
    assert.equal(
      existsSync(new URL("../public" + service.image, import.meta.url)),
      true,
      service.image,
    );
  assert.equal(findWebService("cabanas").image, "/assets/cabbana.png");
});
test("editorial artwork matching is limited to supported local assets", () => {
  for (const [name, category] of [
    ["LED screen", "screens"],
    ["Decor", "decor"],
    ["Catering", "catering"],
    ["Marquee 20m", "tents"],
    ["Round table", "furniture"],
    ["Generator", "power"],
    ["Wireless Mics (pair)", "audio"],
    ["Club PA System", "audio"],
    ["Stage Roof & Truss", "stages"],
  ])
    assert.equal(webServiceForPackage({ name, category }), undefined, name);
  assert.equal(
    webServiceForPackage({ name: "Cabana Tent (3m x 3m)", category: "tents" })
      .slug,
    "cabanas",
  );
  assert.equal(
    webServiceForPackage({
      name: "Full Day Photography",
      category: "photography",
    }).slug,
    "photography-videography",
  );
  assert.equal(
    webServiceForPackage({ name: "Event Videography", category: "videography" })
      .slug,
    "photography-videography",
  );
  assert.equal(
    webServiceForPackage({ name: "Premium Line Array", category: "audio" })
      .slug,
    "premium-sound",
  );
});
test("target shooting has its own service and an explicit enquiry without fabricated stock", () => {
  const service = findWebService("target-shooting");
  assert.match(service.description, /paintball/);
  assert.match(
    serviceEnquiryHref(service),
    /^mailto:support@futuretimesevents\.com\?/,
  );
  assert.equal("base_price" in service, false);
  assert.equal("total_quantity" in service, false);
});
