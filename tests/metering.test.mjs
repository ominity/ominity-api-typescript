import assert from "node:assert/strict";
import test from "node:test";
import { AdminClient } from "../dist/esm/admin/index.js";
import { IngestClient, OminityApiError, OminityConfigurationError } from "../dist/esm/ingest/index.js";

const BASE = "https://shop.example.test";

function json(body, status = 200, contentType = "application/json") {
  return new Response(body === null ? null : JSON.stringify(body), { status, headers: { "content-type": contentType } });
}

function recordingAdmin(...responses) {
  const seen = [];
  const admin = new AdminClient({
    baseUrl: BASE,
    key: "admin-key",
    retries: false,
    fetcher: async (request) => {
      seen.push({ method: request.method, url: new URL(request.url), headers: request.headers, body: await request.clone().text() });
      return responses.shift() ?? json({ _embedded: {}, count: 0, _links: {} }, 200, "application/hal+json");
    },
  });
  return { admin, seen };
}

function recordingIngest(...responses) {
  const seen = [];
  const ingest = new IngestClient({
    baseUrl: BASE,
    key: "omi_ing_test",
    retries: false,
    fetcher: async (request) => {
      seen.push({ method: request.method, url: new URL(request.url), headers: request.headers, body: await request.clone().text() });
      return responses.shift() ?? json({});
    },
  });
  return { ingest, seen };
}

const M = "extensions/metering";

