import assert from "node:assert/strict";
import test from "node:test";
import { ChannelClient } from "../dist/esm/channel/index.js";

const CART = "0193d1c2-0000-7000-8000-000000000001";

function recording() {
  const seen = [];
  const client = new ChannelClient({
    baseUrl: "https://shop.example.test",
    key: "pk_test",
    clientId: "client-1",
    retries: false,
    fetcher: async (request) => {
      seen.push({ method: request.method, url: new URL(request.url), headers: request.headers, body: await request.clone().text() });
      return new Response(JSON.stringify({ _embedded: {}, count: 0, _links: {} }), { status: 200, headers: { "content-type": "application/hal+json" } });
    },
  });
  return { client, seen };
}

/**
 * Every wrapped route: [family, call, method, path below /api/channel/v1, query?], checked against the platform's
 * `routes/api/channel.php` and the module route files.
 */
const routes = [
  ["root", (c) => c.whoami(), "GET", "whoami"],
  ["root", (c) => c.preview(), "GET", "preview"],
  ["root", (c) => c.graphql.query({ query: "{ products { id } }" }), "POST", "graphql"],
  ["channel", (c) => c.channel.get(), "GET", "channel"],
  ["channel", (c) => c.channel.languages(), "GET", "channel/languages"],
  ["channel", (c) => c.channel.currencies(), "GET", "channel/currencies"],
  ["channel", (c) => c.channel.countries(), "GET", "channel/countries"],

  ["auth", (c) => c.auth.sendEmailCode({ email: "ann@example.test" }), "POST", "auth/email-codes"],
  ["auth", (c) => c.auth.passkeyChallenge({ origin: "https://shop.example.test" }), "POST", "auth/passkeys/challenge"],
  ["auth", (c) => c.auth.token({ grantType: "refresh_token", refreshToken: "rt" }), "POST", "auth/token"],
  ["auth", (c) => c.auth.signOut(), "POST", "auth/sign-out"],
  ["auth", (c) => c.auth.signInWithPassword({ email: "a@example.test", password: "p" }), "POST", "auth/token"],
  ["auth", (c) => c.auth.completeMfa({ mfaToken: "m", method: "authenticator", code: "1" }), "POST", "auth/token"],
  ["auth", (c) => c.auth.sendMfaCode({ mfaToken: "m", method: "sms" }), "POST", "auth/mfa/send"],
  ["auth", (c) => c.auth.signUp({ email: "a@example.test" }), "POST", "auth/sign-up"],
  ["auth", (c) => c.auth.resendEmailVerification({ email: "a@example.test" }), "POST", "auth/email-verification"],
  ["auth", (c) => c.auth.confirmEmailVerification({ email: "a@example.test", code: "482913" }), "POST", "auth/email-verification/confirm"],
  ["auth", (c) => c.auth.requestPasswordReset({ email: "a@example.test", redirectUrl: "https://shop.example.test/reset" }), "POST", "auth/password-reset"],
  ["auth", (c) => c.auth.confirmPasswordReset({ token: "t", uid: "u", password: "p" }), "POST", "auth/password-reset/confirm"],
  ["auth", (c) => c.auth.socialProviders.list(), "GET", "auth/social-providers"],
  ["auth", (c) => c.auth.socialProviders.authorize("google", { redirectUri: "https://shop.example.test/cb", codeChallenge: "c", state: "s" }), "POST", "auth/social-providers/google/authorize"],
  ["auth", (c) => c.auth.invitation("inv token"), "GET", "auth/invitations/inv%20token"],

  ["catalogue", (c) => c.commerce.products.list(), "GET", "commerce/products"],
  ["catalogue", (c) => c.commerce.products.get(3, { include: "offers" }), "GET", "commerce/products/3", "include=offers"],
  ["catalogue", (c) => c.commerce.products.listOffers(3), "GET", "commerce/products/3/offers"],
  ["catalogue", (c) => c.commerce.products.getOffer(3, 4), "GET", "commerce/products/3/offers/4"],
  ["catalogue", (c) => c.commerce.categories.list(), "GET", "commerce/categories"],
  ["catalogue", (c) => c.commerce.categories.get(5), "GET", "commerce/categories/5"],
  ["catalogue", (c) => c.commerce.productGroups.list(), "GET", "commerce/product-groups"],
  ["catalogue", (c) => c.commerce.productGroups.get(6), "GET", "commerce/product-groups/6"],
  ["catalogue", (c) => c.commerce.reviews.list(), "GET", "commerce/reviews"],
  ["catalogue", (c) => c.commerce.reviews.get(7), "GET", "commerce/reviews/7"],

  ["cart", (c) => c.commerce.carts.create({ country: "BE" }), "POST", "commerce/carts"],
  ["cart", (c) => c.commerce.carts.get(CART), "GET", `commerce/carts/${CART}`],
  ["cart", (c) => c.commerce.carts.update(CART, { email: "a@example.test" }), "PATCH", `commerce/carts/${CART}`],
  ["cart", (c) => c.commerce.carts.items.add(CART, { productId: 3 }), "POST", `commerce/carts/${CART}/items`],
  ["cart", (c) => c.commerce.carts.items.update(CART, 9, { quantity: 2 }), "PATCH", `commerce/carts/${CART}/items/9`],
  ["cart", (c) => c.commerce.carts.items.delete(CART, 9), "DELETE", `commerce/carts/${CART}/items/9`],
  ["cart", (c) => c.commerce.carts.shippingMethods(CART), "GET", `commerce/carts/${CART}/shipping-methods`],
  ["cart", (c) => c.commerce.carts.checkout(CART), "POST", `commerce/carts/${CART}/checkout`],
  ["payments", (c) => c.commerce.paymentMethods.list(), "GET", "commerce/payment-methods"],
  ["payments", (c) => c.commerce.paymentMethods.issuers(3), "GET", "commerce/payment-methods/3/issuers"],
  ["orders", (c) => c.commerce.orders.get(12), "GET", "commerce/orders/12"],
  ["orders", (c) => c.commerce.orders.payments.create(12, { paymentMethodId: 3, redirectUrl: "https://shop.example.test/x" }), "POST", "commerce/orders/12/payments"],
  ["orders", (c) => c.commerce.orders.payments.list(12), "GET", "commerce/orders/12/payments"],
  ["orders", (c) => c.commerce.orders.payments.get(12, 8), "GET", "commerce/orders/12/payments/8"],
  ["orders", (c) => c.commerce.orders.cancel(12), "POST", "commerce/orders/12/cancellation"],
  ["commerce", (c) => c.commerce.validateVatNumber("BE0123456749"), "GET", "commerce/vat-numbers/BE0123456749"],
  ["commerce", (c) => c.commerce.customerPermissions(), "GET", "commerce/customer-permissions"],

  ["customers", (c) => c.commerce.customers.get(7), "GET", "commerce/customers/7"],
  ["customers", (c) => c.commerce.customers.credit(7), "GET", "commerce/customers/7/credit"],
  ["customers", (c) => c.commerce.customers.creditEntries(7, { currency: "EUR", page: 2 }), "GET", "commerce/customers/7/credit/entries", "page=2&currency=EUR"],
  ["customers", (c) => c.commerce.customers.orders(7), "GET", "commerce/customers/7/orders"],
  ["customers", (c) => c.commerce.customers.invoices(7), "GET", "commerce/customers/7/invoices"],
  ["customers", (c) => c.commerce.customers.settings(7), "GET", "commerce/customers/7/settings"],
  ["customers", (c) => c.commerce.customers.updateSettings(7, { "documents.deliveryMethod": "email" }), "PATCH", "commerce/customers/7/settings"],
  ["customers", (c) => c.commerce.customers.billingAccount(7), "GET", "commerce/customers/7/billing-account"],
  ["customers", (c) => c.commerce.customers.addresses.list(7), "GET", "commerce/customers/7/addresses"],
  ["customers", (c) => c.commerce.customers.addresses.create(7, { street: "Meir", number: "1", postalCode: "2000", city: "Antwerpen", country: "BE" }), "POST", "commerce/customers/7/addresses"],
  ["customers", (c) => c.commerce.customers.addresses.get(7, 2), "GET", "commerce/customers/7/addresses/2"],
  ["customers", (c) => c.commerce.customers.addresses.update(7, 2, { city: "Gent" }), "PATCH", "commerce/customers/7/addresses/2"],
  ["customers", (c) => c.commerce.customers.addresses.delete(7, 2), "DELETE", "commerce/customers/7/addresses/2"],
  ["billing", (c) => c.commerce.customers.billingLink.get(7), "GET", "commerce/customers/7/billing-link"],
  ["billing", (c) => c.commerce.customers.billingLink.create(7, { payerEmail: "payer@example.test" }), "POST", "commerce/customers/7/billing-link"],
  ["billing", (c) => c.commerce.customers.billingLink.delete(7), "DELETE", "commerce/customers/7/billing-link"],
  ["billing", (c) => c.commerce.customers.billingLink.acceptInvitation(7, 3), "POST", "commerce/customers/7/billing-link/invitations/3/accept"],
  ["billing", (c) => c.commerce.customers.billingLink.declineInvitation(7, 3), "POST", "commerce/customers/7/billing-link/invitations/3/decline"],
  ["billing", (c) => c.commerce.customers.billingClients.list(7, { status: "active" }), "GET", "commerce/customers/7/billing-clients", "status=active"],
  ["billing", (c) => c.commerce.customers.billingClients.create(7, { customerCode: "C-1" }), "POST", "commerce/customers/7/billing-clients"],
  ["billing", (c) => c.commerce.customers.billingClients.get(7, 3), "GET", "commerce/customers/7/billing-clients/3"],
  ["billing", (c) => c.commerce.customers.billingClients.update(7, 3, { mode: "everything" }), "PATCH", "commerce/customers/7/billing-clients/3"],
  ["billing", (c) => c.commerce.customers.billingClients.delete(7, 3), "DELETE", "commerce/customers/7/billing-clients/3"],
  ["billing", (c) => c.commerce.customers.billingClients.accept(7, 3), "POST", "commerce/customers/7/billing-clients/3/accept"],
  ["billing", (c) => c.commerce.customers.billingClients.decline(7, 3), "POST", "commerce/customers/7/billing-clients/3/decline"],
  ["customers", (c) => c.commerce.customers.update(7, { name: "Northwind Supplies BV" }), "PATCH", "commerce/customers/7"],
  ["customers", (c) => c.commerce.customers.users.list(7), "GET", "commerce/customers/7/users"],
  ["customers", (c) => c.commerce.customers.users.update(7, 4, { roleId: 1 }), "PATCH", "commerce/customers/7/users/4"],
  ["customers", (c) => c.commerce.customers.users.delete(7, 4), "DELETE", "commerce/customers/7/users/4"],
  ["customers", (c) => c.commerce.customers.invitations.list(7), "GET", "commerce/customers/7/invitations"],
  ["customers", (c) => c.commerce.customers.invitations.create(7, { email: "b@example.test", roleId: 2, acceptUrl: "https://shop.example.test/invitations/{token}" }), "POST", "commerce/customers/7/invitations"],
  ["customers", (c) => c.commerce.customers.invitations.delete(7, 5), "DELETE", "commerce/customers/7/invitations/5"],
  ["customers", (c) => c.commerce.customers.roles(7), "GET", "commerce/customers/7/roles"],
  ["customers", (c) => c.commerce.customers.groups(7), "GET", "commerce/customers/7/groups"],
  ["customers", (c) => c.commerce.customers.mandates.list(7), "GET", "commerce/customers/7/mandates"],
  ["customers", (c) => c.commerce.customers.mandates.get(7, 3), "GET", "commerce/customers/7/mandates/3"],
  ["customers", (c) => c.commerce.customers.mandates.delete(7, 3), "DELETE", "commerce/customers/7/mandates/3"],
  ["customers", (c) => c.commerce.customers.payments.list(7), "GET", "commerce/customers/7/payments"],
  ["customers", (c) => c.commerce.customers.payments.get(7, 8), "GET", "commerce/customers/7/payments/8"],
  ["invoices", (c) => c.commerce.invoices.get(30), "GET", "commerce/invoices/30"],
  ["invoices", (c) => c.commerce.invoices.pdf(30), "GET", "commerce/invoices/30/pdf"],

  ["cms", (c) => c.cms.pages.list({ filter: { slug: "about" } }), "GET", "cms/pages", "filter%5Bslug%5D=about"],
  ["cms", (c) => c.cms.pages.get(1, { include: "content" }), "GET", "cms/pages/1", "include=content"],
  ["cms", (c) => c.cms.menus.list(), "GET", "cms/menus"],
  ["cms", (c) => c.cms.menus.get(2), "GET", "cms/menus/2"],
  ["cms", (c) => c.cms.layouts.get(3), "GET", "cms/layouts/3"],
  ["cms", (c) => c.cms.content.list("recipes"), "GET", "cms/content/recipes"],
  ["cms", (c) => c.cms.content.get("recipes", "0193d1c2-0000-7000-8000-00000000000a"), "GET", "cms/content/recipes/0193d1c2-0000-7000-8000-00000000000a"],
  ["cms", (c) => c.cms.routes.list(), "GET", "cms/routes"],
  ["cms", (c) => c.cms.routes.resolve("/over-ons", { include: "content" }), "GET", "cms/routes/resolve", "path=%2Fover-ons&include=content"],
  ["tracking", (c) => c.tracking.event({ event: "page_view", visitorId: "648cd59e-8f79-40a7-a4de-1fb65b42c00c" }), "POST", "tracking/events"],

  ["account", (c) => c.account.get(), "GET", "account"],
  ["account", (c) => c.account.update({ firstName: "Ann" }), "PATCH", "account"],
  ["account", (c) => c.account.customers(), "GET", "account/customers"],
  ["account", (c) => c.account.passkeys.list(), "GET", "account/passkeys"],
  ["account", (c) => c.account.passkeys.challenge({ origin: "https://shop.example.test" }), "POST", "account/passkeys/challenge"],
  ["account", (c) => c.account.passkeys.create({ challengeId: "c", credential: {} }), "POST", "account/passkeys"],
  ["account", (c) => c.account.passkeys.rename(4, "Laptop"), "PATCH", "account/passkeys/4"],
  ["account", (c) => c.account.passkeys.delete(4), "DELETE", "account/passkeys/4"],
  ["account", (c) => c.account.contactPreferences(), "GET", "account/contact-preferences"],
  ["account", (c) => c.account.updateContactPreferences({ newsletter: ["email"] }), "PUT", "account/contact-preferences"],
  ["account", (c) => c.account.changePassword({ currentPassword: "a", password: "b" }), "PATCH", "account/password"],
  ["account", (c) => c.account.sendPhoneVerification(), "POST", "account/phone/verification"],
  ["account", (c) => c.account.verifyPhone({ code: "123456" }), "POST", "account/phone/verify"],
  ["account", (c) => c.account.mfaMethods.list(), "GET", "account/mfa-methods"],
  ["account", (c) => c.account.mfaMethods.enable("sms", { phone: "+32470123456" }), "POST", "account/mfa-methods/sms"],
  ["account", (c) => c.account.mfaMethods.confirm("authenticator", { code: "1" }), "POST", "account/mfa-methods/authenticator/confirm"],
  ["account", (c) => c.account.mfaMethods.disable("sms"), "DELETE", "account/mfa-methods/sms"],
  ["account", (c) => c.account.recoveryCodes(), "GET", "account/recovery-codes"],
  ["account", (c) => c.account.regenerateRecoveryCodes(), "POST", "account/recovery-codes"],
  ["account", (c) => c.account.signIns(), "GET", "account/sign-ins"],
  ["account", (c) => c.account.createCustomer({ type: "business", name: "Northwind Supplies BV" }), "POST", "account/customers"],
  ["account", (c) => c.account.acceptInvitation("tok"), "POST", "account/invitations/tok/accept"],

  ["blog", (c) => c.blog.posts.list(), "GET", "extensions/blog/posts"],
  ["blog", (c) => c.blog.posts.get("hello"), "GET", "extensions/blog/posts/hello"],
  ["blog", (c) => c.blog.categories.list(), "GET", "extensions/blog/categories"],
  ["blog", (c) => c.blog.categories.get(1), "GET", "extensions/blog/categories/1"],
  ["blog", (c) => c.blog.tags.list(), "GET", "extensions/blog/tags"],
  ["blog", (c) => c.blog.tags.get(1), "GET", "extensions/blog/tags/1"],
  ["knowledgebase", (c) => c.knowledgebase.articles.list(), "GET", "extensions/knowledgebase/articles"],
  ["knowledgebase", (c) => c.knowledgebase.articles.get(1), "GET", "extensions/knowledgebase/articles/1"],
  ["knowledgebase", (c) => c.knowledgebase.articles.feedback(1, { type: "like" }), "POST", "extensions/knowledgebase/articles/1/feedbacks"],
  ["knowledgebase", (c) => c.knowledgebase.passages("How do I return?"), "GET", "extensions/knowledgebase/passages", "question=How+do+I+return%3F"],
  ["knowledgebase", (c) => c.knowledgebase.categories.list(), "GET", "extensions/knowledgebase/categories"],
  ["knowledgebase", (c) => c.knowledgebase.categories.get(2), "GET", "extensions/knowledgebase/categories/2"],
  ["knowledgebase", (c) => c.knowledgebase.tags.list(), "GET", "extensions/knowledgebase/tags"],
  ["knowledgebase", (c) => c.knowledgebase.tags.get(3), "GET", "extensions/knowledgebase/tags/3"],
  ["bookings", (c) => c.bookings.events.list(), "GET", "extensions/bookings/events"],
  ["bookings", (c) => c.bookings.events.get(1), "GET", "extensions/bookings/events/1"],
  ["bookings", (c) => c.bookings.occurrences(1), "GET", "extensions/bookings/events/1/occurrences"],
  ["bookings", (c) => c.bookings.occurrence(1, 2), "GET", "extensions/bookings/events/1/occurrences/2"],
  ["bookings", (c) => c.bookings.locations.list(), "GET", "extensions/bookings/locations"],
  ["bookings", (c) => c.bookings.locations.get(3), "GET", "extensions/bookings/locations/3"],
  ["bookings", (c) => c.bookings.list(7), "GET", "extensions/bookings/customers/7/bookings"],
  ["bookings", (c) => c.bookings.get(5), "GET", "extensions/bookings/5"],
  ["bookings", (c) => c.bookings.cancel(5), "POST", "extensions/bookings/5/cancellation"],
  ["bookings", (c) => c.bookings.participants(5), "GET", "extensions/bookings/5/participants"],
  ["bookings", (c) => c.bookings.updateParticipant(5, 6, { lastName: "Maes" }), "PATCH", "extensions/bookings/5/participants/6"],
  ["bookings", (c) => c.bookings.rescheduleRequest("abc"), "GET", "extensions/bookings/reschedule-requests/token/abc"],
  ["bookings", (c) => c.bookings.completeReschedule("abc", "occ-1"), "POST", "extensions/bookings/reschedule-requests/token/abc/complete"],
  ["subscriptions", (c) => c.subscriptions.list(7), "GET", "extensions/subscriptions/customers/7"],
  ["subscriptions", (c) => c.subscriptions.get(7, 9), "GET", "extensions/subscriptions/customers/7/9"],
  ["subscriptions", (c) => c.subscriptions.quoteCancellation(7, 9, { timing: "period_end" }), "POST", "extensions/subscriptions/customers/7/9/cancellation"],
  ["subscriptions", (c) => c.subscriptions.cancel(7, 9, { quoteId: 11 }), "POST", "extensions/subscriptions/customers/7/9/cancellation"],
  ["subscriptions", (c) => c.subscriptions.withdrawCancellation(7, 9), "DELETE", "extensions/subscriptions/customers/7/9/cancellation"],
  ["subscriptions", (c) => c.subscriptions.options(7, 9), "GET", "extensions/subscriptions/customers/7/9/options"],
  ["subscriptions", (c) => c.subscriptions.quoteChange(7, 9, { toOfferId: 14, seats: 8 }), "POST", "extensions/subscriptions/customers/7/9/changes/quote"],
  ["subscriptions", (c) => c.subscriptions.change(7, 9, { quoteId: 12 }), "POST", "extensions/subscriptions/customers/7/9/changes"],
  ["subscriptions", (c) => c.subscriptions.cancelChange(7, 9, 12), "DELETE", "extensions/subscriptions/customers/7/9/changes/12"],
  ["metering", (c) => c.metering.usage(7), "GET", "extensions/metering/customers/7/usage"],
  ["metering", (c) => c.metering.subscriptionUsage(7, 9), "GET", "extensions/metering/customers/7/subscriptions/9/usage"],
  ["metering", (c) => c.metering.entitlements(7, 9), "GET", "extensions/metering/customers/7/subscriptions/9/entitlements"],
  ["metering", (c) => c.metering.grants(7, 9), "GET", "extensions/metering/customers/7/subscriptions/9/grants"],
  ["metering", (c) => c.metering.spendingLimits.list(7), "GET", "extensions/metering/customers/7/spending-limits"],
  ["metering", (c) => c.metering.spendingLimits.create(7, { currency: "EUR", amount: "200.00" }), "POST", "extensions/metering/customers/7/spending-limits"],
  ["metering", (c) => c.metering.spendingLimits.update(7, 5, { amount: "300.00" }), "PATCH", "extensions/metering/customers/7/spending-limits/5"],
  ["metering", (c) => c.metering.spendingLimits.delete(7, 5), "DELETE", "extensions/metering/customers/7/spending-limits/5"],
  ["metering", (c) => c.metering.topUps.list(7, { page: 2, limit: 10 }), "GET", "extensions/metering/customers/7/top-ups", "page=2&limit=10"],
  ["metering", (c) => c.metering.topUps.buy(7, { amount: "50.00", currency: "EUR" }), "POST", "extensions/metering/customers/7/top-ups"],
  ["metering", (c) => c.metering.autoTopUps.list(7), "GET", "extensions/metering/customers/7/auto-top-ups"],
  ["metering", (c) => c.metering.autoTopUps.save(7, { currency: "EUR", enabled: false }), "PUT", "extensions/metering/customers/7/auto-top-up"],
  ["affiliates", (c) => c.affiliates.getAffiliate(7), "GET", "extensions/affiliates/customers/7/affiliate"],
  ["affiliates", (c) => c.affiliates.setAffiliate(7, { affiliateCode: "A-1" }), "POST", "extensions/affiliates/customers/7/affiliate"],
  ["affiliates", (c) => c.affiliates.removeAffiliate(7), "DELETE", "extensions/affiliates/customers/7/affiliate"],
  ["affiliates", (c) => c.affiliates.lookupAffiliate(7, { code: "A-1" }), "GET", "extensions/affiliates/customers/7/affiliate/lookup", "code=A-1"],
  ["affiliates", (c) => c.affiliates.invitations(7), "GET", "extensions/affiliates/customers/7/affiliate/invitations"],
  ["affiliates", (c) => c.affiliates.acceptInvitation(7, 2), "POST", "extensions/affiliates/customers/7/affiliate/invitations/2/accept"],
  ["affiliates", (c) => c.affiliates.declineInvitation(7, 2), "POST", "extensions/affiliates/customers/7/affiliate/invitations/2/decline"],
  ["affiliates", (c) => c.affiliates.settlement(7), "GET", "extensions/affiliates/customers/7/affiliate-settlement"],
  ["affiliates", (c) => c.affiliates.updateSettlement(7, { mode: "credit" }), "PUT", "extensions/affiliates/customers/7/affiliate-settlement"],
  ["affiliates", (c) => c.affiliates.listClients(7), "GET", "extensions/affiliates/customers/7/affiliate-clients"],
  ["affiliates", (c) => c.affiliates.addClient(7, { clientCode: "C-1" }), "POST", "extensions/affiliates/customers/7/affiliate-clients"],
  ["affiliates", (c) => c.affiliates.createClientAccount(7, { name: "Northwind" }), "POST", "extensions/affiliates/customers/7/affiliate-clients/accounts"],
  ["affiliates", (c) => c.affiliates.inviteClientOwner(7, 8), "POST", "extensions/affiliates/customers/7/affiliate-clients/accounts/8/owner-invitation"],
  ["affiliates", (c) => c.affiliates.getClient(7, 2), "GET", "extensions/affiliates/customers/7/affiliate-clients/2"],
  ["affiliates", (c) => c.affiliates.removeClient(7, 2), "DELETE", "extensions/affiliates/customers/7/affiliate-clients/2"],
  ["affiliates", (c) => c.affiliates.updateClientBilling(7, 2, { billing: "affiliate" }), "PUT", "extensions/affiliates/customers/7/affiliate-clients/2/billing"],
  ["partners", (c) => c.partners.getPartner(7), "GET", "extensions/partners/customers/7/partner"],
  ["partners", (c) => c.partners.becomePartner(7), "POST", "extensions/partners/customers/7/partner"],
  ["partners", (c) => c.partners.listPartnerGrants(7), "GET", "extensions/partners/customers/7/partner/access-grants"],
  ["partners", (c) => c.partners.requestAccess(7, { clientCode: "C-1" }), "POST", "extensions/partners/customers/7/partner/access-grants"],
  ["partners", (c) => c.partners.getPartnerGrant(7, 3), "GET", "extensions/partners/customers/7/partner/access-grants/3"],
  ["partners", (c) => c.partners.assignPartnerGrant(7, 3, { assignments: [] }), "PUT", "extensions/partners/customers/7/partner/access-grants/3/assignments"],
  ["partners", (c) => c.partners.deletePartnerGrant(7, 3), "DELETE", "extensions/partners/customers/7/partner/access-grants/3"],
  ["partners", (c) => c.partners.createClient(7, { name: "Northwind" }), "POST", "extensions/partners/customers/7/partner/clients"],
  ["partners", (c) => c.partners.inviteClientOwner(7, 8), "POST", "extensions/partners/customers/7/partner/clients/8/owner-invitation"],
  ["partners", (c) => c.partners.listGrants(7), "GET", "extensions/partners/customers/7/access-grants"],
  ["partners", (c) => c.partners.grantAccess(7, { partnerCode: "P-1" }), "POST", "extensions/partners/customers/7/access-grants"],
  ["partners", (c) => c.partners.lookupPartner(7, { code: "P-1" }), "GET", "extensions/partners/customers/7/access-grants/partner-lookup", "code=P-1"],
  ["partners", (c) => c.partners.getGrant(7, 3), "GET", "extensions/partners/customers/7/access-grants/3"],
  ["partners", (c) => c.partners.approveGrant(7, 3), "POST", "extensions/partners/customers/7/access-grants/3/approve"],
  ["partners", (c) => c.partners.declineGrant(7, 3), "POST", "extensions/partners/customers/7/access-grants/3/decline"],
  ["partners", (c) => c.partners.narrowGrant(7, 3, { permissions: ["commerce.orders.view"] }), "POST", "extensions/partners/customers/7/access-grants/3/narrow"],
  ["partners", (c) => c.partners.deleteGrant(7, 3), "DELETE", "extensions/partners/customers/7/access-grants/3"],
  ["partners", (c) => c.partners.accessRequestPolicy(7), "GET", "extensions/partners/customers/7/access-request-policy"],
  ["partners", (c) => c.partners.updateAccessRequestPolicy(7, { policy: "approve" }), "PUT", "extensions/partners/customers/7/access-request-policy"],
];

