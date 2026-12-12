# Upgrading to 2.0

2.0 adds clients for the **Channel API** (`/api/channel/v1`) and the **Admin API** (`/api/admin/v1`). The 1.x
client for the legacy API (`/api/v1`) is still there, unchanged, under a new import, and is deprecated: the legacy
API is frozen and will be switched off at its sunset date.

## 1. Keep things running: the legacy subpath

Change the import; nothing else changes.

```diff
- import { Ominity } from "@ominity/api-typescript";
+ import { Ominity } from "@ominity/api-typescript/legacy";
```

The root import now exports **types only**, so every 1.x import of a value fails at compile time (on purpose: an
upgrade can never silently keep calling the legacy API).

| 1.x import | 2.0 |
| --- | --- |
| `@ominity/api-typescript` (values) | `@ominity/api-typescript/legacy` |
| `@ominity/api-typescript/models`, `/models/errors`, `/models/operations`, `/types` | unchanged (legacy) |
| `@ominity/api-typescript/lib/…`, `/sdk/…`, `/funcs/…`, `/hooks/…` (deep imports) | not exported; values from `/legacy`, module code from `/module-kit` |
| `declare module "@ominity/api-typescript" { interface OminityModules … }` | `declare module "@ominity/api-typescript/legacy"` |

Modules built for 1.x (`@ominity/api-module-forms` 1.x) need their 2.0 release.

Fixed in 2.0, also for the legacy client: error answers sent as `application/hal+json` by operations that expected
`application/json` are now `ErrorResponse` instead of `OminityDefaultError`.

## 2. Move to the new clients

### Which client

| You call from | With | Use |
| --- | --- | --- |
| A browser or app | the channel's publishable key (`pk_…`) | `ChannelClient` |
| Your storefront's server | the channel's secret key | `ChannelClient` (with `visitorIp` / `visitorAgent`) |
| A back-office integration | an admin key | `AdminClient` (only `whoami` so far; stay on the legacy client for the rest) |

### Construction

```diff
- import { Ominity } from "@ominity/api-typescript";
- const ominity = new Ominity({
-   serverURL: "https://shop.example.test/api",
-   security: { apiKey: process.env.OMINITY_API_KEY, oAuth: userToken },
-   channelId: "web",
-   language: "nl",
- });
+ import { ChannelClient } from "@ominity/api-typescript/channel";
+ const ominity = new ChannelClient({
+   baseUrl: "https://shop.example.test",   // the installation, without /api
+   key: process.env.OMINITY_PUBLISHABLE_KEY,
+   accessToken: userToken,                  // string or () => Promise<string>
+   language: "nl",
+ });
```

- **Base URL**: the installation URL. The client adds `/api/channel/v1` or `/api/admin/v1`. There is no
  `apiVersion` option and nothing is stripped from the URL.
- **No `channelId`**: the key names the channel. `X-Channel-Id` is not sent (it was not allowed by the Channel API's
  CORS either).

### Headers

| 1.x | 2.0 Channel |
| --- | --- |
| `Authorization: Bearer <api key or user token>` (one of them) | `Ominity-Key: <key>` **and** `Authorization: Bearer <user token>` |
| `X-Channel-Id` | — (the key names the channel) |
| `Accept-Language` | `Accept-Language` (`language`) |
| — | `Ominity-Currency`, `Ominity-Customer`, `Ominity-Cart-Token`, `Ominity-Preview` |
| — | `Ominity-Visitor-IP`, `Ominity-Visitor-Agent` (secret key, server only) |
| `Idempotency-Key` on every request | on writes only, reused across retries |

The Admin API takes the admin key as `Authorization: Bearer`.

### Calls

The Channel API follows the legacy paths where an endpoint exists in both, so most calls keep their names:

| 1.x (legacy) | 2.0 Channel |
| --- | --- |
| `ominity.commerce.products.list({ limit, include, filter })` | `ominity.commerce.products.list({ limit, include, filter })` → `Page` |
| `res.items`, `res.nextPage()` | `page.items`, `page.nextPage()`, `for await (const item of page)` |
| `ominity.commerce.carts.create(...)` | `ominity.commerce.carts.create({ country, items })`; keep `cart.token` (or `onCartToken`) |
| `ominity.cms.pages.list(...)` | `ominity.cms.pages.list(...)` |
| `ominity.oauth2.token(...)` with a password | `ominity.auth.signInWithEmailCode(...)`, `signInWithPasskey(...)`, `signInWithPassword(...)` (as the platform adds it), or the hosted sign-in with PKCE |
| `ominity.me.get()` | `ominity.whoami()` (the key), `ominity.account.get()` (the user) |
| `ominity.modules.forms.forms.get({ id })` | `ominity.modules.forms.get(id)` with `@ominity/api-module-forms` 2.0 |

Admin work (customers list, invoices create, users, channels, media library, translations, workflow runs, OAuth
clients) is not on the Channel API: keep it on the legacy client on your server until the Admin API has it.

### Answers and errors

- Answers are the API's JSON (HAL `_links` / `_embedded` kept) with metadata on `$meta`; no runtime validation.
- Every failure is one `OminityApiError` (`status`, `code`, `title`, `detail`, `fields`, `queryErrors`,
  `documentationUrl`, `executionId`, `retryAfter`) instead of `ErrorResponse` / `OminityDefaultError` / the
  HTTP client errors. A failure without an answer has `status` 0 and `code` `connection_error`, `timeout` or
  `aborted`.
- Methods throw; there are no `Result`-returning standalone functions for the new clients.

### Runtime

Node 20 or newer (the clients use `globalThis.crypto`).