/** Every wrapped Admin API route: [call, method, path below /api/admin/v1, query?], from the platform's route files. */
const adminRoutes = [
  [(a) => a.customers.list(), "GET", "commerce/customers"],
  [(a) => a.customers.get(7), "GET", "commerce/customers/7"],
  [(a) => a.customers.credit(7), "GET", "commerce/customers/7/credit"],
  [(a) => a.customers.creditEntries(7, { currency: "EUR", limit: 50 }), "GET", "commerce/customers/7/credit/entries", "limit=50&currency=EUR"],

  [(a) => a.metering.customerUsage(7), "GET", `${M}/customers/7/usage`],
  [(a) => a.metering.subscriptionUsage(9), "GET", `${M}/subscriptions/9/usage`],
  [(a) => a.metering.subscriptionEntitlements(9), "GET", `${M}/subscriptions/9/entitlements`],

  [(a) => a.metering.meters.list(), "GET", `${M}/meters`],
  [(a) => a.metering.meters.get(2), "GET", `${M}/meters/2`],
  [(a) => a.metering.meters.create({ code: "api_requests", name: "API requests", version: { eventTypes: ["api.request"], aggregation: "count", unit: "request" } }), "POST", `${M}/meters`],
  [(a) => a.metering.meters.update(2, { status: "archived" }), "PATCH", `${M}/meters/2`],
  [(a) => a.metering.meters.addVersion(2, { eventTypes: ["api.request"], aggregation: "count", unit: "request" }), "POST", `${M}/meters/2/versions`],
  [(a) => a.metering.meters.usage(2, { from: "2026-12-01T00:00:00Z", to: "2026-12-02T00:00:00Z" }), "GET", `${M}/meters/2/usage`, "from=2026-12-01T00%3A00%3A00Z&to=2026-12-02T00%3A00%3A00Z"],

  [(a) => a.metering.sources.list(), "GET", `${M}/sources`],
  [(a) => a.metering.sources.get(4), "GET", `${M}/sources/4`],
  [(a) => a.metering.sources.create({ code: "gateway", name: "Gateway" }), "POST", `${M}/sources`],
  [(a) => a.metering.sources.update(4, { status: "paused" }), "PATCH", `${M}/sources/4`],
  [(a) => a.metering.sources.issueKey(4, { name: "Production" }), "POST", `${M}/sources/4/keys`],
  [(a) => a.metering.sources.revokeKey(4, 6), "POST", `${M}/sources/4/keys/6/revoke`],
  [(a) => a.metering.sources.sendEvents(4, [{ id: "e1", source: "//gw", type: "api.request", subject: "ws_1" }]), "POST", `${M}/sources/4/events`],

  [(a) => a.metering.subjects.list(), "GET", `${M}/subjects`],
  [(a) => a.metering.subjects.get(5), "GET", `${M}/subjects/5`],
  [(a) => a.metering.subjects.create({ key: "ws_1" }), "POST", `${M}/subjects`],
  [(a) => a.metering.subjects.assign(5, { customerId: 7, subscriptionId: 9 }), "POST", `${M}/subjects/5/assignments`],
  [(a) => a.metering.subjects.endAssignment(5, 8), "POST", `${M}/subjects/5/assignments/8/end`],

  [(a) => a.metering.events.list({ filter: { status: "rejected" } }), "GET", `${M}/events`, "filter%5Bstatus%5D=rejected"],
  [(a) => a.metering.events.get(11), "GET", `${M}/events/11`],
  [(a) => a.metering.events.replay([11, 12]), "POST", `${M}/events/replay`],

  [(a) => a.metering.billingPeriods.list(), "GET", `${M}/billing-periods`],
  [(a) => a.metering.billingPeriods.get(3), "GET", `${M}/billing-periods/3`],
  [(a) => a.metering.billingPeriods.retry(3), "POST", `${M}/billing-periods/3/retry`],

  [(a) => a.metering.topUps.list(), "GET", `${M}/top-ups`],
  [(a) => a.metering.topUps.get(12), "GET", `${M}/top-ups/12`],
  [(a) => a.metering.topUps.buy({ customerId: 7, amount: "50.00", currency: "EUR" }), "POST", `${M}/top-ups`],

  [(a) => a.metering.autoTopUps.list(), "GET", `${M}/auto-top-ups`],
  [(a) => a.metering.autoTopUps.get(4), "GET", `${M}/auto-top-ups/4`],
  [(a) => a.metering.autoTopUps.save({ customerId: 7, currency: "EUR", enabled: false }), "POST", `${M}/auto-top-ups`],

  [(a) => a.metering.features.list(), "GET", `${M}/features`],
  [(a) => a.metering.features.get(3), "GET", `${M}/features/3`],
  [(a) => a.metering.features.create({ code: "api_requests", name: "API requests", type: "metered" }), "POST", `${M}/features`],
  [(a) => a.metering.features.update(3, { name: "Requests" }), "PATCH", `${M}/features/3`],
  [(a) => a.metering.features.setOfferValue(3, { offerId: 14, value: { limit: 100000 } }), "POST", `${M}/features/3/offers`],

  [(a) => a.metering.thresholds.list(), "GET", `${M}/thresholds`],
  [(a) => a.metering.thresholds.get(2), "GET", `${M}/thresholds/2`],
  [(a) => a.metering.thresholds.create({ name: "80%", measure: "limit_used", level: "80" }), "POST", `${M}/thresholds`],
  [(a) => a.metering.thresholds.update(2, { name: "90%", measure: "limit_used", level: "90" }), "PATCH", `${M}/thresholds/2`],

  [(a) => a.metering.grants.list({ filter: { subscriptionId: 9 } }), "GET", `${M}/grants`, "filter%5BsubscriptionId%5D=9"],
  [(a) => a.metering.grants.get(9), "GET", `${M}/grants/9`],
  [(a) => a.metering.grants.issue(3, { subscriptionId: 9, amount: "10000" }), "POST", `${M}/features/3/grants`],
  [(a) => a.metering.grants.revoke(9), "POST", `${M}/grants/9/revoke`],

  [(a) => a.metering.spendingLimits.list(), "GET", `${M}/spending-limits`],
  [(a) => a.metering.spendingLimits.get(5), "GET", `${M}/spending-limits/5`],
  [(a) => a.metering.spendingLimits.create({ customerId: 7, currency: "EUR", amount: "200.00" }), "POST", `${M}/spending-limits`],
  [(a) => a.metering.spendingLimits.update(5, { amount: "300.00" }), "PATCH", `${M}/spending-limits/5`],
  [(a) => a.metering.spendingLimits.delete(5), "DELETE", `${M}/spending-limits/5`],
];

