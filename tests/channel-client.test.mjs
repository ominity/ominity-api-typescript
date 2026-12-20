import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import {
  ChannelClient,
  OminityApiError,
  OminityConfigurationError,
  buildAuthorizeUrl,
  createCodeChallenge,
  createCodeVerifier,
  createPkcePair,
  createState,
  parseAuthorizeRedirect,
} from "../dist/esm/channel/index.js";

const BASE = "https://shop.example.test";
const HAL = { "content-type": "application/hal+json" };
const docs = { documentation: { href: "https://docs.ominity.com/overview/handling-errors", type: "text/html" } };

function hal(body, status = 200, headers = {}) {
  return new Response(body === null ? null : JSON.stringify(body), { status, headers: { ...HAL, ...headers } });
}

function collection(key, items, links = {}, count = items.length) {
  return { _embedded: { [key]: items }, count, _links: { self: { href: `${BASE}/api/channel/v1/x` }, ...links } };
}

/** A ChannelClient whose fetcher records each request and answers the next queued response (or `{}`). */
function recording(options = {}, ...responses) {
  const seen = [];
  const client = new ChannelClient({
    baseUrl: BASE,
    key: "pk_test_publishable",
    retries: { initialDelayMs: 0 },
    fetcher: async (request) => {
      seen.push({
        method: request.method,
        url: new URL(request.url),
        headers: request.headers,
        body: await request.clone().text(),
      });
      return responses.shift() ?? hal({ resource: "x" });
    },
    ...options,
  });
  return { client, seen };
}

function withBrowserGlobals(fn) {
  globalThis.window = {};
  globalThis.document = {};
  try {
    return fn();
  } finally {
    delete globalThis.window;
    delete globalThis.document;
  }
}

// ---- Headers -------------------------------------------------------------------------------------------------

test("sends the key in Ominity-Key and the user's token as bearer, both at once, under /api/channel/v1", async () => {
  const { client, seen } = recording({ accessToken: "user-token" });
  await client.account.get();

  assert.equal(seen[0].url.toString(), `${BASE}/api/channel/v1/account`);
  assert.equal(seen[0].headers.get("ominity-key"), "pk_test_publishable");
  assert.equal(seen[0].headers.get("authorization"), "Bearer user-token");
  assert.match(seen[0].headers.get("accept"), /application\/hal\+json/);
  assert.equal(seen[0].headers.get("x-channel-id"), null);
});

test("a base URL with a path keeps it; nothing is stripped", async () => {
  const { client, seen } = recording({ baseUrl: "https://example.test/shop/" });
  await client.channel.get();
  assert.equal(seen[0].url.toString(), "https://example.test/shop/api/channel/v1/channel");
});

test("the access token can come from an async provider, called per request", async () => {
  let calls = 0;
  const { client, seen } = recording({ accessToken: async () => `token-${++calls}` });
  await client.account.get();
  await client.account.get();
  assert.equal(seen[0].headers.get("authorization"), "Bearer token-1");
  assert.equal(seen[1].headers.get("authorization"), "Bearer token-2");
});

test("without a token there is no Authorization header", async () => {
  const { client, seen } = recording();
  await client.commerce.products.list();
  assert.equal(seen[0].headers.get("authorization"), null);
});

test("context headers: language, currency, customer, preview", async () => {
  const { client, seen } = recording({ language: "nl-BE", currency: "EUR", customer: 7, preview: "pv_1" });
  await client.commerce.products.get(12);
  const h = seen[0].headers;
  assert.equal(h.get("accept-language"), "nl-BE");
  assert.equal(h.get("ominity-currency"), "EUR");
  assert.equal(h.get("ominity-customer"), "7");
  assert.equal(h.get("ominity-preview"), "pv_1");
});

test("visitor IP and agent are sent with a secret key only", async () => {
  const secret = recording({ key: "sk_secret", visitorIp: "198.51.100.7", visitorAgent: "Mozilla/5.0" });
  await secret.client.channel.get();
  assert.equal(secret.seen[0].headers.get("ominity-visitor-ip"), "198.51.100.7");
  assert.equal(secret.seen[0].headers.get("ominity-visitor-agent"), "Mozilla/5.0");

  const publishable = recording({ visitorIp: "198.51.100.7", visitorAgent: "Mozilla/5.0" });
  await publishable.client.channel.get();
  assert.equal(publishable.seen[0].headers.get("ominity-visitor-ip"), null);
  assert.equal(publishable.seen[0].headers.get("ominity-visitor-agent"), null);
});

