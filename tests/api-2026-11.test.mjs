import assert from "node:assert/strict";
import test from "node:test";
import * as api from "../dist/esm/legacy/index.js";
import { ErrorResponse } from "../dist/esm/models/errors/index.js";
import {
  buildPaginated,
  CartItem$inboundSchema,
  Invoice$inboundSchema,
  Page$inboundSchema,
  ProductGroup$inboundSchema,
  ShippingMethod$inboundSchema,
  ShippingZone$inboundSchema,
} from "../dist/esm/models/index.js";
import { SocialProviderUser$inboundSchema } from "../dist/esm/models/settings/social-provider-user.js";

const noRetries = { retries: { strategy: "none" } };
const hal = { "content-type": "application/hal+json" };
const json = { "content-type": "application/json" };
const docs = { documentation: { href: "https://docs.ominity.com/overview/handling-errors", type: "text/html" } };

function sdkReturning(...responses) {
  const seen = [];
  const sdk = new api.Ominity({
    serverURL: "https://example.test/api/v1",
    httpClient: new api.HTTPClient({
      fetcher: async (request) => {
        seen.push({ method: request.method, url: request.url, body: await request.clone().text() });
        return responses.shift();
      },
    }),
  });
  return { sdk, seen };
}

function orderPayload(overrides = {}) {
  const address = { firstName: "Ann", lastName: "Peeters", street: "Meir", number: "1", additional: "", postalCode: "2000", city: "Antwerpen", region: "", country: "BE" };
  const eur = (value) => ({ value, currency: "EUR" });
  return {
    resource: "order", id: 12, customerId: 7, cartId: null, channelId: 1, languageId: null, number: "ORD-00012",
    invoiceId: null, status: "cancelled", companyName: "Northwind Supplies BV", companyVat: "BE0123456749",
    billingAddress: address, shippingAddress: address, subtotalAmount: eur("10.00"),
    shipping: { shippingAmount: eur("0.00"), discountAmount: eur("0.00"), vatAmount: eur("0.00"), totalAmount: eur("0.00") },
    discountAmount: eur("0.00"), vatAmount: eur("2.10"), totalAmount: eur("12.10"), promotionCodes: [],
    shippingMethodId: "01a21ab7-a570-7169-9d31-6d5c9598ffc2", isTaxExempt: false, notes: "",
    updatedAt: "2026-11-27T00:00:00Z", createdAt: "2026-11-27T00:00:00Z",
    ...overrides,
  };
}

test("a 400 on a list exposes every query parameter problem as queryErrors", async () => {
  const { sdk, seen } = sdkReturning(new Response(JSON.stringify({
    status: 400,
    title: "Bad Request",
    detail: "The query is not valid.",
    errors: [
      { parameter: "filter[total]", code: "unknown_filter", message: "Unknown filter `total`.", allowed: ["totalAmount", "status"], suggestion: "totalAmount" },
      { parameter: "limit", code: "limit_exceeded", message: "The maximum allowed limit is 250." },
    ],
    _links: docs,
  }), { status: 400, headers: json }));

  // Orders used to answer 4xx as OminityDefaultError; every operation now answers ErrorResponse.
  await assert.rejects(
    sdk.commerce.orders.list({ filter: { total: { gte: 10 } } }, noRetries),
    (error) => error instanceof ErrorResponse
      && error.status === 400
      && error.queryErrors?.length === 2
      && error.queryErrors[0].suggestion === "totalAmount"
      && error.queryErrors[0].allowed?.includes("totalAmount")
      && error.queryErrors[1].code === "limit_exceeded"
      && error.fields === undefined,
  );
  assert.match(decodeURIComponent(seen[0].url), /filter\[total\]\[gte\]=10/);
});

test("operations that already used ErrorResponse no longer fail validation on a query error", async () => {
  const { sdk } = sdkReturning(new Response(JSON.stringify({
    status: 400, title: "Bad Request", detail: "The query is not valid.",
    errors: [{ parameter: "sort", code: "unknown_sort", message: "Unknown sort `total`.", suggestion: "totalAmount" }],
    _links: docs,
  }), { status: 400, headers: json }));

  await assert.rejects(
    sdk.commerce.customerOrders.list({ customerId: 7, sort: "total" }, noRetries),
    (error) => error instanceof ErrorResponse && error.queryErrors?.[0].parameter === "sort",
  );
});

