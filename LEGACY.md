> [!WARNING]
> **Legacy client (deprecated).** This page documents the 1.x `Ominity` client on the legacy API (`/api/v1`), which
> 2.0 still ships at `@ominity/api-typescript/legacy`, unchanged. The legacy API is frozen; it has no end date and
> stays available as long as clients rely on it. New code uses `ChannelClient` or `AdminClient`: see [README.md](README.md) and
> [UPGRADE-2.0.md](UPGRADE-2.0.md).

# Ominity API Typescript

Developer-friendly & type-safe Typescript SDK specifically catered to leverage *@ominity/api-typescript* API.

<!-- Start Summary [summary] -->
## Summary

Type-safe TypeScript SDK for the Ominity API. This SDK is manually maintained
and provides a stable core, module namespaces (`commerce`, `cms`, `settings`),
and a generic HTTP client for endpoints not yet implemented.

Documentation: https://docs.ominity.com
<!-- End Summary [summary] -->

<!-- Start Table of Contents [toc] -->
## Table of Contents
<!-- $toc-max-depth=2 -->
* [@ominity/api-typescript](#ominityapi-typescript)
  * [SDK Installation](#sdk-installation)
  * [Requirements](#requirements)
  * [SDK Example Usage](#sdk-example-usage)
  * [Authentication](#authentication)
  * [Available Resources and Operations](#available-resources-and-operations)
  * [Standalone functions](#standalone-functions)
  * [File uploads](#file-uploads)
  * [Retries](#retries)
  * [Error Handling](#error-handling)
  * [Server URL Per-Client](#server-url-per-client)
  * [Custom HTTP Client](#custom-http-client)
  * [Debugging](#debugging)
  * [Lists: filters, sorts and pages](#lists-filters-sorts-and-pages)
  * [GraphQL and workflow runs](#graphql-and-workflow-runs)
  * [Migrating to 1.13 (API changes of 2026-11)](#migrating-to-113-api-changes-of-2026-11)
* [Development](#development)
  * [Maturity](#maturity)
  * [Contributions](#contributions)

<!-- End Table of Contents [toc] -->

<!-- Start SDK Installation [installation] -->
## SDK Installation

The SDK can be installed with either [npm](https://www.npmjs.com/), [pnpm](https://pnpm.io/), [bun](https://bun.sh/) or [yarn](https://classic.yarnpkg.com/en/) package managers.

### NPM

```bash
npm add @ominity/api-typescript
```

### PNPM

```bash
pnpm add @ominity/api-typescript
```

### Bun

```bash
bun add @ominity/api-typescript
```

### Yarn

```bash
yarn add @ominity/api-typescript
```

> [!NOTE]
> This package is published with CommonJS and ES Modules (ESM) support.
<!-- End SDK Installation [installation] -->

<!-- Start Requirements [requirements] -->
## Requirements

For supported JavaScript runtimes, please consult [RUNTIMES.md](RUNTIMES.md).
<!-- End Requirements [requirements] -->

<!-- Start SDK Example Usage [usage] -->
## SDK Example Usage

### Example

```typescript
import { Ominity } from "@ominity/api-typescript/legacy";

const ominity = new Ominity({
  serverURL: "https://tenant-a.ominity.com/api",
  security: {
    apiKey: process.env["OMINITY_API_KEY"] ?? "",
  },
  language: "en",
  channelId: "019c2dee-2ed6-7754-8698-6b8dd37bc61e",
});

async function run() {
  const res = await ominity.http.get("/commerce/products", {
    query: { include: "variants", sort: "-price" },
  });

  console.log(await res.json());
}

run();

```
<!-- End SDK Example Usage [usage] -->

<!-- Start Authentication [security] -->
## Authentication

### Per-Client Security Schemes

This SDK supports the following security schemes globally:

| Name    | Type   | Scheme         | Environment Variable      |
| ------- | ------ | -------------- | ------------------------- |
| `apiKey` | http | Bearer (API key) | `OMINITY_API_KEY`         |
| `oAuth`  | http | Bearer (OAuth)   | `OMINITY_OAUTH_TOKEN`     |

To authenticate with the API, set the `security` object when initializing the SDK client instance. If `security.oAuth` is provided, it will be used; otherwise `security.apiKey` is used.
For example:
```typescript
import { Ominity } from "@ominity/api-typescript/legacy";

const ominity = new Ominity({
  serverURL: "https://tenant-a.ominity.com/api",
  security: {
    apiKey: process.env["OMINITY_API_KEY"] ?? "",
    // oAuth: process.env["OMINITY_OAUTH_TOKEN"] ?? "",
  },
});

async function run() {
  const res = await ominity.http.get("/commerce/products");
  console.log(await res.json());
}

run();

```

### Which credential an operation needs

API keys are their own principals (API 2026-11). A key no longer acts as the admin who created it:

- **Channel keys** (created on a channel) use the Channel API: catalog and content reads, carts, checkout,
  `/customers/{customer}/...` with a user's access token, and so on.
- **Admin keys** carry explicit scopes (permission keys such as `commerce.orders.edit`); a key without scopes can do
  nothing. These operations need an admin key with the scope shown:

| Operation | Scope |
| --- | --- |
| `commerce.customerUserRoles.create` / `update` / `delete` | `commerce.customers.edit` |
| `commerce.invoices.create` / `update` | `commerce.invoices.view` + `commerce.invoices.edit` (`issue`/`send` also need `commerce.invoices.issue` / `.send`) |
| `commerce.orders.update` | `commerce.orders.view` + `commerce.orders.edit` |
| `commerce.customerSubscriptions.create` | `subscriptions.edit` |
| `workflows.runs.start` | `automation.workflows.run` |

- **Storefront-server operations** accept any API key but never a user access token: `users.create`,
  `users.sendEmailCode`, `users.createPasskeySignInChallenge`, `users.issueToken`, `commerce.customers.create` and
  the social provider user operations (`settings.socialProviders.listUsers`, `getUser`, `updateUser`, `deleteUser`).
  Call them from your server, never with the signed-in user's token.
- **GraphQL** (`graphql.query`) needs an API key; user access tokens get a 403.
- `X-Customer-Id` must name the customer of the route on `/customers/{customer}/...` calls (a different customer is
  a 400). On other endpoints it narrows customer-owned lists to that customer.
<!-- End Authentication [security] -->

<!-- Start Available Resources and Operations [operations] -->
## Available Resources and Operations

Typed operations are being added. Current namespaces:

- `commerce`
- `cms`
- `settings`
- `graphql` (`POST /graphql`, API keys only)
- `workflows` (`workflows.runs.start`, admin keys)
- `tracking` (front-end event capture via `/tracking/events`)
- `http` (generic client for unimplemented endpoints)

Use `ominity.http` for endpoints that are not yet implemented in the SDK.
<!-- End Available Resources and Operations [operations] -->

<!-- Start Standalone functions [standalone-funcs] -->
## Standalone functions

Standalone functions are not yet available. This SDK currently focuses on the
class-based client and the generic `http` helper.

To read more about the intended standalone function approach, check
[FUNCTIONS.md](./FUNCTIONS.md).
<!-- End Standalone functions [standalone-funcs] -->

<!-- Start File uploads [file-upload] -->
## File uploads

Certain SDK methods accept files as part of a multi-part request. It is possible and typically recommended to upload files as a stream rather than reading the entire contents into memory. This avoids excessive memory consumption and potentially crashing with out-of-memory errors when working with very large files. The following example demonstrates how to attach a file stream to a request.

> [!TIP]
>
> Depending on your JavaScript runtime, there are convenient utilities that return a handle to a file without reading the entire contents into memory:
>
> - **Node.js v20+:** Since v20, Node.js comes with a native `openAsBlob` function in [`node:fs`](https://nodejs.org/docs/latest-v20.x/api/fs.html#fsopenasblobpath-options).
> - **Bun:** The native [`Bun.file`](https://bun.sh/docs/api/file-io#reading-files-bun-file) function produces a file handle that can be used for streaming file uploads.
> - **Browsers:** All supported browsers return an instance to a [`File`](https://developer.mozilla.org/en-US/docs/Web/API/File) when reading the value from an `<input type="file">` element.
> - **Node.js v18:** A file stream can be created using the `fileFrom` helper from [`fetch-blob/from.js`](https://www.npmjs.com/package/fetch-blob).

```typescript
import { Ominity } from "@ominity/api-typescript/legacy";
import { openAsBlob } from "node:fs";

const ominity = new Ominity({
  serverURL: "https://tenant-a.ominity.com/api",
  security: {
    apiKey: process.env["OMINITY_API_KEY"] ?? "",
  },
});

async function run() {
  const form = new FormData();
  form.append("file", await openAsBlob("./path/to/file.pdf"));

  const res = await ominity.http.post("/files", {
    body: form,
  });

  console.log(await res.json());
}

run();

```
<!-- End File uploads [file-upload] -->

<!-- Start Retries [retries] -->
## Retries

Some of the endpoints in this SDK support retries.  If you use the SDK without any configuration, it will fall back to the default retry strategy provided by the API.  However, the default retry strategy can be overridden on a per-operation basis, or across the entire SDK.

To change the default retry strategy for a single API call, simply provide a retryConfig object to the call:
```typescript
import { Ominity } from "@ominity/api-typescript/legacy";

const ominity = new Ominity({
  serverURL: "https://tenant-a.ominity.com/api",
  security: {
    apiKey: process.env["OMINITY_API_KEY"] ?? "",
  },
});

async function run() {
  const res = await ominity.http.get("/commerce/products", {
    retries: {
      strategy: "backoff",
      backoff: {
        initialInterval: 1,
        maxInterval: 50,
        exponent: 1.1,
        maxElapsedTime: 100,
      },
      retryConnectionErrors: false,
    },
  });

  console.log(await res.json());
}

run();

```

If you'd like to override the default retry strategy for all operations that support retries, you can provide a retryConfig at SDK initialization:
```typescript
import { Ominity } from "@ominity/api-typescript/legacy";

const ominity = new Ominity({
  serverURL: "https://tenant-a.ominity.com/api",
  retryConfig: {
    strategy: "backoff",
    backoff: {
      initialInterval: 1,
      maxInterval: 50,
      exponent: 1.1,
      maxElapsedTime: 100,
    },
    retryConnectionErrors: false,
  },
  security: {
    apiKey: process.env["OMINITY_API_KEY"] ?? "",
  },
});

async function run() {
  const res = await ominity.http.get("/commerce/products");

  console.log(await res.json());
}

run();

```
<!-- End Retries [retries] -->

<!-- Start Error Handling [errors] -->
## Error Handling

[`OminityError`](./src/models/errors/ominity-error.ts) is the base class for all HTTP error responses. It has the following properties:

| Property            | Type       | Description                                                                             |
| ------------------- | ---------- | --------------------------------------------------------------------------------------- |
| `error.message`     | `string`   | Error message                                                                           |
| `error.statusCode`  | `number`   | HTTP response status code eg `404`                                                      |
| `error.headers`     | `Headers`  | HTTP response headers                                                                   |
| `error.body`        | `string`   | HTTP body. Can be empty string if no body is returned.                                  |
| `error.rawResponse` | `Response` | Raw HTTP response                                                                       |
| `error.data$`       |            | Optional. Some errors may contain structured data. [See Error Classes](#error-classes). |

### Example
```typescript
import { Ominity } from "@ominity/api-typescript/legacy";
import * as errors from "@ominity/api-typescript/models/errors";

const ominity = new Ominity({
  serverURL: "https://tenant-a.ominity.com/api",
  security: {
    apiKey: process.env["OMINITY_API_KEY"] ?? "",
    oAuth: process.env["OMINITY_OAUTH_TOKEN"] ?? "",
  },
});

async function run() {
  try {
    // Call a method that performs a request
    console.log(ominity);
  } catch (error) {
    // The base class for HTTP error responses
    if (error instanceof errors.OminityError) {
      console.log(error.message);
      console.log(error.statusCode);
      console.log(error.body);
      console.log(error.headers);

      // Structured API error response
      if (error instanceof errors.ErrorResponse) {
        console.log(error.status); // number
        console.log(error.title); // string
        console.log(error.code); // stable reason, e.g. "order.not_cancellable"
        console.log(error.fields); // 422: messages per field
        // 400 on a list: every problem with filter, sort, include or paging parameters
        for (const problem of error.queryErrors ?? []) {
          console.log(problem.parameter, problem.code, problem.message, problem.suggestion, problem.allowed);
        }
      }
    }
  }
}

run();

```

### Error Classes
**Primary error:**
* [`OminityError`](./src/models/errors/ominity-error.ts): The base class for HTTP error responses.

<details><summary>Less common errors (9)</summary>

<br />

**Network errors:**
* [`ConnectionError`](./src/models/errors/http-client-errors.ts): HTTP client was unable to make a request to a server.
* [`RequestTimeoutError`](./src/models/errors/http-client-errors.ts): HTTP request timed out due to an AbortSignal signal.
* [`RequestAbortedError`](./src/models/errors/http-client-errors.ts): HTTP request was aborted by the client.
* [`InvalidRequestError`](./src/models/errors/http-client-errors.ts): Any input used to create a request is invalid.
* [`UnexpectedClientError`](./src/models/errors/http-client-errors.ts): Unrecognised or unexpected error.


**Inherit from [`OminityError`](./src/models/errors/ominity-error.ts)**:
* [`ErrorResponse`](./src/models/errors/error-response.ts): Standard API error response (including validation errors).
* [`ResponseValidationError`](./src/models/errors/response-validation-error.ts): Type mismatch between the data returned from the server and the structure expected by the SDK. See `error.rawValue` for the raw value and `error.pretty()` for a nicely formatted multi-line string.

</details>

\* Check [the method documentation](#available-resources-and-operations) to see if the error is applicable.
<!-- End Error Handling [errors] -->

## Lists: filters, sorts and pages

List operations take a free-form `filter` object, encoded as `filter[...]` query parameters:

```typescript
const orders = await ominity.commerce.orders.list({
  filter: {
    status: "paid",
    totalAmount: { gte: 100 },          // filter[totalAmount][gte]=100
    createdAt: "2026-11-01..2026-11-30",   // a range
    search: "northwind",                 // filter[search]: every word must match
  },
  sort: "-createdAt",
  include: "lines",
  limit: 50,                             // at most 250
});

console.log(orders.items, orders.count, orders.page, orders.totalPages, orders.hasNext);
```

- Filter and sort names are camelCase field names (`totalAmount`, `invoiceId`, `customerId`, `publishedAt`, ...).
  The old names (`filter[invoice]`, `sort=total`, `filter[category]`, snake_case spellings) still work on the public
  API as deprecated aliases. The per-endpoint list is in the API's query definitions documentation (§15).
- An unknown filter, sort or include, an operator that is not allowed or a limit above 250 throws `ErrorResponse`
  with `queryErrors` (with `allowed` and `suggestion`).
- Page sizes differ per endpoint (20, 25 or 250 by default), and some lists are returned whole unless you pass
  `limit`. `hasNext`, `page` and `totalPages` follow the API's `next`, `previous` and `last` links.

## GraphQL and workflow runs

```typescript
// Needs an API key. Field errors come back next to the data.
const result = await ominity.graphql.query<{ orders: { nodes: Array<{ id: number; number: string }> } }>({
  query: "query($first: Int) { orders(where: {status: {in: [\"open\"]}}, first: $first) { nodes { id number } } }",
  variables: { first: 10 },
});
console.log(result.data?.orders.nodes, result.errors);

// Needs an admin API key with `automation.workflows.run`.
const run = await ominity.workflows.runs.start(
  { workflow: "order-sync", input: { orderId: 12 } },
  { headers: { "Idempotency-Key": "order-12-sync" } },
);
```

## Migrating to 1.13 (API changes of 2026-11)

Most changes are additive. Check these when you upgrade:

- **Admin keys.** The operations in [Which credential an operation needs](#which-credential-an-operation-needs)
  answer 401/403 with a channel key or a user token. Create an admin key with the scopes listed.
- **Errors.** Every operation now throws `ErrorResponse` for a 4xx JSON answer. The operations of carts and cart
  items, orders, products, product groups, categories, currencies, reviews, shipping methods and zones,
  subscription intervals, VAT validations, invoice and payment reads, CMS pages, components, content types, layouts,
  menus and content, countries, payment methods and social providers used to throw `OminityDefaultError` there:
  catch `ErrorResponse` instead, or their common base class `OminityError`.
  A 400 on a list carries `queryErrors`; before this release such a 400 surfaced as `ResponseValidationError`.
- **`me.get()` with an API key** returns the key (`resource: "api_key"`, `kind`, `description`, `channelId`,
  `scopes`, `lastUsedAt`); the API used to answer `resource: "admin"` with empty fields. The `ApiKey` type's fields
  are no longer optional.
- **Invitation filters.** `commerce.customerUserInvitations.list()` filters by `filter.roleId`. The old `filter.role`
  was never accepted by the API (it answered 400); it is deprecated and now sent as `roleId`.
- **Customer orders.** `commerce.customerOrders.cancel()` cancels a draft or unpaid order and returns it. `delete()`
  still works but is deprecated, and now resolves to the cancelled order (it expected an empty 204 the API never
  sent).
- **New operations.** `commerce.invoices.create` / `update` (draft invoices; `issue`, `send`),
  `commerce.orders.update` (details, addresses, status, `silent`), `commerce.customerSubscriptions.create`,
  `cms.pages.getComponent` / `getComponentField`, `graphql.query`, `workflows.runs.start`. Their inputs are typed
  (`CreateInvoiceInput`, `UpdateOrderInput`, `CreateCustomerSubscriptionInput`).
- **Phone numbers.** A user has a `phone` (international format, E.164) and `phoneVerifiedAt`. Set it with
  `users.update({ id, body: { phone: "+32470123456" } })` (`null` removes it; a changed number is unverified), text a
  code with `users.phone.sendVerification({ id, ipAddress })` and confirm it with `users.phone.verify({ id, code })`,
  which returns the user with `phoneVerifiedAt` set. Both answer 422 with the reason (no number, already verified,
  texts unavailable, sent too recently, wrong or expired code).
- **`resource` names.** The SDK returns the API's names: `cart_item` (was typed `cartitem`),
  `social_provider_user`, `social_provider_link`, `payment_method_issuer`. Responses with the old spellings are
  still accepted. Module records (blog, bookings, forms, knowledgebase) carry full names such as `blog_post`,
  `bookings_event`, `form_submission`; content entries carry their content type's resource key.
- **Corrected types** (the API already returned these, so parsing failed before): shipping methods, zones and
  classes have UUID `id`s (`string`), as do `Order.shippingMethodId` and the shipping method's `zoneId`, `classId`
  and `deliveryTimeId`; `Invoice.number` and `Invoice.email` can be `null` (drafts); `SocialProvider.icon` and
  `Channel.typeId` can be `null`; `Page`, `Menu` and `ProductGroup` now describe the fields the API returns (the
  old fields stay as deprecated optional properties); `cms.components.listFields` reads `_embedded.componentFields`.
- **CMS list filters.** `cms.pages.list({ filterSlug, filterPublished })` and `cms.components.list({ filterId,
  filterSlug, filterName })` sent no filter before (the values were dropped); they do now. These lists, and
  `cms.contentTypes.list`, also take a free-form `filter`.
- **Bookings.** Updating a booking is a move now (`PATCH /modules/bookings/{booking}`, admin key, `eventOccurrenceId`
  required, optional `resetParticipants`, `notify`, `ignoreCapacity`). Sending `customerId`, `status`,
  `customFields` or `eventOccurenceId` is a 422. Upgrade the bookings module package accordingly.

<!-- Start Server Selection [server] -->
## Server URL Per-Client

Each tenant runs on its own domain, so `serverURL` is required when initializing the SDK client instance. The SDK appends the API version (default `"v1"`) to this base URL. For example:
```typescript
import { Ominity } from "@ominity/api-typescript/legacy";

const ominity = new Ominity({
  serverURL: "https://tenant-a.ominity.com/api",
  security: {
    apiKey: process.env["OMINITY_API_KEY"] ?? "",
    oAuth: process.env["OMINITY_OAUTH_TOKEN"] ?? "",
  },
  language: "en",
  channelId: "web",
});

async function run() {
  console.log(ominity);
}

run();

```
<!-- End Server Selection [server] -->

<!-- Start Custom HTTP Client [http-client] -->
## Custom HTTP Client

The TypeScript SDK makes API calls using an `HTTPClient` that wraps the native
[Fetch API](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API). This
client is a thin wrapper around `fetch` and provides the ability to attach hooks
around the request lifecycle that can be used to modify the request or handle
errors and response.

The `HTTPClient` constructor takes an optional `fetcher` argument that can be
used to integrate a third-party HTTP client or when writing tests to mock out
the HTTP client and feed in fixtures.

The following example shows how to use the `"beforeRequest"` hook to to add a
custom header and a timeout to requests and how to use the `"requestError"` hook
to log errors:

```typescript
import { Ominity } from "@ominity/api-typescript/legacy";
import { HTTPClient } from "@ominity/api-typescript/legacy";

const httpClient = new HTTPClient({
  // fetcher takes a function that has the same signature as native `fetch`.
  fetcher: (request) => {
    return fetch(request);
  }
});

httpClient.addHook("beforeRequest", (request) => {
  const nextRequest = new Request(request, {
    signal: request.signal || AbortSignal.timeout(5000)
  });

  nextRequest.headers.set("x-custom-header", "custom value");

  return nextRequest;
});

httpClient.addHook("requestError", (error, request) => {
  console.group("Request Error");
  console.log("Reason:", `${error}`);
  console.log("Endpoint:", `${request.method} ${request.url}`);
  console.groupEnd();
});

const sdk = new Ominity({
  serverURL: "https://tenant-a.ominity.com/api",
  security: { apiKey: process.env["OMINITY_API_KEY"] ?? "" },
  httpClient: httpClient,
});
```
<!-- End Custom HTTP Client [http-client] -->

<!-- Start Debugging [debug] -->
## Debugging

You can setup your SDK to emit debug logs for SDK requests and responses.

You can pass a logger that matches `console`'s interface as an SDK option.

> [!WARNING]
> Beware that debug logging will reveal secrets, like API tokens in headers, in log messages printed to a console or files. It's recommended to use this feature only during local development and not in production.

```typescript
import { Ominity } from "@ominity/api-typescript/legacy";

const sdk = new Ominity({
  serverURL: "https://tenant-a.ominity.com/api",
  security: { apiKey: process.env["OMINITY_API_KEY"] ?? "" },
  debugLogger: console,
});
```

You can also enable a default debug logger by setting an environment variable `OMINITY_DEBUG` to true.
<!-- End Debugging [debug] -->

# Development

## Maturity

This SDK is in beta, and there may be breaking changes between versions without a major version update. Therefore, we recommend pinning usage
to a specific package version. This way, you can install the same version each time without breaking changes unless you are intentionally
looking for the latest version.

## Contributions

While we value open-source contributions to this SDK, it is still under active development.
We look forward to hearing your feedback. Feel free to open a PR or an issue with a proof of concept and we'll do our best to include it in a future release.