test("withContext derives a client with another token and customer, leaving the original alone", async () => {
  const { client, seen } = recording({ accessToken: "a", customer: 1 });
  const other = client.withContext({ accessToken: "b", customer: 2 });
  await other.account.get();
  await client.account.get();
  assert.equal(seen[0].headers.get("authorization"), "Bearer b");
  assert.equal(seen[0].headers.get("ominity-customer"), "2");
  assert.equal(seen[1].headers.get("authorization"), "Bearer a");
  assert.equal(seen[1].headers.get("ominity-customer"), "1");
});

// ---- Browser refusal -----------------------------------------------------------------------------------------

test("a secret key is refused in a browser runtime; a publishable key is fine", () => {
  withBrowserGlobals(() => {
    assert.throws(() => new ChannelClient({ baseUrl: BASE, key: "sk_secret" }), OminityConfigurationError);
    assert.ok(new ChannelClient({ baseUrl: BASE, key: "pk_test" }));
  });
});

test("the escape hatch allows a secret key in a browser-like test runtime", () => {
  withBrowserGlobals(() => {
    assert.ok(new ChannelClient({ baseUrl: BASE, key: "sk_secret", dangerouslyAllowSecretKeyInBrowser: true }));
  });
});

test("a secret key is fine outside a browser; a missing key or base URL is refused", () => {
  assert.ok(new ChannelClient({ baseUrl: BASE, key: "sk_secret" }));
  assert.throws(() => new ChannelClient({ baseUrl: BASE, key: "" }), OminityConfigurationError);
  assert.throws(() => new ChannelClient({ baseUrl: "", key: "pk_x" }), OminityConfigurationError);
});

// ---- Idempotency ---------------------------------------------------------------------------------------------

test("Idempotency-Key is sent on writes only", async () => {
  const { client, seen } = recording();
  await client.commerce.products.list();
  await client.commerce.carts.update("0193d1c2-0000-7000-8000-000000000001", { email: "ann@example.test" });
  await client.commerce.carts.items.delete("0193d1c2-0000-7000-8000-000000000001", 4);
  assert.equal(seen[0].headers.get("idempotency-key"), null);
  assert.match(seen[1].headers.get("idempotency-key"), /^[0-9a-f-]{36}$/);
  assert.match(seen[2].headers.get("idempotency-key"), /^[0-9a-f-]{36}$/);
  assert.notEqual(seen[1].headers.get("idempotency-key"), seen[2].headers.get("idempotency-key"));
});

test("a retried checkout reuses its Idempotency-Key; the answer exposes the execution id", async () => {
  const { client, seen } = recording({},
    hal({ status: 503, title: "Service Unavailable", detail: "Try again.", _links: docs }, 503),
    hal({ resource: "order", id: 12, number: "ORD-00012" }, 201, { "x-execution-id": "exec-1", "idempotency-key": "echo" }),
  );
  const order = await client.commerce.carts.checkout("0193d1c2-0000-7000-8000-000000000001", { notes: "Leave at the door" });
  assert.equal(seen.length, 2);
  assert.equal(seen[0].headers.get("idempotency-key"), seen[1].headers.get("idempotency-key"));
  assert.equal(order.id, 12);
  assert.equal(order.$meta.executionId, "exec-1");
  assert.equal(order.$meta.status, 201);
  assert.equal(JSON.parse(JSON.stringify(order)).$meta, undefined);
});

test("a caller's own Idempotency-Key is used as is", async () => {
  const { client, seen } = recording();
  await client.commerce.orders.payments.create(12, { paymentMethodId: "ideal", redirectUrl: "https://shop.example.test/thanks" }, { idempotencyKey: "my-key" });
  assert.equal(seen[0].headers.get("idempotency-key"), "my-key");
  assert.deepEqual(JSON.parse(seen[0].body), { paymentMethodId: "ideal", redirectUrl: "https://shop.example.test/thanks" });
});

// ---- Cart token ----------------------------------------------------------------------------------------------