test("a 422 keeps its messages per field", async () => {
  const { sdk } = sdkReturning(new Response(JSON.stringify({
    status: 422, title: "Unprocessable Entity", detail: "Validation failed for the request",
    errors: { lines: ["Add at least one line."] }, _links: docs,
  }), { status: 422, headers: json }));

  await assert.rejects(
    sdk.commerce.invoices.create({ data: { billingAddress: { firstName: "Ann", lastName: "Peeters", street: "Meir", number: "1", postalCode: "2000", city: "Antwerpen", country: "BE" }, lines: [] } }, noRetries),
    (error) => error instanceof ErrorResponse && error.fields?.lines?.[0] === "Add at least one line." && error.queryErrors === undefined,
  );
});

test("GraphQL sends the document and returns data and errors; a refused request throws", async () => {
  const { sdk, seen } = sdkReturning(
    new Response(JSON.stringify({ data: { orders: { nodes: [{ id: 12 }] } }, errors: [{ message: "Field failed", path: ["orders", "nodes", 0, "number"] }] }), { status: 200, headers: json }),
    new Response(JSON.stringify({ errors: [{ message: "GraphQL needs an API key; user access tokens cannot use it." }] }), { status: 403, headers: json }),
  );

  const result = await sdk.graphql.query({ query: "query Orders($first: Int) { orders(first: $first) { nodes { id } } }", variables: { first: 1 } }, noRetries);
  assert.equal(seen[0].method, "POST");
  assert.equal(new URL(seen[0].url).pathname, "/api/v1/graphql");
  assert.deepEqual(JSON.parse(seen[0].body), { query: "query Orders($first: Int) { orders(first: $first) { nodes { id } } }", variables: { first: 1 } });
  assert.equal(result.data.orders.nodes[0].id, 12);
  assert.equal(result.errors[0].message, "Field failed");

  await assert.rejects(
    sdk.graphql.query({ query: "{ orders { nodes { id } } }" }, noRetries),
    (error) => error instanceof ErrorResponse && error.status === 403 && /needs an API key/.test(error.detail),
  );
});

test("a workflow run is started with its input and answers what the workflow returns", async () => {
  const { sdk, seen } = sdkReturning(
    new Response(JSON.stringify({ started: true, id: "9b1f0c2e-0000-4000-8000-000000000001", status: "running" }), { status: 202, headers: json }),
    new Response(JSON.stringify({ status: 429, title: "Too many requests", detail: "This workflow was started too often; try again in a minute." }), { status: 429, headers: json }),
  );

  const run = await sdk.workflows.runs.start({ workflow: "order-sync", input: { orderId: 12 } }, noRetries);
  assert.equal(new URL(seen[0].url).pathname, "/api/v1/workflows/order-sync/runs");
  assert.deepEqual(JSON.parse(seen[0].body), { input: { orderId: 12 } });
  assert.equal(run.started, true);

  // Workflow errors have no `_links`: still an ErrorResponse.
  await assert.rejects(
    sdk.workflows.runs.start({ workflow: "order-sync" }, noRetries),
    (error) => error instanceof ErrorResponse && error.status === 429 && error.links.documentation.href.startsWith("https://docs.ominity.com"),
  );
});

test("cancelling a customer order returns the cancelled order; delete is a deprecated alias", async () => {
  const { sdk, seen } = sdkReturning(
    new Response(JSON.stringify(orderPayload()), { status: 200, headers: hal }),
    new Response(JSON.stringify(orderPayload()), { status: 200, headers: hal }),
  );

  const cancelled = await sdk.commerce.customerOrders.cancel({ customerId: 7, id: 12 }, noRetries);
  assert.equal(seen[0].method, "DELETE");
  assert.equal(new URL(seen[0].url).pathname, "/api/v1/commerce/customers/7/orders/12");
  assert.equal(cancelled.status, "cancelled");
  assert.equal(cancelled.shippingMethodId, "01a21ab7-a570-7169-9d31-6d5c9598ffc2");

  const viaDelete = await sdk.commerce.customerOrders.delete({ customerId: 7, id: 12 }, noRetries);
  assert.equal(viaDelete.id, 12);
});