const families = [...new Set(routes.map(([family]) => family))];

for (const family of families) {
  test(`routes: ${family}`, async () => {
    for (const [, call, method, expectedPath, expectedQuery] of routes.filter(([f]) => f === family)) {
      const { client, seen } = recording();
      await call(client);
      assert.equal(seen.length, 1, expectedPath);
      assert.equal(seen[0].method, method, expectedPath);
      assert.equal(seen[0].url.pathname, `/api/channel/v1/${expectedPath}`);
      if (expectedQuery !== undefined) {
        assert.equal(seen[0].url.search.slice(1), expectedQuery, expectedPath);
      }
    }
  });
}

/** Bodies of the sign-in, account and customer routes, as the platform's controllers validate them. */
const bodies = [
  [(c) => c.auth.sendMfaCode({ mfaToken: "m", method: "sms" }), { clientId: "client-1", mfaToken: "m", method: "sms" }],
  [(c) => c.auth.completeMfa({ mfaToken: "m", method: "recovery_code", code: "abcd-efgh" }), { grant_type: "mfa", client_id: "client-1", mfa_token: "m", method: "recovery_code", code: "abcd-efgh" }],
  [(c) => c.auth.exchangeAuthorizationCode({ code: "c", redirectUri: "https://shop.example.test/cb", codeVerifier: "v" }), { grant_type: "authorization_code", client_id: "client-1", code: "c", redirect_uri: "https://shop.example.test/cb", code_verifier: "v" }],
  [(c) => c.auth.signUp({ email: "a@example.test", password: "secret12", marketingTopics: ["newsletter"], consentText: "Yes" }), { email: "a@example.test", password: "secret12", marketingTopics: ["newsletter"], consentText: "Yes" }],
  [(c) => c.auth.confirmEmailVerification({ email: "a@example.test", code: "482913" }), { email: "a@example.test", code: "482913" }],
  [(c) => c.auth.confirmPasswordReset({ token: "t", uid: "u", password: "secret12" }), { token: "t", uid: "u", password: "secret12" }],
  [(c) => c.auth.socialProviders.authorize("google", { redirectUri: "https://shop.example.test/cb", codeChallenge: "c" }), { clientId: "client-1", redirectUri: "https://shop.example.test/cb", codeChallenge: "c", codeChallengeMethod: "S256" }],
  [(c) => c.commerce.customers.users.update(7, 4, { roleId: 2 }), { roleId: 2 }],
  [(c) => c.auth.socialProviders.authorize("google", { redirectUri: "https://shop.example.test/cb", codeChallenge: "c", state: "s", scope: "openid" }), { clientId: "client-1", redirectUri: "https://shop.example.test/cb", codeChallenge: "c", codeChallengeMethod: "S256", state: "s", scope: "openid" }],
  [(c) => c.commerce.customers.billingLink.create(7, { payerEmail: "payer@example.test", mode: "everything" }), { payerEmail: "payer@example.test", mode: "everything" }],
  [(c) => c.commerce.customers.billingClients.create(7, { customerEmail: "office@example.test" }), { customerEmail: "office@example.test" }],
  [(c) => c.commerce.customers.updateSettings(7, { "documents.deliveryMethod": "peppol" }), { settings: { "documents.deliveryMethod": "peppol" } }],
  [(c) => c.subscriptions.change(7, 9, { quoteId: "q1", promotionCodes: ["WELCOME10"] }), { quoteId: "q1", promotionCodes: ["WELCOME10"] }],
  [(c) => c.metering.spendingLimits.create(7, { subscriptionId: 9, currency: "EUR", amount: "200.00", warnAt: 80, onReach: "stop" }), { subscriptionId: 9, currency: "EUR", amount: "200.00", warnAt: 80, onReach: "stop" }],
  [(c) => c.metering.spendingLimits.update(7, 5, { amount: "300.00", warnAt: null }), { amount: "300.00", warnAt: null }],
  [(c) => c.metering.topUps.buy(7, { amount: "50.00", currency: "EUR" }), { amount: "50.00", currency: "EUR" }],
  [(c) => c.metering.autoTopUps.save(7, { currency: "EUR", enabled: true, below: "10.00", amount: "50.00", monthlyLimit: "200.00" }), { currency: "EUR", enabled: true, below: "10.00", amount: "50.00", monthlyLimit: "200.00" }],
];

