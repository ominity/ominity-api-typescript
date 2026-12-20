import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { AdminClient, OminityApiError, OminityConfigurationError } from "../dist/esm/admin/index.js";
import * as moduleKit from "../dist/esm/module-kit/index.js";

test("AdminClient sends the admin key as bearer to /api/admin/v1/whoami", async () => {
  const seen = [];
  const admin = new AdminClient({
    baseUrl: "https://shop.example.test",
    key: "admin-key",
    fetcher: async (request) => {
      seen.push(request);
      return new Response(JSON.stringify({ resource: "api_key", id: 4, kind: "admin", scopes: ["commerce.orders.view"] }), { status: 200, headers: { "content-type": "application/hal+json" } });
    },
  });
  const me = await admin.whoami();
  assert.equal(new URL(seen[0].url).pathname, "/api/admin/v1/whoami");
  assert.equal(seen[0].headers.get("authorization"), "Bearer admin-key");
  assert.equal(seen[0].headers.get("ominity-key"), null);
  assert.equal(seen[0].headers.get("idempotency-key"), null);
  assert.deepEqual(me.scopes, ["commerce.orders.view"]);
});

test("AdminClient reads records of a type and runs GraphQL", async () => {
  const seen = [];
  const admin = new AdminClient({
    baseUrl: "https://shop.example.test",
    key: "admin-key",
    fetcher: async (request) => {
      seen.push(request);
      const path = new URL(request.url).pathname;
      const body = path.endsWith("/graphql")
        ? { data: { products: { nodes: [{ id: 7 }] } } }
        : path.endsWith("/7")
          ? { resource: "product", id: 7, sku: "NW-7" }
          : { _embedded: { products: [{ resource: "product", id: 7, sku: "NW-7" }] }, count: 1, _links: { self: { href: request.url } } };
      return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": path.endsWith("/graphql") ? "application/json" : "application/hal+json" } });
    },
  });

  const page = await admin.records("commerce/products").list({ filter: { sku: "NW-7" }, limit: 5 });
  assert.equal(new URL(seen[0].url).pathname, "/api/admin/v1/commerce/products");
  assert.equal(new URL(seen[0].url).searchParams.get("filter[sku]"), "NW-7");
  assert.equal(page.items[0].sku, "NW-7");

  const product = await admin.records("commerce/products").get(7, { include: "offers" });
  assert.equal(new URL(seen[1].url).pathname, "/api/admin/v1/commerce/products/7");
  assert.equal(new URL(seen[1].url).searchParams.get("include"), "offers");
  assert.equal(product.sku, "NW-7");

  const result = await admin.graphql({ query: "{ products { nodes { id } } }" });
  assert.equal(seen[2].method, "POST");
  assert.equal(result.data.products.nodes[0].id, 7);
});

