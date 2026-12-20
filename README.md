# Ominity API TypeScript SDK

TypeScript clients for the Ominity APIs:

| Import | Client | For |
| --- | --- | --- |
| `@ominity/api-typescript/channel` | `ChannelClient` | The Channel API (`/api/channel/v1`): storefronts, apps and their servers |
| `@ominity/api-typescript/admin` | `AdminClient` | The Admin API (`/api/admin/v1`): servers |
| `@ominity/api-typescript/ingest` | `IngestClient` | The ingestion API (`/api/ingest/v1`): servers sending usage and asking before using a feature |
| `@ominity/api-typescript/module-kit` | — | Module packages (`@ominity/api-module-forms`, …) |
| `@ominity/api-typescript/legacy` | `Ominity` | The legacy API (`/api/v1`), **deprecated**, unchanged from 1.x ([LEGACY.md](LEGACY.md)) |
| `@ominity/api-typescript` | — | Types only |

Coming from 1.x? Read [UPGRADE-2.0.md](UPGRADE-2.0.md). Documentation: https://docs.ominity.com

## Contents

- [Installation](#installation)
- [Channel API](#channel-api)
  - [Keys and tokens](#keys-and-tokens)
  - [Context](#context)
  - [Lists](#lists)
  - [Cart and checkout](#cart-and-checkout)
  - [Signing in](#signing-in)
  - [Response metadata](#response-metadata)
  - [Errors](#errors)
  - [Retries, timeouts and idempotency](#retries-timeouts-and-idempotency)
  - [What the client covers](#what-the-client-covers)
  - [Usage and spending limits](#usage-and-spending-limits)
- [Admin API](#admin-api)
- [Ingestion API](#ingestion-api)
- [Modules](#modules)
- [Legacy client](#legacy-client)
- [Development](#development)

## Installation

```bash
npm add @ominity/api-typescript
```

ESM and CommonJS, no side effects (tree-shakable). Node 20 or newer, evergreen browsers, Bun and Deno
([RUNTIMES.md](RUNTIMES.md)). The Channel and Admin clients do not load `zod`; only the legacy client does.

## Channel API

```ts
import { ChannelClient } from "@ominity/api-typescript/channel";

const ominity = new ChannelClient({
  baseUrl: "https://shop.example.test", // the installation; the client adds /api/channel/v1
  key: "pk_live_…",                     // the channel's publishable key
  language: "nl-BE",
  currency: "EUR",
});

const products = await ominity.commerce.products.list({ include: "offers", limit: 12 });
for (const product of products.items) {
  console.log(product.title, product.offers?.[0]?.terms);
}
```

### Keys and tokens

- `key` goes in the `Ominity-Key` header. A **publishable key** (`pk_…`) works anywhere; a **secret key** only on
  servers. The client throws `OminityConfigurationError` when it is given a secret key in a browser page (both
  `window` and `document` exist). Tests under jsdom can pass `dangerouslyAllowSecretKeyInBrowser: true`; never do that
  in a page real visitors load.
- `accessToken` is the signed-in user's token, sent as `Authorization: Bearer` **together with** the key. It is a
  string or a function (sync or async) called before every request, so you can refresh it:

```ts
const ominity = new ChannelClient({
  baseUrl: "https://shop.example.test",
  key: process.env.OMINITY_SECRET_KEY!,     // on the server
  accessToken: async () => session.accessToken(), // refreshes when needed
});
```

On a server that serves many visitors, keep one client and derive one per request:

```ts
const forVisitor = ominity.withContext({ accessToken: token, customer: 7, visitorIp: ip, visitorAgent: ua });
```

### Context

| Option | Header | Notes |
| --- | --- | --- |
| `language` | `Accept-Language` | Best match among the channel's languages; `?language=` per list via `params.language` |
| `currency` | `Ominity-Currency` | One of the channel's currencies |
| `customer` | `Ominity-Customer` | The customer the signed-in user acts for |
| `cartToken` | `Ominity-Cart-Token` | Sent on `commerce/carts/…` and `commerce/orders/…` only |
| `preview` | `Ominity-Preview` | A storefront preview token |
| `visitorIp`, `visitorAgent` | `Ominity-Visitor-IP`, `Ominity-Visitor-Agent` | With a secret key only (ignored with `pk_…`) |
| `visitorId` | `Ominity-Visitor` | The tracking visitor id that `tracking.event()` answered |

Change them later with `setAccessToken()`, `setLanguage()`, `setCurrency()`, `setCustomer()`, `setCartToken()`,
`setPreview()`, or derive a client with `withContext()`.

### Lists

Lists are page-based (25 per page, at most 100). Every list method answers a `Page`:

```ts
const page = await ominity.commerce.products.list({
  filter: { categoryId: [3, 4], price: { gte: 10 } }, // filter[categoryId]=3,4&filter[price][gte]=10
  search: "mug",                                       // filter[search]=mug
  sort: "-publishedAt",
  include: ["offers", "category"],
  limit: 50,
});

page.items;        // this page
page.count;        // all items across pages
page.hasNextPage();
await page.nextPage();

for await (const product of page) {
  // this page and every page after it, following _links.next
}
```

### Cart and checkout

```ts
const cart = await ominity.commerce.carts.create({ country: "BE", items: [{ productId: 3, quantity: 2 }] });
// The client keeps cart.token and sends it as Ominity-Cart-Token on cart and order calls.
// Keep it yourself too (a cookie, storage) through onCartToken, and pass it back as `cartToken` next visit.

await ominity.commerce.carts.update(cart.id, { email: "ann@example.test", billingAddress: { /* … */ } });
const methods = await ominity.commerce.carts.shippingMethods(cart.id);

const order = await ominity.commerce.carts.checkout(cart.id);         // Idempotency-Key generated
const payment = await ominity.commerce.orders.payments.create(order.id, {
  paymentMethodId: 3,                                   // an id of commerce.paymentMethods.list()
  redirectUrl: "https://shop.example.test/thanks",
});
location.href = payment._links?.checkout?.href ?? "/";
```

### Signing in

Set `clientId` to the channel's storefront client (Settings → OAuth2 credentials). Tokens are answered, never kept
by the client: store them where your app keeps them and hand the access token back through `accessToken`.

```ts
await ominity.auth.sendEmailCode({ email: "ann@example.test" });
const tokens = await ominity.auth.signInWithEmailCode({ email: "ann@example.test", code: "123456" });
ominity.setAccessToken(tokens.access_token);

// Passkeys
const challenge = await ominity.auth.passkeyChallenge({ origin: location.origin, email });
const credential = await navigator.credentials.get({ publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(challenge.publicKey) });
await ominity.auth.signInWithPasskey({ challengeId: challenge.challengeId!, credential: credential.toJSON() });

// Refresh (refresh tokens rotate) and sign out
await ominity.auth.refreshToken({ refreshToken: tokens.refresh_token! });
await ominity.auth.signOut();
```

Hosted sign-in with authorization code + PKCE, and password sign-in with MFA:

```ts
import { createPkcePair, createState, parseAuthorizeRedirect } from "@ominity/api-typescript/channel";

const { codeVerifier, codeChallenge } = await createPkcePair();
const state = createState();
sessionStorage.setItem("pkce", JSON.stringify({ codeVerifier, state }));
location.href = ominity.auth.authorizeUrl({ channel: 1 /* the channel's id */, redirectUri: "https://shop.example.test/callback", codeChallenge, state });

// On /callback:
const { code, state: returned } = parseAuthorizeRedirect(location.href);
const tokens = await ominity.auth.exchangeAuthorizationCode({ code: code!, redirectUri: "https://shop.example.test/callback", codeVerifier });

// Password + two-factor (when the channel allows passwords)
try {
  await ominity.auth.signInWithPassword({ email, password });
} catch (error) {
  if (error instanceof OminityApiError && error.code === "mfa_required" && error.mfa) {
    // error.mfa.methods: [{ method: "authenticator", hint: null }, { method: "sms", hint: "•••• 56" }, { method: "recovery_code", hint: null }]
    await ominity.auth.sendMfaCode({ mfaToken: error.mfa.mfaToken, method: "sms" });
    await ominity.auth.completeMfa({ mfaToken: error.mfa.mfaToken, method: "sms", code: "123456" });
  }
}

// Sign-up never signs in: it answers 202 { emailVerification } (also for an address that has an account)
const { emailVerification } = await ominity.auth.signUp({ email, password, firstName: "Ann" });
// With verification, sign in with the emailed code (it confirms the address too)
await ominity.auth.signInWithEmailCode({ email, code: "482913" });

// Forgotten password: the link to redirectUrl carries token and uid
await ominity.auth.requestPasswordReset({ email, redirectUrl: "https://shop.example.test/reset" });
await ominity.auth.confirmPasswordReset({ token, uid, password: "a new password" });
```

Also: `resendEmailVerification`, `confirmEmailVerification` (`{ email, code }`), `socialProviders.list()` /
`.authorize(provider, …)` (then `exchangeAuthorizationCode`), `invitation(token)`.

### Response metadata

Every answer carries `$meta` (non-enumerable, so it stays out of JSON and spreads); pages carry `page.meta`:

```ts
const order = await ominity.commerce.carts.checkout(cartId);
order.$meta.executionId;   // X-Execution-Id: quote it to support
order.$meta.idempotencyKey;
order.$meta.context;       // _context: channelId, language, currency, signedIn, customerId, priceDisplay
order.$meta.contentLanguage;
order.$meta.rateLimit;     // { limit, remaining, retryAfter }
order.$meta.etag;          // for options.ifMatch
(await ominity.graphql.query({ query })).$meta.queryCost; // Ominity-Query-Cost
```

### Errors

Every failure is an `OminityApiError`:

```ts
import { OminityApiError } from "@ominity/api-typescript/channel";

try {
  await ominity.commerce.carts.update(cartId, { promotionCodes: ["WELCOME"] });
} catch (error) {
  if (error instanceof OminityApiError) {
    error.status;           // 422, or 0 without an answer (code connection_error, timeout, aborted)
    error.code;             // "validation_failed", "order.promotion_code_invalid", "invalid_grant", …
    error.title;
    error.detail;
    error.fields;           // { promotionCodes: ["…"] } on a 422
    error.queryErrors;      // per query parameter on a 400 invalid_query
    error.documentationUrl;
    error.executionId;
    error.retryAfter;       // seconds, on 429 / 503
  }
}
```

HAL problem documents (`application/hal+json`) and OAuth errors of `auth/token` (`error`, `error_description`) are
both read.

### Retries, timeouts and idempotency

- Connection errors, 429, 502, 503 and 504 are retried twice with backoff (`Retry-After` honoured up to 10 seconds;
  longer waits are thrown). Configure with `retries: { maxRetries, initialDelayMs, maxDelayMs, maxRetryAfterSeconds }`
  or `retries: false`, on the client or per call.
- `timeoutMs` per attempt (none by default); `signal` per call.
- Writes (`POST`, `PUT`, `PATCH`, `DELETE`) get a generated `Idempotency-Key`, the same on every retry; reads never
  send one. Checkout and payments require it. Pass `options.idempotencyKey` to retry a write across processes.

Per-call options: `{ signal, headers, idempotencyKey, ifMatch, timeoutMs, retries }`.

### What the client covers

Every Channel API route of the platform and its modules (checked against the platform's route files and the
resources' Channel API fields).

| Namespace | Methods |
| --- | --- |
| client | `whoami()`, `preview()`, `request()`, `list()`, `use()`, `withContext()` |
| `channel` | `get`, `languages`, `currencies`, `countries` |
| `graphql` | `query` |
| `auth` | `sendEmailCode`, `passkeyChallenge`, `token`, `signInWithEmailCode`, `signInWithPasskey`, `refreshToken`, `signOut`, `authorizeUrl`, `signInWithPassword`, `sendMfaCode`, `completeMfa`, `exchangeAuthorizationCode`, `signUp`, `resendEmailVerification`, `confirmEmailVerification`, `requestPasswordReset`, `confirmPasswordReset`, `socialProviders.list/authorize`, `invitation` |
| `commerce.products` | `list`, `get`, `listOffers`, `getOffer` |
| `commerce.categories`, `.productGroups`, `.reviews` | `list`, `get` |
| `commerce.carts` | `create`, `get`, `update`, `shippingMethods`, `checkout`, `items.add/update/delete` |
| `commerce.paymentMethods` | `list`, `issuers` |
| `commerce.orders` | `get`, `payments.create`, `payments.list/get`, `cancel` |
| `commerce.customers` | `get`, `orders`, `invoices`, `settings`, `updateSettings`, `billingAccount`, `credit`, `creditEntries`, `addresses.*`, `billingLink.*`, `billingClients.*`, `update`, `roles`, `groups`, `users.*`, `invitations.*`, `mandates.*`, `payments.*` |
| `commerce.invoices` | `get`, `pdf` |
| `commerce` | `customerPermissions`, `validateVatNumber` |
| `cms` | `pages.list/get`, `menus.list/get`, `layouts.get`, `content.list/get`, `routes.list/resolve` |
| `account` | `get`, `update`, `customers`, `contactPreferences`, `updateContactPreferences`, `passkeys.list/challenge/create/rename/delete`, `createCustomer`, `changePassword`, `sendPhoneVerification`, `verifyPhone`, `mfaMethods.*`, `recoveryCodes`, `regenerateRecoveryCodes`, `signIns`, `acceptInvitation` |
| `tracking` | `event` (send `visitorId` back as the client's `visitorId`) |
| `blog` | `posts`, `categories`, `tags` (`list`, `get`) |
| `knowledgebase` | `articles.list/get/feedback`, `passages`, `categories`, `tags` |
| `bookings` | `events`, `locations` (`list`, `get`), `occurrences`, `occurrence` |
| `subscriptions` | `list`, `get`, `quoteCancellation`, `cancel`, `withdrawCancellation`, `options`, `quoteChange`, `change`, `cancelChange` |
| `metering` | `usage`, `subscriptionUsage`, `entitlements`, `grants`, `spendingLimits.list/create/update/delete`, `topUps.list/buy`, `autoTopUps.list/save` |
| `affiliates`, `partners` | every route of the modules (customer-scoped) |

Forms is a separate package: [`@ominity/api-module-forms`](https://www.npmjs.com/package/@ominity/api-module-forms).

Bodies come back as the API sends them, typed from the fields the Channel API shows; `_links` and `_embedded` are
kept (`product._embedded?.category`). Types are not checked at runtime, so a field added to the API reaches you
without a release.

### Usage and spending limits

For customers on usage-based plans: what they used so far this period, the forecast to the period's end, the limits
they set themselves, what their plan gives them, and prepaid credit. The signed-in user acts for the customer in the
path. Money and quantities are decimal strings (`"61.2"`); format them, do not do arithmetic on them as floats.

```ts
const usage = await ominity.metering.usage(customerId);
for (const total of usage.totals) {
  console.log(total.currency, total.estimatedAmount, "so far, about", total.forecastAmount ?? "?", "by the end of the period");
}

// Per subscription: the current period line by line, and the billed periods.
const statement = await ominity.metering.subscriptionUsage(customerId, subscriptionId);
// What the plan gives: on/off features, values, and for metered features the limit, used and remaining.
const { features } = await ominity.metering.entitlements(customerId, subscriptionId);

// A limit on the whole account (or one subscription with subscriptionId). "stop" refuses paid usage at the limit.
await ominity.metering.spendingLimits.create(customerId, { currency: "EUR", amount: "200.00", warnAt: 80, onReach: "stop" });
const limits = await ominity.metering.spendingLimits.list(customerId); // spent, reached, warned

// Prepaid credit: the balance and its ledger, buying credit (an order to pay) and automatic top-up.
const credit = await ominity.commerce.customers.credit(customerId);
const entries = await ominity.commerce.customers.creditEntries(customerId, { currency: "EUR" });
const topUp = await ominity.metering.topUps.buy(customerId, { amount: "50.00", currency: "EUR" });
await ominity.commerce.orders.payments.create(topUp.orderId!, { paymentMethodId, redirectUrl });
await ominity.metering.autoTopUps.save(customerId, { currency: "EUR", enabled: true, below: "10.00", amount: "50.00", monthlyLimit: "200.00" });
```

Usage figures are estimates: usage still arriving can change them, and limits are measured every few minutes.

## Admin API

```ts
import { AdminClient } from "@ominity/api-typescript/admin";

const admin = new AdminClient({ baseUrl: "https://shop.example.test", key: process.env.OMINITY_ADMIN_KEY! });
const me = await admin.whoami(); // { kind: "admin", scopes: [...] }
```

The admin key is the bearer. `admin.records(path)` reads any record type; `orders`, `invoices`, `creditNotes`,
`customers` (with `credit` and `creditEntries`) and `metering` are wrapped with their writes; `admin.request()` and
`admin.list()` reach endpoints the client does not wrap yet. The client refuses to run in a browser.

Metering (`admin.metering`): `customerUsage`, `subscriptionUsage`, `subscriptionEntitlements`, and the reads (`list`,
`get`) of `meters`, `sources`, `subjects`, `events`, `billingPeriods`, `topUps`, `autoTopUps`, `features`,
`thresholds`, `grants` and `spendingLimits`, with their writes:

| Namespace | Writes |
| --- | --- |
| `meters` | `create`, `update`, `addVersion`, `usage` (per window, subject and dimension) |
| `sources` | `create`, `update`, `issueKey`, `revokeKey`, `sendEvents` |
| `subjects` | `create`, `assign`, `endAssignment` |
| `events` | `replay` |
| `billingPeriods` | `retry` |
| `topUps` | `buy` |
| `autoTopUps` | `save` |
| `features` | `create`, `update`, `setOfferValue` |
| `thresholds` | `create`, `update` |
| `grants` | `issue`, `revoke` |
| `spendingLimits` | `create`, `update`, `delete` |

```ts
const usage = await admin.metering.customerUsage(7);
const daily = await admin.metering.meters.usage(2, { from: "2026-12-01T00:00:00Z", to: "2027-01-01T00:00:00Z", window: "day", groupBy: ["subject"] });
await admin.metering.grants.issue(featureId, { subscriptionId: 9, amount: "10000", reason: "Launch week" });
```

## Ingestion API

For integrations that send usage and ask before using a metered feature. Server-to-server: the bearer is a metering
source key (`omi_ing_…`), which decides the source of every event. The client refuses to run in a browser; never ship
a source key to one.

```ts
import { IngestClient } from "@ominity/api-typescript/ingest";

const ingest = new IngestClient({ baseUrl: "https://shop.example.test", key: process.env.OMINITY_INGEST_KEY! });

// Usage events (CloudEvents 1.0; specversion is filled in). Reuse an event's id when you retry: it is a duplicate then.
const result = await ingest.events.send([
  { id: "req-8f2c", source: "//api.example.test", type: "api.request", subject: "workspace_42", time: new Date().toISOString(), data: { tokens: 812 } },
]);
if (result.rejected > 0) {
  console.warn(result.results.filter((r) => r.status === "rejected"));
}
const event = await ingest.events.get("req-8f2c"); // accepted, processed or rejected (errorCode)

// Ask first (advisory: usage arrives with a short delay) ...
const decision = await ingest.entitlements.check({ subject: "workspace_42", feature: "api_requests", quantity: "1" });

// ... or hold the quantity when a hard limit must hold, then commit what was used or release it.
const reservation = await ingest.entitlements.reserve(
  { subject: "workspace_42", feature: "gpu_minutes", quantity: "30", ttlSeconds: 600 },
  { idempotencyKey: `job-${jobId}` },
);
if (!reservation.allowed) {
  throw new Error(`Refused: ${reservation.reason}`);
}
try {
  const used = await runJob();
  await ingest.entitlements.commit(reservation.id, { quantity: String(used) });
} catch (error) {
  await ingest.entitlements.release(reservation.id);
  throw error;
}
```

A refused reservation is returned (with `allowed: false`), not thrown. The reasons:

| `reason` | Meaning |
| --- | --- |
| `limit_reached` | A hard limit of the plan would be passed. |
| `soft_limit_overage` | A soft limit is passed. Still allowed: the use is billed as overage. |
| `spending_limit_reached` | The customer's spending limit with "stop" is reached. |
| `insufficient_balance` | Reservations: the prepaid credit cannot pay for it. |
| `suspended` | The subscription is suspended. |
| `disabled` | An on/off feature is off in the plan. |
| `no_entitlement` | The plan does not give the feature, or the feature code is unknown. |
| `unknown_subject` | The subject is not assigned to a subscription now. |


## Modules

```ts
import { ChannelClient } from "@ominity/api-typescript/channel";
import { formsModule } from "@ominity/api-module-forms";

const ominity = new ChannelClient({ baseUrl, key, modules: [formsModule()] });
const form = await ominity.modules.forms.get(3, { include: "fields" });
```

Writing a module: [MODULES.md](MODULES.md).

## Legacy client

The 1.x client is at `@ominity/api-typescript/legacy`, unchanged, and deprecated with the legacy API. Its
documentation is in [LEGACY.md](LEGACY.md) and [FUNCTIONS.md](FUNCTIONS.md).

## Development

```bash
npm ci
npm run lint
npm run build
npm test
```

Version bumps: `npm version <x.y.z>` runs `sync-version`, which updates `SDK_VERSION` and `jsr.json`. Releases are
published by pushing a `v*.*.*` tag. See [AGENT.md](AGENT.md) for the code layout and [CHANGELOG.md](CHANGELOG.md).