test("admin metering and customer credit routes", async () => {
  for (const [call, method, expectedPath, expectedQuery] of adminRoutes) {
    const { admin, seen } = recordingAdmin();
    await call(admin);
    assert.equal(seen.length, 1, expectedPath);
    assert.equal(seen[0].method, method, expectedPath);
    assert.equal(seen[0].url.pathname, `/api/admin/v1/${expectedPath}`);
    assert.equal(seen[0].headers.get("idempotency-key") === null, method === "GET", expectedPath);
    if (expectedQuery !== undefined) {
      assert.equal(seen[0].url.search.slice(1), expectedQuery, expectedPath);
    }
  }
});

test("admin metering bodies are camelCase, as the Admin API takes them", async () => {
  const bodies = [
    [(a) => a.metering.spendingLimits.create({ customerId: 7, subscriptionId: 9, currency: "EUR", amount: "200.00", warnAt: 80, onReach: "stop" }), { customerId: 7, subscriptionId: 9, currency: "EUR", amount: "200.00", warnAt: 80, onReach: "stop" }],
    [(a) => a.metering.autoTopUps.save({ customerId: 7, currency: "EUR", enabled: true, below: "10", amount: "50", monthlyLimit: "200" }), { customerId: 7, currency: "EUR", enabled: true, below: "10", amount: "50", monthlyLimit: "200" }],
    [(a) => a.metering.grants.issue(3, { subscriptionId: 9, amount: "10000", reason: "Launch week", expiresAt: "2027-01-01T00:00:00Z" }), { subscriptionId: 9, amount: "10000", reason: "Launch week", expiresAt: "2027-01-01T00:00:00Z" }],
    [(a) => a.metering.events.replay([11, 12]), { ids: [11, 12] }],
    [(a) => a.metering.subjects.endAssignment(5, 8), {}],
    [(a) => a.metering.sources.sendEvents(4, [{ id: "e1", source: "//gw", type: "api.request", subject: "ws_1", data: { tokens: 12 } }]), { events: [{ id: "e1", source: "//gw", type: "api.request", subject: "ws_1", data: { tokens: 12 }, specversion: "1.0" }] }],
  ];
  for (const [call, expected] of bodies) {
    const { admin, seen } = recordingAdmin();
    await call(admin);
    assert.deepEqual(JSON.parse(seen[0].body), expected);
  }
});

test("admin meter usage sends arrays as indexed parameters, which the usage query validates as arrays", async () => {
  const { admin, seen } = recordingAdmin(json({ resource: "usage", meter: "api_requests", rows: [{ windowStart: "2026-12-01T00:00:00Z", windowEnd: "2026-12-02T00:00:00Z", subject: "ws_1", value: "1250" }] }, 200, "application/hal+json"));
  const usage = await admin.metering.meters.usage(2, {
    from: "2026-12-01T00:00:00Z",
    to: "2026-12-08T00:00:00Z",
    window: "day",
    timezone: "Europe/Brussels",
    groupBy: ["subject", "model"],
    customerId: 7,
    subjects: ["ws_1"],
    filter: { model: ["large", "small"] },
  });
  const query = seen[0].url.searchParams;
  assert.equal(query.get("window"), "day");
  assert.equal(query.get("groupBy[0]"), "subject");
  assert.equal(query.get("groupBy[1]"), "model");
  assert.equal(query.get("customerId"), "7");
  assert.equal(query.get("subjects[0]"), "ws_1");
  assert.equal(query.get("filter[model][1]"), "small");
  assert.equal(usage.rows[0].value, "1250");
});

