# Changelog

All notable changes to `@ominity/api-typescript`. Versions follow semver.

## 2.0.0 (unreleased)

A new major with clients for the two new APIs. Upgrading: [UPGRADE-2.0.md](UPGRADE-2.0.md).

### Added

- `ChannelClient` (`@ominity/api-typescript/channel`) for the Channel API: storefronts, apps and their servers.
  - A publishable or secret channel key together with the signed-in user's token; the token can be a function
    that refreshes it.
  - Visitor context per client or per request: language, currency, customer, cart token, preview token, and the
    visitor's IP and browser from a server.
  - A secret key is refused in a browser page.
  - The cart token is kept when a cart is created and sent with cart and order calls.
  - Sign-in helpers: email code, passkeys, password with a second step (two-factor methods with hints, recovery
    codes), refresh, sign-out, sign-up, email verification, password reset, social providers and the hosted
    sign-in page with PKCE.
  - Every Channel API route of the platform: catalogue, cart, checkout, payments and issuers, orders and their
    cancellation, VAT number checks, the account and its security (password, phone, two-factor methods, recovery
    codes, sign-ins), customers and their teams, roles, groups, mandates and payments, addresses, invoices,
    billing links, content and page routes, tracking, GraphQL, and the Blog, Knowledgebase, Bookings (with a
    customer's bookings, cancelling, participant details and the reschedule link), Subscriptions (with changes of
    offer and seats), Affiliates and Partners modules.
- `AdminClient` (`@ominity/api-typescript/admin`) for the Admin API: setup, authentication, errors, `whoami`, reading every kind of record the key may see, page by page or with GraphQL, and working with orders, invoices and credit notes: drafting, issuing, payments, payment links, crediting, refunds and PDF downloads.
- Usage-based billing:
  - `ChannelClient.metering`: the currencies a customer uses, its usage so far with the forecast to the end of the period, per subscription
    and in total; a subscription's usage statement, what its plan gives (with what is used and left) and the extra
    quantity granted; spending limits the customer sets on the whole account or one subscription (list, set, change,
    remove); prepaid credit bought and buying more; automatic top-up.
  - A customer's prepaid credit balance and its history (`commerce.customers.credit` and `creditEntries`), on the
    Channel and Admin clients.
  - `AdminClient.metering`: usage of customers, subscriptions and meters, and meters, event sources and their keys,
    subjects, usage events (replaying rejected ones), billing periods, features, grants, thresholds, spending
    limits, top-ups and automatic top-ups.
  - `IngestClient` (`@ominity/api-typescript/ingest`, servers only): send usage events in batches, look up an event,
    ask whether a subject may use a feature, and reserve, commit or release a quantity before using it. A refused
    reservation comes back with its reason instead of an error.
- `@ominity/api-typescript/module-kit`: a stable surface for module packages instead of deep imports.
- Lists answer a page you can loop over with `for await`, following the next pages.
- Every answer carries its metadata: execution id, idempotency key, context, language, rate limits, ETag and the
  GraphQL query cost.
- One error class for every failure, with status, code, title, detail, field messages, query problems,
  documentation link, execution id and retry-after.
- Writes get an idempotency key, the same on every retry; reads never send one.
- Tests run in CI.

### Changed

- The root import (`@ominity/api-typescript`) exports types only. Import a client from its subpath.
- The 1.x `Ominity` client moved to `@ominity/api-typescript/legacy`, unchanged, and is deprecated.
- Deep imports (`@ominity/api-typescript/lib/…`, `/sdk/…`, `/funcs/…`) are no longer exported. `/models`,
  `/models/errors`, `/models/operations` and `/types` stay for the legacy client.
- Node 20 or newer.
- Extension endpoints are called under `/extensions/` (for example `/api/channel/v1/extensions/bookings/...`).

### Fixed

- Legacy client: error answers sent as `application/hal+json` by operations that expected `application/json` were
  reported as a generic error instead of `ErrorResponse` (71 operations, `me.get()` among them).