test("an order is updated with status and silent; a draft invoice is created with its lines", async () => {
  const draftInvoice = {
    resource: "invoice", id: 31, customerId: null, number: null, status: "draft", email: null, companyName: "Northwind Supplies BV",
    companyVat: "BE0123456749",
    billingAddress: { firstName: "Ann", lastName: "Peeters", street: "Meir", number: "1", additional: "", postalCode: "2000", city: "Antwerpen", region: "", country: "BE" },
    subtotalAmount: { value: "200.00", currency: "EUR" }, discountAmount: { value: "0.00", currency: "EUR" },
    vatAmount: { value: "42.00", currency: "EUR" }, totalAmount: { value: "242.00", currency: "EUR" }, amountPaid: { value: "0.00", currency: "EUR" },
    lines: [{
      resource: "invoice_line", id: 5, invoiceId: 31, title: "Consulting", description: null, quantity: 2,
      unitPrice: { value: "100.00", currency: "EUR" }, discountAmount: { value: "0.00", currency: "EUR" },
      vatAmount: { value: "42.00", currency: "EUR" }, totalAmount: { value: "242.00", currency: "EUR" }, vatRate: "21.00",
      updatedAt: "2026-11-27T00:00:00Z", createdAt: "2026-11-27T00:00:00Z",
    }],
    isTaxExempt: false, notes: "", invoicedAt: null, dueAt: null, paidAt: null,
    updatedAt: "2026-11-27T00:00:00Z", createdAt: "2026-11-27T00:00:00Z",
  };
  const { sdk, seen } = sdkReturning(
    new Response(JSON.stringify(orderPayload({ status: "shipped" })), { status: 200, headers: hal }),
    new Response(JSON.stringify(draftInvoice), { status: 201, headers: hal }),
  );

  await sdk.commerce.orders.update("12", { status: "shipped", silent: true }, noRetries);
  assert.equal(seen[0].method, "PATCH");
  assert.equal(new URL(seen[0].url).pathname, "/api/v1/commerce/orders/12");
  assert.deepEqual(JSON.parse(seen[0].body), { status: "shipped", silent: true });

  const invoice = await sdk.commerce.invoices.create({ data: {
    companyName: "Northwind Supplies BV",
    billingAddress: { firstName: "Ann", lastName: "Peeters", street: "Meir", number: "1", postalCode: "2000", city: "Antwerpen", country: "BE" },
    lines: [{ title: "Consulting", quantity: 2, unitAmount: 100, taxGroupId: 1 }],
  } }, noRetries);
  assert.equal(JSON.parse(seen[1].body).lines[0].unitAmount, 100);
  assert.equal(invoice.number, null);
  assert.equal(invoice.lines?.[0].vatRate, "21.00");
});

test("pagination follows the API's links when the page size is the endpoint default", () => {
  const items = Array.from({ length: 25 }, (_, i) => i);
  const page = buildPaginated(items, 60, {
    self: { href: "https://example.test/api/v1/modules/forms/submissions" },
    first: { href: "https://example.test/api/v1/modules/forms/submissions?page=1&" },
    last: { href: "https://example.test/api/v1/modules/forms/submissions?page=3&" },
    previous: null,
    next: { href: "https://example.test/api/v1/modules/forms/submissions?page=2&" },
  });
  assert.equal(page.page, 1);
  assert.equal(page.limit, 25);
  assert.equal(page.totalPages, 3);
  assert.equal(page.hasNext, true);

  const last = buildPaginated(items.slice(0, 10), 60, {
    self: { href: "https://example.test/api/v1/modules/forms/submissions?page=3" },
    first: { href: "https://example.test/api/v1/modules/forms/submissions?page=1&" },
    last: { href: "https://example.test/api/v1/modules/forms/submissions?page=3&" },
    previous: { href: "https://example.test/api/v1/modules/forms/submissions?page=2&" },
    next: null,
  });
  assert.equal(last.page, 3);
  assert.equal(last.totalPages, 3);
  assert.equal(last.hasNext, false);
  assert.equal(last.hasPrevious, true);
});

test("a list returned whole (no limit sent) is one page", () => {
  const items = Array.from({ length: 30 }, (_, i) => i);
  const page = buildPaginated(items, 30, { self: { href: "https://example.test/api/v1/commerce/customers/7/subscriptions" } });
  assert.equal(page.totalPages, 1);
  assert.equal(page.hasNext, false);
  assert.equal(page.limit, 30);
});

