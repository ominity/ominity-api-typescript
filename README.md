# Ominity API TypeScript SDK

TypeScript clients for the Ominity APIs:

| Import | Client | For |
| --- | --- | --- |
| `@ominity/api-typescript/channel` | `ChannelClient` | The Channel API (`/api/channel/v1`): storefronts, apps and their servers |
| `@ominity/api-typescript/admin` | `AdminClient` | The Admin API (`/api/admin/v1`): servers |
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
- [Admin API](#admin-api)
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
| `commerce.customers` | `get`, `orders`, `invoices`, `settings`, `updateSettings`, `billingAccount`, `addresses.*`, `billingLink.*`, `billingClients.*`, `update`, `roles`, `groups`, `users.*`, `invitations.*`, `mandates.*`, `payments.*` |
| `commerce.invoices` | `get`, `pdf` |
| `commerce` | `customerPermissions`, `validateVatNumber` |
| `cms` | `pages.list/get`, `menus.list/get`, `layouts.get`, `content.list/get`, `routes.list/resolve` |
| `account` | `get`, `update`, `customers`, `contactPreferences`, `updateContactPreferences`, `passkeys.list/challenge/create/rename/delete`, `createCustomer`, `changePassword`, `sendPhoneVerification`, `verifyPhone`, `mfaMethods.*`, `recoveryCodes`, `regenerateRecoveryCodes`, `signIns`, `acceptInvitation` |
| `tracking` | `event` (send `visitorId` back as the client's `visitorId`) |
| `blog` | `posts`, `categories`, `tags` (`list`, `get`) |
| `knowledgebase` | `articles.list/get/feedback`, `passages`, `categories`, `tags` |
| `bookings` | `events`, `locations` (`list`, `get`), `occurrences`, `occurrence` |
| `subscriptions` | `list`, `get`, `quoteCancellation`, `cancel`, `withdrawCancellation`, `options`, `quoteChange`, `change`, `cancelChange` |
| `affiliates`, `partners` | every route of the modules (customer-scoped) |

Forms is a separate package: [`@ominity/api-module-forms`](https://www.npmjs.com/package/@ominity/api-module-forms).

Bodies come back as the API sends them, typed from the fields the Channel API shows; `_links` and `_embedded` are
kept (`product._embedded?.category`). Types are not checked at runtime, so a field added to the API reaches you
without a release.

## Admin API

```ts
import { AdminClient } from "@ominity/api-typescript/admin";

const admin = new AdminClient({ baseUrl: "https://shop.example.test", key: process.env.OMINITY_ADMIN_KEY! });
const me = await admin.whoami(); // { kind: "admin", scopes: [...] }
```

The admin key is the bearer. The Admin API has `whoami` only so far; `admin.request()` and `admin.list()` reach
endpoints the client does not wrap yet. The client refuses to run in a browser.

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