test("the cart token of POST commerce/carts is kept and sent on cart and order calls only", async () => {
  const tokens = [];
  const cartId = "0193d1c2-0000-7000-8000-000000000001";
  const { client, seen } = recording({ onCartToken: (token, id) => tokens.push([token, id]) },
    hal({ resource: "cart", id: cartId, token: "ct_secret", items: [] }, 201),
  );

  const cart = await client.commerce.carts.create({ country: "BE", items: [{ productId: 3, quantity: 2 }] });
  assert.equal(cart.token, "ct_secret");
  assert.equal(seen[0].headers.get("ominity-cart-token"), null);
  assert.deepEqual(tokens, [["ct_secret", cartId]]);
  assert.equal(client.cartToken, "ct_secret");

  await client.commerce.carts.get(cartId);
  await client.commerce.carts.items.add(cartId, { productId: 4 });
  await client.commerce.orders.get(12);
  await client.commerce.products.list();
  assert.equal(seen[1].headers.get("ominity-cart-token"), "ct_secret");
  assert.equal(seen[2].headers.get("ominity-cart-token"), "ct_secret");
  assert.equal(seen[3].headers.get("ominity-cart-token"), "ct_secret");
  assert.equal(seen[4].headers.get("ominity-cart-token"), null);
});

test("a cart token given up front is sent; setCartToken replaces it", async () => {
  const { client, seen } = recording({ cartToken: "ct_a" });
  await client.commerce.carts.get("c1");
  client.setCartToken("ct_b");
  await client.commerce.carts.shippingMethods("c1");
  assert.equal(seen[0].headers.get("ominity-cart-token"), "ct_a");
  assert.equal(seen[1].headers.get("ominity-cart-token"), "ct_b");
});

// ---- Errors --------------------------------------------------------------------------------------------------

test("a 422 HAL problem document becomes OminityApiError with fields, code and documentation", async () => {
  const { client } = recording({}, hal({
    status: 422, code: "channel.url_not_allowed", title: "Unprocessable Entity", detail: "Validation failed for the request",
    errors: { redirectUrl: ["The redirect URL is not on one of the channel's domains."] }, _links: docs,
  }, 422, { "x-execution-id": "exec-9", "x-request-id": "req-1" }));

  await assert.rejects(
    client.commerce.orders.payments.create(12, { paymentMethodId: "ideal", redirectUrl: "https://elsewhere.test" }),
    (error) => error instanceof OminityApiError
      && error.status === 422
      && error.code === "channel.url_not_allowed"
      && error.title === "Unprocessable Entity"
      && error.fields.redirectUrl[0].includes("channel's domains")
      && error.documentationUrl === "https://docs.ominity.com/overview/handling-errors"
      && error.executionId === "exec-9"
      && error.requestId === "req-1"
      && error.isValidationError,
  );
});

test("a 400 invalid_query lists its problems per parameter", async () => {
  const { client } = recording({}, hal({
    status: 400, code: "invalid_query", title: "Bad Request", detail: "The query is not valid.",
    errors: [{ parameter: "limit", code: "limit_exceeded", message: "The maximum allowed limit is 100." }], _links: docs,
  }, 400));
  await assert.rejects(client.commerce.products.list({ limit: 500 }), (error) =>
    error.code === "invalid_query" && error.queryErrors[0].parameter === "limit" && error.fields === undefined);
});

test("a 429 that asks to wait longer than allowed is thrown with retryAfter, not retried", async () => {
  const { client, seen } = recording({}, hal({ status: 429, code: "too_many_requests", title: "Too Many Requests", detail: "Slow down.", retryAfter: 3600, _links: docs }, 429, { "retry-after": "3600" }));
  await assert.rejects(client.commerce.orders.payments.create(12, { paymentMethodId: "ideal", redirectUrl: `${BASE}/x` }), (error) =>
    error.status === 429 && error.retryAfter === 3600);
  assert.equal(seen.length, 1);
});

test("OAuth errors of auth/token (application/json) are read too", async () => {
  const { client } = recording({ clientId: "client-1" }, new Response(JSON.stringify({ error: "invalid_grant", error_description: "The code is not valid.", message: "The code is not valid." }), { status: 400, headers: { "content-type": "application/json" } }));
  await assert.rejects(client.auth.signInWithEmailCode({ email: "ann@example.test", code: "000000" }), (error) =>
    error.code === "invalid_grant" && error.status === 400 && error.detail === "The code is not valid.");
});

