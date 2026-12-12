import assert from "node:assert/strict";
import test from "node:test";
import * as api from "../dist/esm/legacy/index.js";
import { ErrorResponse } from "../dist/esm/models/errors/index.js";
import { CartItem$inboundSchema, Product$inboundSchema, Subscription$inboundSchema } from "../dist/esm/models/index.js";

const noRetries = { retries: { strategy: "none" } };

const operationCases = [
  ["customersList", {}, "GET", "/commerce/customers"],
  ["customersGet", { id: 1 }, "GET", "/commerce/customers/1"],
  ["customersCreate", { data: { type: "private" } }, "POST", "/commerce/customers"],
  ["customersUpdate", { id: 1, data: { name: "Customer" } }, "PATCH", "/commerce/customers/1"],
  ["customerAddressesList", { customerId: 1 }, "GET", "/commerce/customers/1/addresses"],
  ["customerAddressesGet", { customerId: 1, id: 2 }, "GET", "/commerce/customers/1/addresses/2"],
  ["customerAddressesCreate", { customerId: 1, data: { street: "Main", number: "1", postalCode: "1000", city: "Brussels", country: "BE" } }, "POST", "/commerce/customers/1/addresses"],
  ["customerAddressesUpdate", { customerId: 1, id: 2, data: { city: "Ghent" } }, "PATCH", "/commerce/customers/1/addresses/2"],
  ["customerAddressesDelete", { customerId: 1, id: 2 }, "DELETE", "/commerce/customers/1/addresses/2"],
  ["customerGroupsList", { customerId: 1 }, "GET", "/commerce/customers/1/groups"],
  ["customerGroupsGet", { customerId: 1, id: 2 }, "GET", "/commerce/customers/1/groups/2"],
  ["customerMandatesList", { customerId: 1 }, "GET", "/commerce/customers/1/mandates"],
  ["customerMandatesGet", { customerId: 1, id: 2 }, "GET", "/commerce/customers/1/mandates/2"],
  ["customerMandatesCreate", { customerId: 1, data: {} }, "POST", "/commerce/customers/1/mandates"],
  ["customerMandatesUpdate", { customerId: 1, id: 2, data: {} }, "PATCH", "/commerce/customers/1/mandates/2"],
  ["customerMandatesDelete", { customerId: 1, id: 2 }, "DELETE", "/commerce/customers/1/mandates/2"],
  ["customerPaymentsList", { customerId: 1 }, "GET", "/commerce/customers/1/payments"],
  ["customerPaymentsGet", { customerId: 1, id: 2 }, "GET", "/commerce/customers/1/payments/2"],
  ["customerPaymentsCreate", { customerId: 1, data: { paymentmethodId: 3, redirectUrl: "https://example.test/return" } }, "POST", "/commerce/customers/1/payments"],
  ["customerPaymentsDelete", { customerId: 1, id: 2 }, "DELETE", "/commerce/customers/1/payments/2"],
  ["customerOrdersList", { customerId: 1 }, "GET", "/commerce/customers/1/orders"],
  ["customerOrdersGet", { customerId: 1, id: 2 }, "GET", "/commerce/customers/1/orders/2"],
  ["customerOrdersCreate", { customerId: 1, data: {} }, "POST", "/commerce/customers/1/orders"],
  ["customerOrdersUpdate", { customerId: 1, id: 2, data: {} }, "PATCH", "/commerce/customers/1/orders/2"],
  ["customerOrdersDelete", { customerId: 1, id: 2 }, "DELETE", "/commerce/customers/1/orders/2"],
  ["customerOrdersCancel", { customerId: 1, id: 2 }, "DELETE", "/commerce/customers/1/orders/2"],
  ["customerInvoicesList", { customerId: 1 }, "GET", "/commerce/customers/1/invoices"],
  ["customerInvoicesGet", { customerId: 1, id: 2 }, "GET", "/commerce/customers/1/invoices/2"],
  ["customerInvoicesDownloadPdf", { customerId: 1, id: 2 }, "GET", "/commerce/customers/1/invoices/2/pdf"],
  ["customerSubscriptionsList", { customerId: 1 }, "GET", "/commerce/customers/1/subscriptions"],
  ["customerSubscriptionsGet", { customerId: 1, id: 2 }, "GET", "/commerce/customers/1/subscriptions/2"],
  ["customerSubscriptionsCreate", { customerId: 1, data: {} }, "POST", "/commerce/customers/1/subscriptions"],
  ["customerSubscriptionsUpdate", { customerId: 1, id: 2, data: { paused: true } }, "PATCH", "/commerce/customers/1/subscriptions/2"],
  ["customerSubscriptionsDelete", { customerId: 1, id: 2 }, "DELETE", "/commerce/customers/1/subscriptions/2"],
  ["customerSubscriptionsRenew", { customerId: 1, id: 2 }, "POST", "/commerce/customers/1/subscriptions/2/renew"],
  ["customerSubscriptionsListTransitionProducts", { customerId: 1, subscriptionId: 2 }, "GET", "/commerce/customers/1/subscriptions/2/transition"],
  ["customerSubscriptionsGetTransitionProduct", { customerId: 1, subscriptionId: 2, productId: 3 }, "GET", "/commerce/customers/1/subscriptions/2/transition/3"],
  ["customerSubscriptionsListTransitions", { customerId: 1, subscriptionId: 2 }, "GET", "/commerce/customers/1/subscriptions/2/transitions"],
  ["customerSubscriptionsQuoteChange", { customerId: 1, subscriptionId: 2, data: { toOfferId: 12 } }, "POST", "/commerce/customers/1/subscriptions/2/changes/quote"],
  ["customerSubscriptionsConfirmChange", { customerId: 1, subscriptionId: 2, data: { quoteId: "change-id" } }, "POST", "/commerce/customers/1/subscriptions/2/changes"],
  ["customerSubscriptionsUpdateChange", { customerId: 1, subscriptionId: 2, changeId: "change-id", data: { promotionCodes: ["WELCOME10"] } }, "PATCH", "/commerce/customers/1/subscriptions/2/changes/change-id"],
  ["customerSubscriptionsCancelChange", { customerId: 1, subscriptionId: 2, changeId: "change-id" }, "DELETE", "/commerce/customers/1/subscriptions/2/changes/change-id"],
  ["customerSubscriptionsCancel", { customerId: 1, subscriptionId: 2 }, "POST", "/commerce/customers/1/subscriptions/2/cancellation"],
  ["customerSubscriptionsRevokeCancellation", { customerId: 1, subscriptionId: 2 }, "DELETE", "/commerce/customers/1/subscriptions/2/cancellation"],
  ["shippingClassesList", {}, "GET", "/commerce/shipping-classes"],
  ["shippingClassesGet", { id: 1 }, "GET", "/commerce/shipping-classes/1"],
  ["invoicesCreate", { data: { billingAddress: { firstName: "Ann", lastName: "Peeters", street: "Meir", number: "1", postalCode: "2000", city: "Antwerpen", country: "BE" }, lines: [{ title: "Consulting", quantity: 1, unitAmount: 100 }] } }, "POST", "/commerce/invoices"],
  ["invoicesUpdate", { id: 1, data: {} }, "PATCH", "/commerce/invoices/1"],
  ["invoicesDownloadPdf", { id: 1 }, "GET", "/commerce/invoices/1/pdf"],
  ["paymentsList", {}, "GET", "/commerce/payments"],
  ["paymentsCreate", { data: { paymentmethodId: 3, redirectUrl: "https://example.test/return" } }, "POST", "/commerce/payments"],
  ["orderPaymentsCreate", { orderId: "1", data: { paymentmethodId: 3, redirectUrl: "https://example.test/return" } }, "POST", "/commerce/orders/1/payments"],
  ["orderPaymentsGet", { orderId: "1", id: 2 }, "GET", "/commerce/orders/1/payments/2"],
  ["productsOfferGet", { productId: 1, id: 2 }, "GET", "/commerce/products/1/offers/2"],
  ["cartShippingMethodsList", { cartId: "cart-id" }, "GET", "/commerce/carts/cart-id/shipping-methods"],
  ["componentFieldsList", { componentId: 1 }, "GET", "/cms/components/1/fields"],
  ["componentFieldsGet", { componentId: 1, id: 2 }, "GET", "/cms/components/1/fields/2"],
  ["pageComponentsGet", { pageId: 1, id: 2 }, "GET", "/cms/pages/1/components/2"],
  ["pageComponentFieldsGet", { pageId: 1, pageComponentId: 2, id: 3 }, "GET", "/cms/pages/1/components/2/fields/3"],
  ["cmsRoutesList", {}, "GET", "/cms/routes"],
  ["cmsRoutesGet", { id: 1 }, "GET", "/cms/routes/1"],
  ["settingCustomerGroupsList", {}, "GET", "/settings/customer-groups"],
  ["settingCustomerGroupsGet", { id: 1 }, "GET", "/settings/customer-groups/1"],
  ["paymentMethodIssuersList", { methodId: 1 }, "GET", "/settings/paymentmethods/1/issuers"],
  ["paymentMethodIssuersGet", { methodId: 1, id: 2 }, "GET", "/settings/paymentmethods/1/issuers/2"],
  ["configuredLanguagesList", {}, "GET", "/settings/languages"],
  ["mediaLibraryList", {}, "GET", "/media-library"],
  ["mediaLibraryFoldersList", {}, "GET", "/media-library/folders"],
  ["mediaLibraryFoldersCreate", { data: { name: "folder" } }, "POST", "/media-library/folders"],
  ["mediaLibraryUploadsPresign", { data: { filename: "image.jpg", mimeType: "image/jpeg", size: 100 } }, "POST", "/media-library/uploads/presign"],
  ["mediaLibraryItemsDelete", { data: { path: "image.jpg", type: "file" } }, "DELETE", "/media-library/items"],
  ["mediaLibraryItemsMove", { data: { path: "image.jpg", type: "file", targetPath: "archive/image.jpg" } }, "PATCH", "/media-library/items/move"],
  ["mediaLibraryItemsRename", { data: { path: "image.jpg", type: "file", newName: "cover.jpg" } }, "PATCH", "/media-library/items/rename"],
  ["mediaLibrarySearch", { q: "image" }, "GET", "/media-library/search"],
  ["mediaLibrarySource", { path: "image.jpg" }, "GET", "/media-library/items/source"],
  ["mediaLibraryDownload", { data: { items: [{ path: "image.jpg", type: "file" }] } }, "POST", "/media-library/downloads"],
  ["usersSendEmailCode", { email: "person@example.test" }, "POST", "/users/email-codes"],
  ["usersSendPhoneVerification", { id: 7 }, "POST", "/users/7/phone/verification"],
  ["usersVerifyPhone", { id: 7, code: "123456" }, "POST", "/users/7/phone/verify"],
  ["usersCreatePasskeySignInChallenge", { origin: "https://app.example.test" }, "POST", "/users/passkeys/challenge"],
  ["userPasskeysList", { userId: 7 }, "GET", "/users/7/passkeys"],
  ["userPasskeysGet", { userId: 7, id: 3 }, "GET", "/users/7/passkeys/3"],
  ["userPasskeysCreateChallenge", { userId: 7, origin: "https://app.example.test" }, "POST", "/users/7/passkeys/challenge"],
  ["userPasskeysCreate", { userId: 7, challengeId: "c", credential: { id: "x" } }, "POST", "/users/7/passkeys"],
  ["userPasskeysUpdate", { userId: 7, id: 3, name: "Laptop" }, "PATCH", "/users/7/passkeys/3"],
  ["userPasskeysDelete", { userId: 7, id: 3 }, "DELETE", "/users/7/passkeys/3"],
  ["graphqlQuery", { query: "{ orders { nodes { id } } }" }, "POST", "/graphql"],
  ["workflowRunsStart", { workflow: "order-sync", input: { orderId: 1 } }, "POST", "/workflows/order-sync/runs"],
  ["translationsBulk", { data: { source_language: "en", target_languages: ["nl"], fields: [{ key: "title", source: "Hello" }] } }, "POST", "/translations/bulk"],
];