test("admin metering: issuing a grant answers with the grant (201)", async () => {
  const { admin, seen } = recordingAdmin(json({ resource: "meteringGrant", id: 21, subscriptionId: 9, featureId: 3, feature: "api_requests", amount: "10000", source: "manual", reason: "Launch week", effectiveFrom: "2026-12-20T00:00:00Z", expiresAt: null, revokedAt: null, createdAt: "2026-12-20T10:00:00Z" }, 201, "application/hal+json"));
  const grant = await admin.metering.grants.issue(3, { subscriptionId: 9, amount: "10000", reason: "Launch week" });
  assert.equal(seen[0].url.pathname, "/api/admin/v1/extensions/metering/features/3/grants");
  assert.equal(grant.id, 21);
  assert.equal(grant.amount, "10000");
  assert.equal(grant.$meta.status, 201);
});

test("admin metering lists read the query definitions' _embedded key", async () => {
  const { admin } = recordingAdmin(json({ _embedded: { meteringSpendingLimits: [{ id: 5, amount: "200", reached: false }] }, count: 1, _links: {} }, 200, "application/hal+json"));
  const page = await admin.metering.spendingLimits.list({ filter: { customerId: 7 } });
  assert.equal(page.items[0].amount, "200");
});

// ---- Ingestion API ---------------------------------------------------------------------------------------------

test("ingest: the source key is the bearer, events go in a batch with specversion 1.0", async () => {
  const { ingest, seen } = recordingIngest(
    json({ accepted: 1, duplicates: 0, conflicts: 0, rejected: 1, results: [{ index: 0, id: "e1", status: "accepted" }, { index: 1, id: "e2", status: "rejected", code: "invalid_subject", detail: "subject is required." }] }, 202),
    json({ id: "gw/e 1", type: "api.request", subject: "ws_1", time: "2026-12-20T10:00:00.000000Z", receivedAt: "2026-12-20T10:00:01.000000Z", status: "processed", metersMatched: 1, processedAt: "2026-12-20T10:00:05.000000Z", errorCode: null, errorDetail: null }),
  );
  const result = await ingest.events.send([
    { id: "e1", source: "//gw", type: "api.request", subject: "ws_1", time: "2026-12-20T10:00:00Z", data: { tokens: 12 } },
    { id: "e2", source: "//gw", type: "api.request", subject: "" },
  ], { idempotencyKey: "batch-1" });
  assert.equal(seen[0].method, "POST");
  assert.equal(seen[0].url.pathname, "/api/ingest/v1/events");
  assert.equal(seen[0].headers.get("authorization"), "Bearer omi_ing_test");
  assert.equal(seen[0].headers.get("idempotency-key"), "batch-1");
  const body = JSON.parse(seen[0].body);
  assert.equal(body.events.length, 2);
  assert.ok(body.events.every((event) => event.specversion === "1.0"));
  assert.equal(result.rejected, 1);
  assert.equal(result.results[1].code, "invalid_subject");

  const event = await ingest.events.get("gw/e 1");
  assert.equal(seen[1].method, "GET");
  assert.equal(seen[1].url.pathname, "/api/ingest/v1/events/gw%2Fe%201");
  assert.equal(event.status, "processed");
});