test("mfa_required carries the MFA token and the methods with their hints", async () => {
  const body = {
    error: "mfa_required",
    error_description: "Enter a code from one of your two-factor methods.",
    message: "Enter a code from one of your two-factor methods.",
    mfa_token: "mfa_1",
    mfa_methods: [{ method: "authenticator", hint: null }, { method: "sms", hint: "•••• 56" }, { method: "recovery_code", hint: null }],
  };
  const { client } = recording({ clientId: "client-1" }, new Response(JSON.stringify(body), { status: 401, headers: { "content-type": "application/json" } }));
  await assert.rejects(client.auth.signInWithPassword({ email: "ann@example.test", password: "secret" }), (error) =>
    error.code === "mfa_required" && error.status === 401 && error.mfa.mfaToken === "mfa_1"
    && error.mfa.methods.map((m) => m.method).join() === "authenticator,sms,recovery_code" && error.mfa.methods[1].hint === "•••• 56");
});

test("a connection failure is an OminityApiError with status 0 after its retries", async () => {
  let attempts = 0;
  const client = new ChannelClient({
    baseUrl: BASE, key: "pk_x", retries: { maxRetries: 1, initialDelayMs: 0 },
    fetcher: async () => {
      attempts++;
      throw new TypeError("fetch failed");
    },
  });
  await assert.rejects(client.channel.get(), (error) => error instanceof OminityApiError && error.status === 0 && error.code === "connection_error");
  assert.equal(attempts, 2);
});

// ---- Metadata ------------------------------------------------------------------------------------------------

test("responses expose _context, Content-Language, rate limits and the GraphQL query cost", async () => {
  const context = { channelId: 1, language: "nl", currency: "EUR", signedIn: false, customerId: null, priceDisplay: "incl" };
  const { client } = recording({},
    hal({ resource: "product", id: 3, title: "Mug", _context: context }, 200, { "content-language": "nl", "x-ratelimit-limit": "120", "x-ratelimit-remaining": "119", etag: "\"v1\"" }),
    new Response(JSON.stringify({ data: { products: [] } }), { status: 200, headers: { "content-type": "application/json", "ominity-query-cost": "26" } }),
  );
  const product = await client.commerce.products.get(3);
  assert.deepEqual(product.$meta.context, context);
  assert.equal(product.$meta.contentLanguage, "nl");
  assert.deepEqual({ limit: product.$meta.rateLimit.limit, remaining: product.$meta.rateLimit.remaining }, { limit: 120, remaining: 119 });
  assert.equal(product.$meta.etag, "\"v1\"");

  const result = await client.graphql.query({ query: "{ products { id } }" });
  assert.equal(result.$meta.queryCost, 26);
  assert.deepEqual(result.data, { products: [] });
});

// ---- Pagination ----------------------------------------------------------------------------------------------

test("a list is a page whose async iterator follows the next links", async () => {
  const page2 = `${BASE}/api/channel/v1/commerce/products?page=2&limit=2&filter%5Bstatus%5D=active`;
  const { client, seen } = recording({},
    hal(collection("products", [{ id: 1 }, { id: 2 }], { next: { href: page2 }, previous: null }, 3)),
    hal(collection("products", [{ id: 3 }], { next: null, previous: { href: `${BASE}/api/channel/v1/commerce/products?page=1` } }, 3)),
  );

  const page = await client.commerce.products.list({ limit: 2, filter: { status: "active", id: [1, 2, 3] }, sort: "-createdAt", include: ["offers", "category"] });
  assert.equal(page.count, 3);
  assert.equal(page.items.length, 2);
  assert.ok(page.hasNextPage());

  const query = seen[0].url.searchParams;
  assert.equal(query.get("limit"), "2");
  assert.equal(query.get("filter[status]"), "active");
  assert.equal(query.get("filter[id]"), "1,2,3");
  assert.equal(query.get("sort"), "-createdAt");
  assert.equal(query.get("include"), "offers,category");

  const ids = [];
  for await (const product of page) {
    ids.push(product.id);
  }
  assert.deepEqual(ids, [1, 2, 3]);
  assert.equal(seen[1].url.toString(), page2);
  assert.equal(seen[1].headers.get("ominity-key"), "pk_test_publishable");
});