test("all added core operations construct the registered API method and path", async () => {
  const seen = [];
  const client = new api.OminityCore({
    serverURL: "https://example.test/api",
    httpClient: new api.HTTPClient({
      fetcher: async (request) => {
        seen.push(request);
        return new Response("failure", { status: 500, headers: { "content-type": "text/plain" } });
      },
    }),
  });

  for (const [name, request, method, path] of operationCases) {
    const operation = api[name];
    assert.equal(typeof operation, "function", `${name} is exported`);
    const [, call] = await operation(client, request, noRetries).$inspect();
    assert.equal(call.status, "complete", `${name} reached the transport`);
    assert.equal(call.request.method, method, `${name} method`);
    assert.equal(new URL(call.request.url).pathname, `/api/v1${path}`, `${name} path`);
  }

  assert.equal(seen.length, operationCases.length);
  assert.equal(operationCases.length, 89);
});

test("new operations encode deep filters, parse pagination, JSON bodies, and bytes", async () => {
  const seen = [];
  const responses = [
    new Response(JSON.stringify({
      _embedded: { customers: [{
        resource: "customer", id: 7, type: "business", name: "Acme", email: "billing@acme.test", phone: null,
        companyVat: null, billingAddress: null, shippingAddress: null, isTaxExempt: false, isGuest: false,
        ownerId: 2, updatedAt: "2026-09-13T00:00:00Z", createdAt: "2026-09-13T00:00:00Z",
      }] }, count: 1,
    }), { status: 200, headers: { "content-type": "application/hal+json" } }),
    new Response(null, { status: 204 }),
    new Response(new Uint8Array([37, 80, 68, 70]), { status: 200, headers: { "content-type": "application/pdf" } }),
    new Response(JSON.stringify({ translations: { nl: { title: "Hallo" } }, skipped: { nl: {} } }), { status: 200, headers: { "content-type": "application/json" } }),
  ];
  const sdk = new api.Ominity({
    serverURL: "https://example.test/api",
    httpClient: new api.HTTPClient({ fetcher: async (request) => {
      seen.push({ url: request.url, method: request.method, body: await request.clone().text() });
      return responses.shift();
    } }),
  });

  const customers = await sdk.commerce.customers.list({ filter: { name: "Acme & Sons" }, page: 2, limit: 25 });
  assert.equal(customers.items[0]?.id, 7);
  assert.equal(customers.page, 2);
  assert.match(seen[0].url, /filter%5Bname%5D=Acme%20%26%20Sons/);
  await sdk.commerce.customerAddresses.delete({ customerId: 7, id: 3 });
  assert.equal(seen[1].method, "DELETE");
  assert.deepEqual([...await sdk.commerce.invoices.downloadPdf({ id: 12 })], [37, 80, 68, 70]);
  const translated = await sdk.translations.bulk({ data: { source_language: "en", target_languages: ["nl"], fields: [{ key: "title", source: "Hello" }] } });
  assert.equal(translated.translations.nl?.title, "Hallo");
  assert.deepEqual(JSON.parse(seen[3].body), { source_language: "en", target_languages: ["nl"], fields: [{ key: "title", source: "Hello" }] });
});