test("AdminClient writes invoices with If-Match and an idempotency key and reads the execution", async () => {
  const seen = [];
  const admin = new AdminClient({
    baseUrl: "https://shop.example.test",
    key: "admin-key",
    fetcher: async (request) => {
      seen.push({ request, body: request.method === "GET" ? null : await request.text() });
      const path = new URL(request.url).pathname;
      if (path.endsWith("/pdf")) {
        return new Response(new Uint8Array([37, 80, 68, 70]), { status: 200, headers: { "content-type": "application/pdf" } });
      }
      if (path.endsWith("/issue")) {
        return new Response(JSON.stringify({ status: 422, code: "invoice.not_draft", title: "Unprocessable Entity", detail: "Validation failed for the request", errors: { invoice: ["Only draft invoices can be issued."] } }), { status: 422, headers: { "content-type": "application/problem+json", "x-execution-id": "exec-2" } });
      }
      return new Response(JSON.stringify({ resource: "invoice", id: 42, status: "unpaid", paymentId: 9 }), { status: 200, headers: { "content-type": "application/hal+json", "x-execution-id": "exec-1" } });
    },
  });

  const paid = await admin.invoices.recordPayment(42, { amount: 50, reference: "NW-1" }, { ifMatch: "\"abc\"", idempotencyKey: "nw-pay-1" });
  assert.equal(seen[0].request.method, "POST");
  assert.equal(new URL(seen[0].request.url).pathname, "/api/admin/v1/commerce/invoices/42/payments");
  assert.equal(seen[0].request.headers.get("if-match"), "\"abc\"");
  assert.equal(seen[0].request.headers.get("idempotency-key"), "nw-pay-1");
  assert.deepEqual(JSON.parse(seen[0].body), { amount: 50, reference: "NW-1" });
  assert.equal(paid.paymentId, 9);
  assert.equal(paid.$meta.executionId, "exec-1");

  await admin.orders.removeLine(7, 3);
  assert.equal(seen[1].request.method, "DELETE");
  assert.equal(new URL(seen[1].request.url).pathname, "/api/admin/v1/commerce/orders/7/lines/3");

  await assert.rejects(admin.invoices.issue(42), (error) => error.code === "invoice.not_draft" && error.status === 422);

  const pdf = await admin.creditNotes.pdf(5, { rendition: "original" });
  assert.equal(new URL(seen[3].request.url).pathname, "/api/admin/v1/commerce/credit-notes/5/pdf");
  assert.equal(new URL(seen[3].request.url).searchParams.get("rendition"), "original");
  assert.ok(pdf);
});

test("AdminClient errors are OminityApiError", async () => {
  const admin = new AdminClient({
    baseUrl: "https://shop.example.test",
    key: "bad",
    retries: false,
    fetcher: async () => new Response(JSON.stringify({ status: 401, code: "invalid_api_key", title: "Unauthorized", detail: "Invalid API key." }), { status: 401, headers: { "content-type": "application/hal+json" } }),
  });
  await assert.rejects(admin.whoami(), (error) => error instanceof OminityApiError && error.code === "invalid_api_key");
});

test("AdminClient refuses to run in a browser", () => {
  globalThis.window = {};
  globalThis.document = {};
  try {
    assert.throws(() => new AdminClient({ baseUrl: "https://shop.example.test", key: "k" }), OminityConfigurationError);
    assert.ok(new AdminClient({ baseUrl: "https://shop.example.test", key: "k", dangerouslyAllowInBrowser: true }));
  } finally {
    delete globalThis.window;
    delete globalThis.document;
  }
});

test("the root import has no runtime exports (types only), in ESM and CommonJS", async () => {
  const root = await import("../dist/esm/index.js");
  assert.deepEqual(Object.keys(root), []);
  const require = createRequire(import.meta.url);
  assert.deepEqual(Object.keys(require("../dist/commonjs/index.js")), []);
});

test("the subpaths load in CommonJS too", () => {
  const require = createRequire(import.meta.url);
  assert.equal(typeof require("../dist/commonjs/channel/index.js").ChannelClient, "function");
  assert.equal(typeof require("../dist/commonjs/admin/index.js").AdminClient, "function");
  assert.equal(typeof require("../dist/commonjs/ingest/index.js").IngestClient, "function");
  assert.equal(typeof require("../dist/commonjs/legacy/index.js").Ominity, "function");
  assert.equal(typeof require("../dist/commonjs/module-kit/index.js").path, "function");
});

test("the module kit exposes the path helper, Page and the error class", () => {
  assert.equal(moduleKit.path`forms/${"a b"}/submissions`, "forms/a%20b/submissions");
  assert.equal(moduleKit.encodeQuery({ filter: { status: ["a", "b"] }, page: 2 }), "filter%5Bstatus%5D=a%2Cb&page=2");
  assert.equal(typeof moduleKit.Page, "function");
  assert.equal(moduleKit.OminityApiError, OminityApiError);
  assert.equal(moduleKit.MODULE_KIT_VERSION, 1);
});