test("search is sent as filter[search]; an unpaginated list ends after one page", async () => {
  const { client, seen } = recording({}, hal(collection("paymentMethods", [{ id: "ideal" }])));
  const methods = await client.commerce.paymentMethods.list();
  assert.equal(methods.hasNextPage(), false);
  assert.deepEqual((await methods.all()).map((m) => m.id), ["ideal"]);

  const second = recording({}, hal(collection("pages", [])));
  await second.client.cms.pages.list({ search: "about" });
  assert.equal(second.seen[0].url.searchParams.get("filter[search]"), "about");
  assert.equal(seen.length, 1);
});

test("a next link outside the API is not followed", async () => {
  const { client } = recording({}, hal(collection("products", [{ id: 1 }], { next: { href: "https://evil.test/api/channel/v1/commerce/products?page=2" } })));
  const page = await client.commerce.products.list();
  await assert.rejects(page.nextPage(), OminityConfigurationError);
});

// ---- Sign-in and PKCE ----------------------------------------------------------------------------------------

test("token grants send the OAuth fields with the storefront client", async () => {
  const token = { token_type: "Bearer", expires_in: 3600, access_token: "at", refresh_token: "rt" };
  const { client, seen } = recording({ clientId: "client-1" },
    new Response(JSON.stringify(token), { status: 200, headers: { "content-type": "application/json" } }),
    new Response(JSON.stringify(token), { status: 200, headers: { "content-type": "application/json" } }),
    new Response(JSON.stringify(token), { status: 200, headers: { "content-type": "application/json" } }),
    new Response(JSON.stringify(token), { status: 200, headers: { "content-type": "application/json" } }),
  );
  const result = await client.auth.signInWithEmailCode({ email: "ann@example.test", code: "123456" });
  assert.equal(result.access_token, "at");
  await client.auth.signInWithPasskey({ challengeId: "ch_1", credential: { id: "cred" } });
  await client.auth.refreshToken({ refreshToken: "rt", clientId: "client-2" });
  await client.auth.exchangeAuthorizationCode({ code: "code-1", redirectUri: `${BASE}/callback`, codeVerifier: "v".repeat(43) });

  assert.deepEqual(JSON.parse(seen[0].body), { grant_type: "email_code", client_id: "client-1", email: "ann@example.test", code: "123456" });
  assert.deepEqual(JSON.parse(seen[1].body), { grant_type: "passkey", client_id: "client-1", challenge_id: "ch_1", credential: "{\"id\":\"cred\"}" });
  assert.deepEqual(JSON.parse(seen[2].body), { grant_type: "refresh_token", client_id: "client-2", refresh_token: "rt" });
  assert.deepEqual(JSON.parse(seen[3].body), { grant_type: "authorization_code", client_id: "client-1", code: "code-1", redirect_uri: `${BASE}/callback`, code_verifier: "v".repeat(43) });
  assert.ok(seen.every((s) => s.url.pathname === "/api/channel/v1/auth/token" && s.method === "POST"));
});

test("a token grant without a client id is refused before any request", async () => {
  const { client, seen } = recording();
  await assert.rejects(client.auth.signInWithEmailCode({ email: "ann@example.test", code: "1" }), TypeError);
  assert.equal(seen.length, 0);
});

test("PKCE: a verifier of unreserved characters and its S256 challenge", async () => {
  const verifier = createCodeVerifier();
  assert.equal(verifier.length, 64);
  assert.match(verifier, /^[A-Za-z0-9\-._~]+$/);
  assert.equal(createCodeVerifier(128).length, 128);
  assert.throws(() => createCodeVerifier(42), RangeError);
  assert.notEqual(createCodeVerifier(), createCodeVerifier());

  const challenge = await createCodeChallenge(verifier);
  assert.equal(challenge, createHash("sha256").update(verifier).digest("base64url"));
  assert.doesNotMatch(challenge, /[=+/]/);

  const pair = await createPkcePair();
  assert.equal(pair.codeChallengeMethod, "S256");
  assert.equal(pair.codeChallenge, await createCodeChallenge(pair.codeVerifier));
  assert.match(createState(), /^[A-Za-z0-9_-]{43}$/);
});

