import assert from "node:assert/strict";
import test from "node:test";
import * as api from "../dist/esm/legacy/index.js";
import { ErrorResponse } from "../dist/esm/models/errors/index.js";

const noRetries = { retries: { strategy: "none" } };

function sdkReturning(response) {
  return new api.Ominity({
    serverURL: "https://example.test/api/v1",
    httpClient: new api.HTTPClient({ fetcher: async () => response }),
  });
}

// The API answers every error as application/hal+json; operations that declared their error matcher with
// `ctype: "application/json"` used to let those fall through to the generic OminityDefaultError.
test("a hal+json error on an operation with an application/json error matcher is an ErrorResponse", async () => {
  const sdk = sdkReturning(new Response(JSON.stringify({
    status: 401,
    code: "unauthenticated",
    title: "Unauthorized",
    detail: "Could not authenticate request",
    _links: { documentation: { href: "https://docs.ominity.com/overview/handling-errors", type: "text/html" } },
  }), { status: 401, headers: { "content-type": "application/hal+json" } }));

  await assert.rejects(
    sdk.me.get(noRetries),
    (error) => error instanceof ErrorResponse && error.status === 401 && error.detail === "Could not authenticate request",
  );
});