const amount = (value) => ({ value, currency: "EUR" });
const cartItemPayload = (extra = {}) => ({
  resource: "cartitem", id: "item-1", cartId: "cart-1", productId: 6, productOfferId: 9, quantity: 1,
  unitAmount: amount("19.99"), discountAmount: amount("0.00"), taxAmount: amount("3.47"), totalAmount: amount("19.99"),
  isShippingRequired: true, updatedAt: "2026-10-29T00:00:00Z", createdAt: "2026-10-29T00:00:00Z", ...extra,
});

test("cart item creation sends only the camelCase request body", async () => {
  let forwardedRequest;
  const sdk = new api.Ominity({
    serverURL: "https://example.test/api",
    httpClient: new api.HTTPClient({
      fetcher: async (request) => {
        forwardedRequest = request.clone();
        return new Response(JSON.stringify(cartItemPayload()), {
          status: 201,
          headers: { "content-type": "application/hal+json" },
        });
      },
    }),
  });

  await sdk.commerce.cartItems.create("cart-1", "6", 1, noRetries);

  assert.ok(forwardedRequest instanceof Request);
  assert.equal(forwardedRequest.method, "POST");
  assert.equal(new URL(forwardedRequest.url).pathname, "/api/v1/commerce/carts/cart-1/items");
  assert.deepEqual(JSON.parse(await forwardedRequest.text()), {
    productId: "6",
    quantity: 1,
  });
});

test("adding a product already in the cart accepts the 200 merge response", async () => {
  const sdk = new api.Ominity({
    serverURL: "https://example.test/api",
    httpClient: new api.HTTPClient({
      fetcher: async () => new Response(JSON.stringify(cartItemPayload({ quantity: 2 })), {
        status: 200,
        headers: { "content-type": "application/hal+json" },
      }),
    }),
  });

  const item = await sdk.commerce.cartItems.create("cart-1", "6", 1, noRetries);
  assert.equal(item.quantity, 2);
});

test("removing a cart item accepts the empty 204 response", async () => {
  let deleted;
  const sdk = new api.Ominity({
    serverURL: "https://example.test/api",
    httpClient: new api.HTTPClient({
      fetcher: async (request) => {
        deleted = `${request.method} ${new URL(request.url).pathname}`;
        return new Response(null, { status: 204 });
      },
    }),
  });

  assert.equal(await sdk.commerce.cartItems.delete("cart-1", "item-1", noRetries), undefined);
  assert.equal(deleted, "DELETE /api/v1/commerce/carts/cart-1/items/item-1");
});