test("resource names: current names are parsed, and earlier spellings are normalized", () => {
  const base = {
    id: "item-1", cartId: "cart-1", productId: 6, productOfferId: 9, quantity: 1,
    unitAmount: { value: "19.99", currency: "EUR" }, discountAmount: { value: "0.00", currency: "EUR" },
    taxAmount: { value: "3.47", currency: "EUR" }, totalAmount: { value: 19.99, currency: "EUR" },
    isShippingRequired: true, updatedAt: "2026-11-27T00:00:00Z", createdAt: "2026-11-27T00:00:00Z",
  };
  assert.equal(CartItem$inboundSchema.parse({ resource: "cart_item", ...base }).resource, "cart_item");
  assert.equal(CartItem$inboundSchema.parse({ resource: "cartitem", ...base }).resource, "cart_item");
  // Numeric amounts (uncast columns) are returned as strings.
  assert.equal(CartItem$inboundSchema.parse({ resource: "cart_item", ...base }).totalAmount.value, "19.99");

  const user = SocialProviderUser$inboundSchema.parse({
    resource: "social_provider_user", id: 1, providerId: 2, userId: 3, updatedAt: "2026-11-27T00:00:00Z", createdAt: "2026-11-27T00:00:00Z",
  });
  assert.equal(user.resource, "social_provider_user");
});

test("shipping records have UUIDs; a zone without countries has no regions", () => {
  const method = ShippingMethod$inboundSchema.parse({
    resource: "shipping_method", id: "0199a1b2-0000-7000-8000-000000000001", zoneId: "0199a1b2-0000-7000-8000-000000000002",
    classId: null, deliveryTimeId: "0199a1b2-0000-7000-8000-000000000003", name: "Courier", description: null, isEnabled: true,
    updatedAt: "2026-11-27T00:00:00Z", createdAt: "2026-11-27T00:00:00Z",
  });
  assert.equal(method.zoneId, "0199a1b2-0000-7000-8000-000000000002");

  const zone = ShippingZone$inboundSchema.parse({
    resource: "shipping_zone", id: "0199a1b2-0000-7000-8000-000000000002", name: "Benelux", regions: [], order: 1,
    isActive: true, isDefault: false, updatedAt: "2026-11-27T00:00:00Z", createdAt: "2026-11-27T00:00:00Z",
  });
  assert.deepEqual(zone.regions, {});
});

test("pages and product groups parse what the API returns", () => {
  const page = Page$inboundSchema.parse({
    resource: "page", id: 3, name: "About us", status: "published", slug: "about-us",
    meta: { title: "About us", description: null, keywords: null, schema: null, og: { title: null, description: null, image: null } },
    routes: { en: { resource: "route", name: "page", locale: "en", parameters: { id: 3, slug: "about-us" } } },
    layoutId: 1, isCached: false, publishedAt: "2026-11-01T00:00:00+00:00",
    updatedAt: "2026-11-27T00:00:00Z", createdAt: "2026-11-27T00:00:00Z",
    _embedded: { tags: [{ resource: "tag", id: 1, label: "Company", color: "#000000", updatedAt: "2026-11-27T00:00:00Z", createdAt: "2026-11-27T00:00:00Z" }] },
  });
  assert.equal(page.routes.en.parameters.slug, "about-us");
  assert.equal(page.tags?.[0].label, "Company");

  const group = ProductGroup$inboundSchema.parse({
    resource: "product_group", id: 4, label: "Colour", type: "color", order: 1, isReviewsGrouped: 1,
    products: { 1: { resource: "product_group_product", label: "Red", productId: 8, route: null, order: 1, color: "#ff0000" } },
    updatedAt: "2026-11-27T00:00:00Z", createdAt: "2026-11-27T00:00:00Z",
  });
  assert.equal(group.isReviewsGrouped, true);
  assert.equal(group.products?.[0].productId, 8);
});