test("request bodies match the platform", async () => {
  for (const [call, expected] of bodies) {
    const { client, seen } = recording();
    await call(client);
    assert.deepEqual(JSON.parse(seen[0].body), expected);
  }
});

/** Lists read their camelCase `_embedded` key, not another array of the answer. */
const embeddedKeys = [
  [(c) => c.account.recoveryCodes(), "userRecoveryCodes"],
  [(c) => c.account.passkeys.list(), "userPasskeys"],
  [(c) => c.auth.socialProviders.list(), "socialProviders"],
  [(c) => c.commerce.paymentMethods.list(), "paymentMethods"],
  [(c) => c.commerce.customers.users.list(7), "customerUsers"],
  [(c) => c.commerce.customers.billingClients.list(7), "billingLinks"],
  [(c) => c.blog.posts.list(), "blogPosts"],
  [(c) => c.bookings.occurrences(3), "bookingsEventOccurrences"],
  [(c) => c.bookings.list(7), "bookings"],
  [(c) => c.bookings.participants(5), "bookingsParticipants"],
  [(c) => c.partners.listGrants(7), "accessGrants"],
  [(c) => c.metering.grants(7, 9), "grants"],
  [(c) => c.metering.spendingLimits.list(7), "spendingLimits"],
  [(c) => c.metering.topUps.list(7), "topUps"],
  [(c) => c.metering.autoTopUps.list(7), "autoTopUps"],
  [(c) => c.commerce.customers.creditEntries(7), "creditEntries"],
];

test("lists read the camelCase _embedded key", async () => {
  for (const [call, key] of embeddedKeys) {
    const client = new ChannelClient({
      baseUrl: "https://shop.example.test",
      key: "pk_test",
      retries: false,
      fetcher: async () => new Response(JSON.stringify({ _embedded: { other: [{ id: 0 }], [key]: [{ id: 1 }] }, count: 1, _links: {} }), { status: 200, headers: { "content-type": "application/hal+json" } }),
    });
    const page = await call(client);
    assert.deepEqual(page.items.map((item) => item.id), [1], key);
  }
});

test("tracking sends the event with a timestamp and the visitor header", async () => {
  const { client, seen } = recording();
  await client.withContext({ visitorId: "648cd59e-8f79-40a7-a4de-1fb65b42c00c" }).tracking.event({ event: "page_view", url: "https://shop.example.test/" });
  const body = JSON.parse(seen[0].body);
  assert.equal(body.event, "page_view");
  assert.ok(!Number.isNaN(Date.parse(body.timestamp)));
  assert.equal(seen[0].headers.get("ominity-visitor"), "648cd59e-8f79-40a7-a4de-1fb65b42c00c");
});
