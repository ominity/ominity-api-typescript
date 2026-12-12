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