test("a draft invoice has no number yet", () => {
  const invoice = Invoice$inboundSchema.parse({
    resource: "invoice", id: 31, customerId: null, number: null, status: "draft", email: null, companyName: null, companyVat: null,
    billingAddress: { firstName: "", lastName: "", street: "", number: "", additional: "", postalCode: "", city: "", region: "", country: "BE" },
    subtotalAmount: { value: "0.00", currency: "EUR" }, discountAmount: { value: "0.00", currency: "EUR" },
    vatAmount: { value: "0.00", currency: "EUR" }, totalAmount: { value: "0.00", currency: "EUR" }, amountPaid: { value: "0.00", currency: "EUR" },
    isTaxExempt: false, notes: "", invoicedAt: null, dueAt: null, paidAt: null,
    updatedAt: "2026-11-27T00:00:00Z", createdAt: "2026-11-27T00:00:00Z",
  });
  assert.equal(invoice.number, null);
});

test("CMS lists send their dedicated filters and any other filter", async () => {
  const emptyPages = () => new Response(JSON.stringify({ _embedded: { pages: [] }, count: 0, _links: { self: { href: "https://example.test" } } }), { status: 200, headers: hal });
  const { sdk, seen } = sdkReturning(
    emptyPages(),
    new Response(JSON.stringify({ _embedded: { componentFields: [{
      resource: "component_field", id: 115, name: "CSS class", description: "Extra CSS classes.", type: "text", variant: "short", defaultValue: null,
      isTranslatable: false, validation: { regex: null, required: false, min: null, max: 100 }, updatedAt: "2026-11-27T00:00:00Z", createdAt: "2026-11-27T00:00:00Z",
    }] }, count: 1, _links: { self: { href: "https://example.test" } } }), { status: 200, headers: hal }),
  );

  await sdk.cms.pages.list({ filterSlug: "about-us", filter: { search: "about", publishedAt: { gte: "2026-01-01" } }, sort: "-publishedAt" }, noRetries);
  const query = decodeURIComponent(new URL(seen[0].url).search);
  assert.match(query, /filter\[slug\]=about-us/);
  assert.match(query, /filter\[search\]=about/);
  assert.match(query, /filter\[publishedAt\]\[gte\]=2026-01-01/);
  assert.match(query, /sort=-publishedAt/);

  const fields = await sdk.cms.components.listFields({ componentId: 1 }, noRetries);
  assert.equal(fields.items[0].id, 115);
});

test("invitation lists filter by roleId, and the deprecated role filter is sent as roleId", async () => {
  const empty = () => new Response(JSON.stringify({
    _embedded: { customer_user_invitations: [] },
    count: 0,
    _links: { self: { href: "https://example.test/api/v1/commerce/customers/7/users/invitations" } },
  }), { status: 200, headers: hal });
  const { sdk, seen } = sdkReturning(empty(), empty());

  await sdk.commerce.customerUserInvitations.list({ customerId: 7, filter: { roleId: 3 } }, noRetries);
  await sdk.commerce.customerUserInvitations.list({ customerId: 7, filter: { role: 4, email: "ann@example.com" } }, noRetries);

  const queries = seen.map(({ url }) => decodeURIComponent(new URL(url).search));
  assert.match(queries[0], /filter\[roleId\]=3/);
  assert.match(queries[1], /filter\[roleId\]=4/);
  assert.match(queries[1], /filter\[email\]=ann@example\.com/);
  assert.doesNotMatch(queries.join(" "), /filter\[role\]=/);
});

test("me returns the API key a key-only request authenticates with", async () => {
  const { sdk } = sdkReturning(new Response(JSON.stringify({
    resource: "api_key",
    id: 12,
    kind: "admin",
    description: "ERP sync",
    channelId: null,
    scopes: ["commerce.orders.view"],
    lastUsedAt: "2026-11-27T09:00:00+00:00",
    updatedAt: "2026-11-01T00:00:00+00:00",
    createdAt: "2026-11-01T00:00:00+00:00",
    _links: { self: { href: "https://example.test/api/v1/me", type: "application/hal+json" } },
  }), { status: 200, headers: hal }));

  const me = await sdk.me.get(noRetries);

  assert.equal(me.resource, "api_key");
  assert.equal(me.kind, "admin");
  assert.deepEqual(me.scopes, ["commerce.orders.view"]);
  assert.equal(me.channelId, null);
  assert.equal(me.links.self.href, "https://example.test/api/v1/me");
});