test("an authenticator being set up carries its QR code image and otpauth link", async () => {
  const sdk = new api.Ominity({
    serverURL: "https://example.test/api",
    httpClient: new api.HTTPClient({
      fetcher: async () => new Response(JSON.stringify({
        resource: "user_mfa_method", userId: 7, method: "authenticator", isEnabled: false,
        details: { qrCode: "data:image/svg+xml;base64,PHN2Zz4=", uri: "otpauth://totp/Shop:jamie?secret=ABC", secret: "ABC" },
      }), { status: 200, headers: { "content-type": "application/hal+json" } }),
    }),
  });

  const method = await sdk.users.mfaMethods.enable({ id: 7, method: "authenticator" }, noRetries);
  assert.deepEqual(method.details, { qrCode: "data:image/svg+xml;base64,PHN2Zz4=", uri: "otpauth://totp/Shop:jamie?secret=ABC", secret: "ABC" });
});

test("enabling SMS sends the phone number; other methods send no body", async () => {
  const sent = [];
  const sdk = new api.Ominity({
    serverURL: "https://example.test/api",
    httpClient: new api.HTTPClient({
      fetcher: async (request) => {
        sent.push({ path: new URL(request.url).pathname, type: request.headers.get("content-type"), body: await request.text() });
        return new Response(JSON.stringify({ resource: "user_mfa_method", userId: 7, method: "sms", isEnabled: false }), {
          status: 200, headers: { "content-type": "application/hal+json" },
        });
      },
    }),
  });

  await sdk.users.mfaMethods.enable({ id: 7, method: "sms", phone: "+32470123456" }, noRetries);
  await sdk.users.mfaMethods.enable({ id: 7, method: "email" }, noRetries);
  assert.deepEqual(sent[0], { path: "/api/v1/users/7/mfa-methods/sms/enable", type: "application/json", body: '{"phone":"+32470123456"}' });
  assert.equal(sent[1].body, "");
});

test("a user's phone number is set, texted a code and verified", async () => {
  const sent = [];
  const responses = [
    new Response(JSON.stringify({ resource: "user", id: 7, phone: "+32470123456", phoneVerifiedAt: null }), { status: 200, headers: { "content-type": "application/hal+json" } }),
    new Response(JSON.stringify({ expiresAt: "2026-12-01T10:10:00+00:00" }), { status: 202, headers: { "content-type": "application/json" } }),
    new Response(JSON.stringify({ resource: "user", id: 7, phone: "+32470123456", phoneVerifiedAt: "2026-12-01T10:02:00+00:00" }), { status: 200, headers: { "content-type": "application/hal+json" } }),
  ];
  const sdk = new api.Ominity({
    serverURL: "https://example.test/api",
    httpClient: new api.HTTPClient({
      fetcher: async (request) => {
        sent.push({ method: request.method, path: new URL(request.url).pathname, body: await request.text() });
        return responses.shift();
      },
    }),
  });

  const updated = await sdk.users.update({ id: 7, body: { phone: "+32 470 12 34 56" } }, noRetries);
  assert.equal(updated.phone, "+32470123456");
  assert.equal(updated.phoneVerifiedAt, null);

  assert.deepEqual(await sdk.users.phone.sendVerification({ id: 7, ipAddress: "203.0.113.10" }, noRetries), { expiresAt: "2026-12-01T10:10:00+00:00" });
  const verified = await sdk.users.phone.verify({ id: 7, code: "123456" }, noRetries);
  assert.equal(verified.phoneVerifiedAt, "2026-12-01T10:02:00+00:00");

  assert.deepEqual(sent, [
    { method: "PATCH", path: "/api/v1/users/7", body: '{"phone":"+32 470 12 34 56"}' },
    { method: "POST", path: "/api/v1/users/7/phone/verification", body: '{"ipAddress":"203.0.113.10"}' },
    { method: "POST", path: "/api/v1/users/7/phone/verify", body: '{"code":"123456"}' },
  ]);
});

test("Subscription parses the corrected productId field", () => {
  const parsed = Subscription$inboundSchema.parse({
    resource: "subscription", id: 1, customerId: 2, productId: 3, intervalId: 4, status: "active",
    firstAmount: { value: "10.00", currency: "EUR" }, recurringAmount: { value: "10.00", currency: "EUR" },
    currentPeriod: { startedAt: "", endsAt: "", daysLeft: 30 }, isPausable: true, expiresAt: null, dueAt: null,
    updatedAt: "2026-09-13T00:00:00Z", createdAt: "2026-09-13T00:00:00Z",
  });
  assert.equal(parsed.productId, 3);
  assert.equal(parsed.reference, undefined);
});

const subscriptionChange = (overrides = {}) => ({
  resource: "subscription_change",
  id: "9d3c6a1e-0000-4000-8000-000000000001",
  subscriptionId: 2,
  type: "change",
  direction: "upgrade",
  status: "quoted",
  timing: "immediate",
  effectiveAt: "2026-10-28T00:00:00+00:00",
  from: { productId: 3, offerId: 10, intervalId: 1, recurringAmount: { value: "10.00", currency: "EUR" }, quantity: 1 },
  to: { productId: 4, offerId: 12, intervalId: 1, recurringAmount: { value: "20.00", currency: "EUR" }, quantity: 1 },
  quote: {
    lines: [
      { type: "charge", description: "rest_of_period", amount: { value: "6.45", currency: "EUR" }, tax: { value: "1.35", currency: "EUR" }, taxRate: 21 },
      { type: "credit", description: "unused_current_period", amount: { value: "3.23", currency: "EUR" }, tax: { value: "0.68", currency: "EUR" }, taxRate: 21 },
    ],
    charge: { value: "6.45", currency: "EUR" },
    credit: { value: "3.23", currency: "EUR" },
    settlement: "next_invoice",
  },
  warnings: [],
  quoteExpiresAt: "2026-10-28T01:00:00+00:00",
  orderId: null,
  createdAt: "2026-10-28T00:00:00+00:00",
  _links: { subscription: { href: "https://example.test/api/v1/commerce/customers/1/subscriptions/2", type: "application/hal+json" } },
  ...overrides,
});