test("ingest: check, reserve, commit and release", async () => {
  const reservation = { resource: "reservation", id: "0193d1c2-0000-7000-8000-00000000000a", status: "held", subject: "ws_1", quantity: "500", actual: null, expiresAt: "2026-12-20T10:05:00Z", eventId: null };
  const { ingest, seen } = recordingIngest(
    json({ allowed: true, reason: "soft_limit_overage", feature: "api_requests", type: "metered", subscriptionId: 9, value: null, limit: "100000", used: "100200", reserved: "0", remaining: "-200", resetsAt: "2027-01-01T00:00:00Z", subject: "ws_1", advisory: true }),
    json({ allowed: true, reason: null, feature: "api_requests", type: "metered", subscriptionId: 9, value: null, limit: "100000", used: "25000", reserved: "500", remaining: "74500", resetsAt: "2027-01-01T00:00:00Z", ...reservation }, 201),
    json({ ...reservation, status: "committed", actual: "420", eventId: "reservation:0193d1c2" }),
    json({ ...reservation, status: "released" }),
  );

  const decision = await ingest.entitlements.check({ subject: "ws_1", feature: "api_requests", quantity: "200" });
  assert.equal(seen[0].url.pathname, "/api/ingest/v1/entitlements/check");
  assert.deepEqual(JSON.parse(seen[0].body), { subject: "ws_1", feature: "api_requests", quantity: "200" });
  assert.equal(decision.allowed, true);
  assert.equal(decision.reason, "soft_limit_overage");

  const held = await ingest.entitlements.reserve({ subject: "ws_1", feature: "api_requests", quantity: "500", ttlSeconds: 120 }, { idempotencyKey: "job-77" });
  assert.equal(seen[1].url.pathname, "/api/ingest/v1/entitlements/reservations");
  assert.equal(seen[1].headers.get("idempotency-key"), "job-77");
  assert.deepEqual(JSON.parse(seen[1].body), { subject: "ws_1", feature: "api_requests", quantity: "500", ttlSeconds: 120 });
  assert.equal(held.allowed, true);
  assert.equal(held.$meta.status, 201);
  if (held.allowed) {
    assert.equal(held.status, "held");
  }

  const committed = await ingest.entitlements.commit(reservation.id, { quantity: "420" });
  assert.equal(seen[2].url.pathname, `/api/ingest/v1/entitlements/reservations/${reservation.id}/commit`);
  assert.deepEqual(JSON.parse(seen[2].body), { quantity: "420" });
  assert.equal(committed.actual, "420");

  const released = await ingest.entitlements.release(reservation.id);
  assert.equal(seen[3].url.pathname, `/api/ingest/v1/entitlements/reservations/${reservation.id}/release`);
  assert.equal(released.status, "released");
});

test("ingest: a refused reservation (409) is answered as the decision, other errors are thrown", async () => {
  const { ingest } = recordingIngest(
    json({ allowed: false, reason: "spending_limit_reached", feature: "api_requests", type: "metered", subscriptionId: 9, value: null, limit: "100000", used: "25000", reserved: "0", remaining: "75000", resetsAt: "2027-01-01T00:00:00Z", subject: "ws_1" }, 409),
    json({ allowed: false, reason: "unknown_subject", feature: "api_requests", subject: "nobody" }, 409),
    json({ status: 409, title: "Conflict", detail: "Another request with this key is running." }, 409),
    json({ status: 404, title: "Not Found", detail: "Not found." }, 404),
  );

  const refused = await ingest.entitlements.reserve({ subject: "ws_1", feature: "api_requests", quantity: "500" }, { idempotencyKey: "job-78" });
  assert.equal(refused.allowed, false);
  assert.equal(refused.reason, "spending_limit_reached");
  assert.equal(refused.$meta.status, 409);
  assert.equal(refused.$meta.idempotencyKey, "job-78");

  const unknown = await ingest.entitlements.reserve({ subject: "nobody", feature: "api_requests", quantity: "1" });
  assert.equal(unknown.reason, "unknown_subject");

  await assert.rejects(ingest.entitlements.reserve({ subject: "ws_1", feature: "api_requests", quantity: "1" }), (error) => error instanceof OminityApiError && error.status === 409);
  await assert.rejects(ingest.entitlements.commit("0193d1c2-0000-7000-8000-00000000000b", { quantity: "1" }), (error) => error instanceof OminityApiError && error.status === 404);
});

test("ingest: refuses to run in a browser and needs a key", () => {
  assert.throws(() => new IngestClient({ baseUrl: BASE, key: "" }), OminityConfigurationError);
  globalThis.window = {};
  globalThis.document = {};
  try {
    assert.throws(() => new IngestClient({ baseUrl: BASE, key: "omi_ing_test" }), OminityConfigurationError);
    assert.ok(new IngestClient({ baseUrl: BASE, key: "omi_ing_test", dangerouslyAllowInBrowser: true }));
  } finally {
    delete globalThis.window;
    delete globalThis.document;
  }
});