test("the hosted sign-in URL and reading the redirect back", () => {
  const url = new URL(buildAuthorizeUrl({
    baseUrl: `${BASE}/`, channel: "web", clientId: "client-1", redirectUri: `${BASE}/callback`,
    codeChallenge: "abc", state: "st", scope: "openid",
  }));
  assert.equal(url.origin + url.pathname, `${BASE}/sign-in/web/authorize`);
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    response_type: "code", client_id: "client-1", redirect_uri: `${BASE}/callback`, code_challenge: "abc",
    code_challenge_method: "S256", state: "st", scope: "openid",
  });

  const { client } = recording({ clientId: "client-1" });
  assert.equal(new URL(client.auth.authorizeUrl({ channel: 3, redirectUri: `${BASE}/cb`, codeChallenge: "c", state: "s" })).pathname, "/sign-in/3/authorize");
  assert.deepEqual(parseAuthorizeRedirect(`${BASE}/callback?code=xyz&state=st`), { code: "xyz", state: "st" });
  assert.deepEqual(parseAuthorizeRedirect(`${BASE}/callback?error=access_denied&state=st`), { state: "st", error: "access_denied" });
});

// ---- Modules -------------------------------------------------------------------------------------------------

test("modules registered with use() call under the module's alias with the client's headers", async () => {
  const { client, seen } = recording({ accessToken: "t" });
  client.use(() => ({
    name: "bookings2",
    init: (context) => ({ events: () => context.http.list("bookings2/events", "events") }),
  }));
  await client.modules.bookings2.events();
  assert.equal(seen[0].url.pathname, "/api/channel/v1/bookings2/events");
  assert.equal(seen[0].headers.get("authorization"), "Bearer t");

  const derived = client.withContext({ accessToken: "u" });
  await derived.modules.bookings2.events();
  assert.equal(seen[1].headers.get("authorization"), "Bearer u");
});

// ---- Metering ------------------------------------------------------------------------------------------------

test("metering: the usage overview keeps decimal strings, top-ups follow their page links, a limit removal is a write", async () => {
  const usage = {
    resource: "customerUsage",
    customerId: 7,
    currencies: ["EUR"],
    asOf: "2026-12-20T10:15:00Z",
    subscriptions: [{ subscriptionId: 9, periodId: 3, from: "2026-12-11T00:00:00Z", until: "2027-01-11T00:00:00Z", currency: "EUR", estimatedAmount: "61.2", forecastAmount: "172.8" }],
    totals: [{ currency: "EUR", estimatedAmount: "61.2", forecastAmount: "172.8" }],
    spendingLimits: [],
  };
  const next = `${BASE}/api/channel/v1/extensions/metering/customers/7/top-ups?page=2`;
  const { client, seen } = recording(
    {},
    hal(usage),
    hal(collection("topUps", [{ id: 12, amount: "50", status: "credited" }], { next: { href: next } }, 2)),
    hal(collection("topUps", [{ id: 11, amount: "20", status: "pending" }], {}, 2)),
    hal(null, 204),
  );

  const overview = await client.metering.usage(7);
  assert.equal(overview.totals[0].forecastAmount, "172.8");
  assert.deepEqual(overview.currencies, ["EUR"]);
  assert.equal(seen[0].headers.get("idempotency-key"), null);

  const topUps = await client.metering.topUps.list(7);
  assert.deepEqual((await topUps.all()).map((topUp) => topUp.id), [12, 11]);
  assert.equal(seen[2].url.searchParams.get("page"), "2");

  const removed = await client.metering.spendingLimits.delete(7, 5, { idempotencyKey: "limit-5" });
  assert.equal(seen[3].method, "DELETE");
  assert.equal(seen[3].headers.get("idempotency-key"), "limit-5");
  assert.equal(removed.$meta.status, 204);
});

test("metering: a spending limit refusal is an OminityApiError with its code", async () => {
  const { client } = recording(
    { retries: false },
    hal({ status: 422, code: "spending_limit_invalid", title: "Unprocessable Entity", detail: "Validation failed", errors: { amount: ["Too low."] }, _links: docs }, 422),
  );
  await assert.rejects(
    client.metering.spendingLimits.create(7, { currency: "EUR", amount: "0.01" }),
    (error) => error instanceof OminityApiError && error.code === "spending_limit_invalid" && error.fields.amount[0] === "Too low.",
  );
});