test("subscription plan changes and cancellation follow the quote/confirm flow", async () => {
  const seen = [];
  const product = {
    resource: "product", id: 4, sku: "PRO", ean: null, mpn: null, asin: null, title: "Pro", shortTitle: null,
    coverImage: null, additionalImages: [], shortDescription: null, description: null, bulletpoints: [], boxContent: null,
    type: "virtual", condition: "new", categoryId: 1, stock: null, isBackorderAllowed: false, routes: {}, searches: [],
    customFields: [], publishedAt: null, updatedAt: "2026-10-28T00:00:00Z", createdAt: "2026-10-28T00:00:00Z",
  };
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  const responses = [
    json(200, { count: 1, _embedded: { transitions: [{
      productId: 4, offerId: 12, direction: "upgrade", timing: "immediate", effectiveAt: "2026-10-28T00:00:00+00:00",
      allowed: true, reasons: [], charge: { value: "6.45", currency: "EUR" }, product,
    }] } }),
    json(201, subscriptionChange()),
    json(200, subscriptionChange({
      status: "awaiting_payment",
      orderId: 55,
      payment: "mandate",
      _links: { checkout: { href: "https://example.test/api/v1/commerce/customers/1/orders/55", type: "application/hal+json" } },
    })),
    new Response(null, { status: 204 }),
    json(201, subscriptionChange({ type: "cancel", direction: "cancel", timing: "period_end", to: { productId: null, offerId: null, intervalId: null, recurringAmount: null, quantity: null }, warnings: ["notice_period_applies"] })),
    json(200, subscriptionChange({ type: "cancel", status: "pending" })),
    new Response(null, { status: 204 }),
  ];
  const sdk = new api.Ominity({
    serverURL: "https://example.test/api",
    httpClient: new api.HTTPClient({ fetcher: async (request) => {
      seen.push({ path: new URL(request.url).pathname, method: request.method, body: await request.clone().text() });
      return responses.shift();
    } }),
  });
  const subscriptions = sdk.commerce.customerSubscriptions;

  const transitions = await subscriptions.listTransitions({ customerId: 1, subscriptionId: 2 });
  assert.equal(transitions.count, 1);
  assert.equal(transitions.items[0].offerId, 12);
  assert.equal(transitions.items[0].product.id, 4);

  const quote = await subscriptions.quoteChange({ customerId: 1, subscriptionId: 2, data: { toOfferId: 12, timing: "immediate" } });
  assert.equal(quote.status, "quoted");
  assert.equal(quote.quote.lines.length, 2);
  assert.equal(quote.links?.subscription?.href, "https://example.test/api/v1/commerce/customers/1/subscriptions/2");
  assert.deepEqual(JSON.parse(seen[1].body), { toOfferId: 12, timing: "immediate" });

  assert.equal(quote.payment, undefined);

  const confirmed = await subscriptions.confirmChange({ customerId: 1, subscriptionId: 2, data: { quoteId: quote.id, promotionCodes: ["WELCOME10"] } });
  assert.equal(confirmed.orderId, 55);
  assert.equal(confirmed.payment, "mandate");
  assert.equal(confirmed.links?.checkout?.href, "https://example.test/api/v1/commerce/customers/1/orders/55");
  assert.deepEqual(JSON.parse(seen[2].body), { quoteId: quote.id, promotionCodes: ["WELCOME10"] });

  await subscriptions.cancelChange({ customerId: 1, subscriptionId: 2, changeId: quote.id });
  assert.equal(seen[3].path, `/api/v1/commerce/customers/1/subscriptions/2/changes/${quote.id}`);

  const cancellation = await subscriptions.cancel({ customerId: 1, subscriptionId: 2 });
  assert.equal(cancellation.type, "cancel");
  assert.equal(cancellation.to.recurringAmount, null);
  assert.deepEqual(JSON.parse(seen[4].body), {});

  await subscriptions.cancel({ customerId: 1, subscriptionId: 2, data: { quoteId: cancellation.id } });
  assert.deepEqual(JSON.parse(seen[5].body), { quoteId: cancellation.id });

  await subscriptions.revokeCancellation({ customerId: 1, subscriptionId: 2 });
  assert.deepEqual(seen.map((request) => request.method), ["GET", "POST", "POST", "DELETE", "POST", "POST", "DELETE"]);
});

test("promotion codes on a quoted upgrade are sent and their discount is parsed", async () => {
  const seen = [];
  const sdk = new api.Ominity({
    serverURL: "https://example.test/api",
    httpClient: new api.HTTPClient({ fetcher: async (request) => {
      seen.push({ path: new URL(request.url).pathname, method: request.method, body: await request.clone().text() });
      return new Response(JSON.stringify(subscriptionChange({
        promotionCodes: ["WELCOME10"],
        quote: { ...subscriptionChange().quote, discount: { value: "0.65", currency: "EUR" }, due: { value: "5.80", currency: "EUR" } },
      })), { status: 200, headers: { "content-type": "application/json" } });
    } }),
  });

  const change = await sdk.commerce.customerSubscriptions.updateChange({ customerId: 1, subscriptionId: 2, changeId: "change-id", data: { promotionCodes: ["WELCOME10"] } });
  assert.deepEqual(seen[0], { path: "/api/v1/commerce/customers/1/subscriptions/2/changes/change-id", method: "PATCH", body: '{"promotionCodes":["WELCOME10"]}' });
  assert.deepEqual(change.promotionCodes, ["WELCOME10"]);
  assert.equal(change.quote.discount?.value, "0.65");
  assert.equal(change.quote.due?.value, "5.80");
});

test("a refused subscription change exposes the reason code and field messages", async () => {
  const sdk = new api.Ominity({
    serverURL: "https://example.test/api",
    httpClient: new api.HTTPClient({
      fetcher: async () => new Response(JSON.stringify({
        status: 422,
        title: "Unprocessable Content",
        detail: "Validation failed for the request",
        code: "subscription.next_period_locked",
        errors: { change: ["The next period is already being prepared."] },
        _links: { documentation: { href: "https://docs.ominity.com/overview/handling-errors", type: "text/html" } },
      }), { status: 422, headers: { "content-type": "application/json" } }),
    }),
  });

  await assert.rejects(
    sdk.commerce.customerSubscriptions.confirmChange({ customerId: 1, subscriptionId: 2, data: { quoteId: "change-id" } }, noRetries),
    (error) => error instanceof ErrorResponse
      && error.status === 422
      && error.code === "subscription.next_period_locked"
      && error.fields?.change?.[0] === "The next period is already being prepared.",
  );
});

test("user action endpoints parse application/json responses and errors", async () => {
  const responses = [
    { status: 200, body: { success: true } },
    { status: 200, body: { success: true } },
    { status: 200, body: { success: true } },
    { status: 200, body: { success: true, message: "Recovery code validated" } },
    {
      status: 200,
      body: {
        success: true,
        message: "Password reset link send to users email.",
        expiresAt: "2026-09-14T10:30:00Z",
        createdAt: "2026-09-14T10:00:00Z",
      },
    },
    {
      status: 200,
      body: {
        success: true,
        message: "Password reset successfully.",
        updatedAt: "2026-09-14T10:05:00Z",
      },
    },
    {
      status: 422,
      body: {
        status: 422,
        title: "Unprocessable Content",
        detail: "The code field is required.",
        _links: {
          documentation: {
            href: "https://docs.ominity.com/overview/handling-errors",
            type: "text/html",
          },
        },
      },
    },
  ];
  const sdk = new api.Ominity({
    serverURL: "https://example.test/api",
    httpClient: new api.HTTPClient({
      fetcher: async () => {
        const response = responses.shift();
        assert.ok(response, "a mocked response is available");
        return new Response(JSON.stringify(response.body), {
          status: response.status,
          headers: { "content-type": "application/json" },
        });
      },
    }),
  });

  assert.deepEqual(await sdk.users.mfaMethods.send({ id: 7, method: "email" }), { success: true });
  assert.deepEqual(await sdk.users.mfaMethods.validate({ id: 7, method: "email", code: "123456" }), { success: true });
  assert.deepEqual(await sdk.users.mfaMethods.disable({ id: 7, method: "email" }), { success: true });
  assert.deepEqual(
    await sdk.users.recoveryCodes.validate({ id: 7, code: "recovery-code" }),
    { success: true, message: "Recovery code validated" },
  );
  assert.equal(
    (await sdk.users.sendPasswordResetLink({
      email: "person@example.test",
      redirectUrl: "https://example.test/reset-password",
    })).expiresAt,
    "2026-09-14T10:30:00Z",
  );
  assert.equal(
    (await sdk.users.resetPassword({
      email: "person@example.test",
      token: "reset-token",
      password: "new-password",
    })).updatedAt,
    "2026-09-14T10:05:00Z",
  );

  await assert.rejects(
    sdk.users.mfaMethods.send({ id: 7, method: "email" }),
    (error) => error instanceof ErrorResponse
      && error.status === 422
      && error.detail === "The code field is required.",
  );
});

test("existing subscription interval and VAT helpers use the registered routes", async () => {
  const seen = [];
  const sdk = new api.Ominity({
    serverURL: "https://example.test/api",
    httpClient: new api.HTTPClient({
      fetcher: async (request) => {
        seen.push(request.url);
        return new Response("failure", { status: 500, headers: { "content-type": "text/plain" } });
      },
    }),
  });

  await assert.rejects(sdk.commerce.subscriptionIntervals.list({}, noRetries));
  await assert.rejects(sdk.commerce.subscriptionIntervals.get({ id: 4 }, noRetries));
  await assert.rejects(sdk.commerce.vatValidations.get("BE0123456789", noRetries));

  assert.deepEqual(seen.map((url) => new URL(url).pathname), [
    "/api/v1/commerce/subscriptions/intervals",
    "/api/v1/commerce/subscriptions/intervals/4",
    "/api/v1/commerce/vatvalidations/BE0123456789",
  ]);
});

test("user customer membership failures preserve the API status and detail", async () => {
  const sdk = new api.Ominity({
    serverURL: "https://example.test/api",
    httpClient: new api.HTTPClient({
      fetcher: async () => new Response(JSON.stringify({
        status: 403,
        title: "Forbidden",
        detail: "Could not authorize request",
        _links: {
          documentation: {
            href: "https://docs.ominity.com/overview/handling-errors",
            type: "text/html",
          },
        },
      }), {
        status: 403,
        headers: { "content-type": "application/json" },
      }),
    }),
  });

  await assert.rejects(
    sdk.users.customers.list({ id: 7 }, noRetries),
    (error) => error instanceof ErrorResponse
      && error.status === 403
      && error.statusCode === 403
      && error.detail === "Could not authorize request",
  );
});

test("Product keeps the offers requested with include=offers", () => {
  const product = {
    resource: "product", id: 4, sku: "PRO", ean: null, mpn: null, asin: null, title: "Pro", shortTitle: null,
    coverImage: null, additionalImages: [], shortDescription: null, description: null, bulletpoints: [], boxContent: null,
    type: "virtual", condition: "new", categoryId: 1, stock: null, isBackorderAllowed: false, routes: {}, searches: [],
    customFields: [], publishedAt: null, updatedAt: "2026-10-28T00:00:00Z", createdAt: "2026-10-28T00:00:00Z",
  };

  assert.equal(Product$inboundSchema.parse(product).offers, undefined);
  const parsed = Product$inboundSchema.parse({
    ...product,
    offers: [{
      resource: "product_offer", id: 9, productId: 4, type: "once", intervalId: null, quantity: 1,
      prices: { EUR: { amount: 19.99, formatted: "€ 19,99" } },
      _links: { self: { href: "https://example.test/api/v1/commerce/products/4/offers/9", type: "application/hal+json" } },
    }],
  });
  assert.equal(parsed.offers?.[0]?.id, 9);
  assert.equal(parsed.offers?.[0]?.links?.self?.href, "https://example.test/api/v1/commerce/products/4/offers/9");
});

test("Product accepts no category and custom field values by key", () => {
  const product = {
    resource: "product", id: 88, sku: "BUSINESS", ean: "", mpn: "", asin: "", title: "Business", shortTitle: "",
    coverImage: "", additionalImages: [], shortDescription: "", description: "", bulletpoints: [], boxContent: "",
    type: "virtual", condition: "new", categoryId: null, stock: null, isBackorderAllowed: true, routes: {}, searches: [],
    customFields: { requests: "3000000", domains: "20" }, publishedAt: null, updatedAt: "2026-11-03T00:00:00Z", createdAt: "2026-11-03T00:00:00Z",
  };

  const parsed = Product$inboundSchema.parse(product);
  assert.equal(parsed.categoryId, null);
  assert.deepEqual(parsed.customFields, { requests: "3000000", domains: "20" });
  // PHP sends an empty map as [].
  assert.deepEqual(Product$inboundSchema.parse({ ...product, customFields: [] }).customFields, []);
});

test("CartItem is typed and keeps the embedded product", () => {
  const item = CartItem$inboundSchema.parse(cartItemPayload({
    _embedded: { product: {
      resource: "product", id: 6, sku: "PRO", ean: null, mpn: null, asin: null, title: "Pro", shortTitle: null,
      coverImage: null, additionalImages: [], shortDescription: null, description: null, bulletpoints: [], boxContent: null,
      type: "physical", condition: "new", categoryId: 1, stock: null, isBackorderAllowed: false, routes: {}, searches: [],
      customFields: [], publishedAt: null, updatedAt: "2026-10-29T00:00:00Z", createdAt: "2026-10-29T00:00:00Z",
    } },
    _links: { cart: { href: "https://example.test/api/v1/commerce/carts/cart-1", type: "application/hal+json" } },
  }));

  assert.equal(item.product?.title, "Pro");
  assert.equal(item.totalAmount.value, "19.99");
  assert.equal(item.links?.cart?.href, "https://example.test/api/v1/commerce/carts/cart-1");
  assert.equal("_embedded" in item, false);
});

test("turning off an MFA method sends the proof in the body, and nothing without one", async () => {
  const requests = [];
  const sdk = new api.Ominity({
    serverURL: "https://example.test/api",
    httpClient: new api.HTTPClient({
      fetcher: async (request) => {
        requests.push(request.clone());
        return new Response(JSON.stringify({ success: true }), { status: 200, headers: { "content-type": "application/json" } });
      },
    }),
  });

  await sdk.users.mfaMethods.disable({ id: 7, method: "authenticator", code: "123456" }, noRetries);
  await sdk.users.mfaMethods.disable({ id: 7, method: "authenticator", recoveryCode: "K7Q2M9XA" }, noRetries);
  await sdk.users.mfaMethods.disable({ id: 7, method: "authenticator" }, noRetries);

  assert.equal(requests[0].method, "DELETE");
  assert.equal(new URL(requests[0].url).pathname, "/api/v1/users/7/mfa-methods/authenticator");
  assert.equal(requests[0].headers.get("content-type"), "application/json");
  assert.deepEqual(JSON.parse(await requests[0].text()), { code: "123456" });
  assert.deepEqual(JSON.parse(await requests[1].text()), { recoveryCode: "K7Q2M9XA" });
  assert.equal(await requests[2].text(), "");
});

test("new recovery codes send the proof with the confirmation", async () => {
  let forwarded;
  const sdk = new api.Ominity({
    serverURL: "https://example.test/api",
    httpClient: new api.HTTPClient({
      fetcher: async (request) => {
        forwarded = request.clone();
        return new Response(JSON.stringify({ _embedded: { user_recovery_codes: [] }, count: 0 }), {
          status: 200,
          headers: { "content-type": "application/hal+json" },
        });
      },
    }),
  });

  await sdk.users.recoveryCodes.regenerate({ id: 7, confirm: true, method: "email", code: "654321" }, noRetries);

  assert.equal(new URL(forwarded.url).pathname, "/api/v1/users/7/recovery-codes");
  assert.deepEqual(JSON.parse(await forwarded.text()), { confirm: true, method: "email", code: "654321" });
});

test("a 429 says how long to wait", async () => {
  const sdk = new api.Ominity({
    serverURL: "https://example.test/api",
    httpClient: new api.HTTPClient({
      fetcher: async () => new Response(JSON.stringify({
        status: 429,
        title: "Too Many Requests",
        detail: "Too many wrong codes. Try again later.",
        retryAfter: 540,
        _links: { documentation: { href: "https://docs.ominity.com/overview/handling-errors", type: "text/html" } },
      }), { status: 429, headers: { "content-type": "application/json", "retry-after": "540" } }),
    }),
  });

  await assert.rejects(
    sdk.users.mfaMethods.validate({ id: 7, method: "authenticator", code: "000000" }, noRetries),
    (error) => error instanceof ErrorResponse && error.status === 429 && error.retryAfter === 540,
  );
});

test("an email code request sends the body and parses the 202 timing", async () => {
  const seen = [];
  const sdk = new api.Ominity({
    serverURL: "https://example.test/api",
    security: { apiKey: "k".repeat(32) },
    channelId: "3",
    httpClient: new api.HTTPClient({
      fetcher: async (request) => {
        seen.push({ request, body: await request.clone().text() });
        return new Response(JSON.stringify({
          expiresAt: "2026-11-04T10:15:00+00:00",
          resendAvailableAt: "2026-11-04T10:01:00+00:00",
        }), { status: 202, headers: { "content-type": "application/json" } });
      },
    }),
  });

  assert.deepEqual(await sdk.users.sendEmailCode({
    email: "person@example.test",
    redirectUrl: "https://app.example.test/auth/verify",
    language: "nl",
    ipAddress: "203.0.113.7",
    userAgent: "Test/1.0",
  }), { expiresAt: "2026-11-04T10:15:00+00:00", resendAvailableAt: "2026-11-04T10:01:00+00:00" });

  const [{ request, body }] = seen;
  assert.equal(request.method, "POST");
  assert.equal(new URL(request.url).pathname, "/api/v1/users/email-codes");
  assert.equal(request.headers.get("authorization"), `Bearer ${"k".repeat(32)}`);
  assert.equal(request.headers.get("x-channel-id"), "3");
  assert.deepEqual(JSON.parse(body), {
    email: "person@example.test",
    redirectUrl: "https://app.example.test/auth/verify",
    language: "nl",
    ipAddress: "203.0.113.7",
    userAgent: "Test/1.0",
  });
});

test("a refused email code request keeps the status", async () => {
  const sdk = new api.Ominity({
    serverURL: "https://example.test/api",
    httpClient: new api.HTTPClient({
      fetcher: async () => new Response(JSON.stringify({
        status: 422,
        title: "Unprocessable Content",
        detail: "This URL is not on one of the channel's domains.",
        _links: { documentation: { href: "https://docs.ominity.com/overview/handling-errors", type: "text/html" } },
      }), { status: 422, headers: { "content-type": "application/json" } }),
    }),
  });

  await assert.rejects(
    sdk.users.sendEmailCode({ email: "person@example.test", redirectUrl: "https://evil.example/steal" }, noRetries),
    (error) => error instanceof ErrorResponse && error.status === 422,
  );
});

const passkey = {
  resource: "user_passkey",
  id: 3,
  userId: 7,
  name: "MacBook",
  authenticator: "iCloud Keychain",
  isSynced: true,
  transports: ["internal", "hybrid"],
  rpId: "app.example.test",
  channelId: 1,
  lastUsedAt: null,
  lastUsedChannelId: null,
  createdAt: "2026-11-11T10:00:00+00:00",
  _links: { self: { href: "https://example.test/api/v1/users/7/passkeys/3", type: "application/hal+json" } },
};

function recordingSdk(responses) {
  const seen = [];
  const sdk = new api.Ominity({
    serverURL: "https://example.test/api",
    httpClient: new api.HTTPClient({
      fetcher: async (request) => {
        seen.push({ request, body: request.method === "GET" ? "" : await request.clone().text() });
        const next = responses.shift();
        assert.ok(next, "a mocked response is available");
        return next.status === 204
          ? new Response(null, { status: 204 })
          : new Response(JSON.stringify(next.body), { status: next.status, headers: { "content-type": next.type ?? "application/json" } });
      },
    }),
  });
  return { sdk, seen };
}

test("an email-first passkey check answers hasPasskeys and the challenge", async () => {
  const { sdk, seen } = recordingSdk([
    { status: 200, body: { hasPasskeys: false } },
    {
      status: 200,
      body: {
        hasPasskeys: true,
        challengeId: "9d7c2f0e",
        expiresAt: "2026-11-11T10:05:00+00:00",
        publicKey: { challenge: "abc", rpId: "app.example.test", allowCredentials: [{ type: "public-key", id: "cred", transports: ["internal"] }], userVerification: "required", timeout: 300000 },
      },
    },
  ]);

  assert.deepEqual(await sdk.users.createPasskeySignInChallenge({ origin: "https://app.example.test", email: "nobody@example.test" }), { hasPasskeys: false });

  const started = await sdk.users.createPasskeySignInChallenge({ origin: "https://app.example.test", email: "olivia@example.test", ipAddress: "203.0.113.7" });
  assert.equal(started.hasPasskeys, true);
  assert.equal(started.challengeId, "9d7c2f0e");
  assert.equal(started.publicKey.rpId, "app.example.test");
  assert.equal(started.publicKey.allowCredentials[0].id, "cred");
  assert.deepEqual(JSON.parse(seen[1].body), { origin: "https://app.example.test", email: "olivia@example.test", ipAddress: "203.0.113.7" });
});

test("passkeys are added, listed, renamed and removed", async () => {
  const { sdk, seen } = recordingSdk([
    { status: 200, body: { challengeId: "reg", expiresAt: "2026-11-11T10:05:00+00:00", publicKey: { challenge: "abc", rp: { name: "Shop", id: "app.example.test" }, user: { id: "h", name: "olivia@example.test", displayName: "Olivia" } } } },
    { status: 201, body: passkey, type: "application/hal+json" },
    { status: 200, body: { _embedded: { user_passkeys: [passkey] }, count: 1 }, type: "application/hal+json" },
    { status: 200, body: { ...passkey, name: "Work laptop" }, type: "application/hal+json" },
    { status: 204 },
  ]);

  const challenge = await sdk.users.passkeys.createChallenge({ userId: 7, origin: "https://app.example.test" });
  assert.equal(challenge.publicKey.rp.id, "app.example.test");
  assert.deepEqual(JSON.parse(seen[0].body), { origin: "https://app.example.test" });

  const created = await sdk.users.passkeys.create({ userId: 7, challengeId: challenge.challengeId, credential: { id: "cred", rawId: "cred", type: "public-key", response: {} }, name: "MacBook" });
  assert.equal(created.name, "MacBook");
  assert.equal(created.isSynced, true);
  assert.equal(created.links.self.href, "https://example.test/api/v1/users/7/passkeys/3");
  assert.deepEqual(JSON.parse(seen[1].body), { challengeId: "reg", credential: { id: "cred", rawId: "cred", type: "public-key", response: {} }, name: "MacBook" });

  const list = await sdk.users.passkeys.list({ userId: 7 });
  assert.equal(list.count, 1);
  assert.equal(list.items[0].rpId, "app.example.test");

  assert.equal((await sdk.users.passkeys.update({ userId: 7, id: 3, name: "Work laptop" })).name, "Work laptop");
  assert.deepEqual(JSON.parse(seen[3].body), { name: "Work laptop" });

  assert.equal(await sdk.users.passkeys.delete({ userId: 7, id: 3 }), undefined);
  assert.equal(seen[4].request.method, "DELETE");
});

test("the passkey grant sends the challenge and the credential", async () => {
  const { sdk, seen } = recordingSdk([
    { status: 200, body: { token_type: "Bearer", expires_in: 3600, access_token: "access", refresh_token: "refresh" } },
  ]);

  const token = await sdk.oauth2.issueToken({
    grant_type: "passkey",
    client_id: "client",
    client_secret: "secret",
    challenge_id: "9d7c2f0e",
    credential: JSON.stringify({ id: "cred" }),
  });

  assert.equal(token.access_token ?? token.accessToken, "access");
  const body = JSON.parse(seen[0].body);
  assert.equal(body.grant_type, "passkey");
  assert.equal(body.challenge_id, "9d7c2f0e");
  assert.deepEqual(JSON.parse(body.credential), { id: "cred" });
});
