/**
 * `commerce/…`: catalogue, carts, checkout, orders, payments, customers and invoices.
 *
 * Routes marked "route contract §10.x" come from channel-api-clients.md §10 and were not built in the platform when
 * this was written; the others exist (`routes/api/channel.php`).
 */

import type { WithMeta } from "../../kit/meta.js";
import type { Page } from "../../kit/page.js";
import { GetParams, getQuery, ListParams, path } from "../../kit/query.js";
import type { EmptyResponse } from "../../kit/requester.js";
import type { BinaryResponse, RequestOptions } from "../../kit/transport.js";
import type {
  Address,
  BillingAccount,
  BillingLink,
  CreateAddressInput,
  AddressInput,
  Customer,
  CustomerGroup,
  CustomerInvitation,
  CustomerPermission,
  CustomerRole,
  CustomerSettings,
  CustomerUser,
  InvitationSent,
  Invoice,
  Mandate,
} from "../types/account.js";
import type { Id } from "../types/common.js";
import type {
  Cart,
  CartInput,
  CartItem,
  CartItemInput,
  Category,
  CheckoutInput,
  CreateCartInput,
  CreatedCart,
  CreatePaymentInput,
  Order,
  Payment,
  PaymentIssuer,
  PaymentMethod,
  Product,
  ProductGroup,
  ProductOffer,
  Review,
  ShippingMethod,
  VatNumberValidation,
} from "../types/commerce.js";
import type { ChannelInternals } from "./internals.js";

export class Products {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET commerce/products`: published products (`include=offers` for prices). */
  list(params?: ListParams, options?: RequestOptions): Promise<Page<Product>> {
    return this.c.http.list("commerce/products", "products", params, undefined, options);
  }

  /** `GET commerce/products/{product}`. */
  get(product: Id, params?: GetParams, options?: RequestOptions): Promise<WithMeta<Product>> {
    return this.c.http.get(path`commerce/products/${product}`, getQuery(params), options);
  }

  /** `GET commerce/products/{product}/offers`: active offers. */
  listOffers(product: Id, params?: ListParams, options?: RequestOptions): Promise<Page<ProductOffer>> {
    return this.c.http.list(path`commerce/products/${product}/offers`, "offers", params, undefined, options);
  }

  /** `GET commerce/products/{product}/offers/{offer}`. */
  getOffer(product: Id, offer: Id, params?: GetParams, options?: RequestOptions): Promise<WithMeta<ProductOffer>> {
    return this.c.http.get(path`commerce/products/${product}/offers/${offer}`, getQuery(params), options);
  }
}

export class Categories {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET commerce/categories`. */
  list(params?: ListParams, options?: RequestOptions): Promise<Page<Category>> {
    return this.c.http.list("commerce/categories", "categories", params, undefined, options);
  }

  /** `GET commerce/categories/{category}`. */
  get(category: Id, params?: GetParams, options?: RequestOptions): Promise<WithMeta<Category>> {
    return this.c.http.get(path`commerce/categories/${category}`, getQuery(params), options);
  }
}

export class ProductGroups {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET commerce/product-groups`. */
  list(params?: ListParams, options?: RequestOptions): Promise<Page<ProductGroup>> {
    return this.c.http.list("commerce/product-groups", "product_groups", params, undefined, options);
  }

  /** `GET commerce/product-groups/{productGroup}`. */
  get(productGroup: Id, params?: GetParams, options?: RequestOptions): Promise<WithMeta<ProductGroup>> {
    return this.c.http.get(path`commerce/product-groups/${productGroup}`, getQuery(params), options);
  }
}

export class Reviews {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET commerce/reviews`: published reviews of published products. */
  list(params?: ListParams, options?: RequestOptions): Promise<Page<Review>> {
    return this.c.http.list("commerce/reviews", "reviews", params, undefined, options);
  }

  /** `GET commerce/reviews/{review}`. */
  get(review: Id, params?: GetParams, options?: RequestOptions): Promise<WithMeta<Review>> {
    return this.c.http.get(path`commerce/reviews/${review}`, getQuery(params), options);
  }
}

export class CartItems {
  constructor(private readonly c: ChannelInternals) {}

  /** `POST commerce/carts/{cart}/items`. */
  add(cart: string, item: CartItemInput, options?: RequestOptions): Promise<WithMeta<CartItem>> {
    return this.c.http.post(path`commerce/carts/${cart}/items`, item, options);
  }

  /** `PATCH commerce/carts/{cart}/items/{item}`: the quantity (1–999). */
  update(cart: string, item: Id, input: { quantity: number }, options?: RequestOptions): Promise<WithMeta<CartItem>> {
    return this.c.http.patch(path`commerce/carts/${cart}/items/${item}`, input, options);
  }

  /** `DELETE commerce/carts/{cart}/items/{item}`. */
  delete(cart: string, item: Id, options?: RequestOptions): Promise<EmptyResponse> {
    return this.c.http.delete(path`commerce/carts/${cart}/items/${item}`, options);
  }
}

/**
 * Carts. The cart token of `create()` is kept by the client and sent as `Ominity-Cart-Token` on every
 * `commerce/carts/…` and `commerce/orders/…` call (and passed to `onCartToken`).
 */
export class Carts {
  readonly items: CartItems;

  constructor(private readonly c: ChannelInternals) {
    this.items = new CartItems(c);
  }

  /** `POST commerce/carts`: a cart in the request's currency; answers its token once. */
  async create(input: CreateCartInput, options?: RequestOptions): Promise<WithMeta<CreatedCart>> {
    const cart = await this.c.http.post<CreatedCart>("commerce/carts", input, options);
    if (typeof cart.token === "string" && cart.token !== "") {
      await this.c.rememberCartToken(cart.token, String(cart.id));
    }
    return cart;
  }

  /** `GET commerce/carts/{cart}`. */
  get(cart: string, params?: GetParams, options?: RequestOptions): Promise<WithMeta<Cart>> {
    return this.c.http.get(path`commerce/carts/${cart}`, getQuery(params), options);
  }

  /** `PATCH commerce/carts/{cart}`: details, addresses, shipping method, promotion codes. */
  update(cart: string, input: CartInput, options?: RequestOptions): Promise<WithMeta<Cart>> {
    return this.c.http.patch(path`commerce/carts/${cart}`, input, options);
  }

  /** `GET commerce/carts/{cart}/shipping-methods`: the methods this cart can use. */
  shippingMethods(cart: string, options?: RequestOptions): Promise<Page<ShippingMethod>> {
    return this.c.http.list(path`commerce/carts/${cart}/shipping-methods`, "shipping_methods", undefined, undefined, options);
  }

  /**
   * `POST commerce/carts/{cart}/checkout`: the order, priced on the server. Needs an `Idempotency-Key` (generated;
   * pass `options.idempotencyKey` to retry a checkout yourself: one order per key).
   */
  checkout(cart: string, input: CheckoutInput = {}, options?: RequestOptions): Promise<WithMeta<Order>> {
    return this.c.http.post(path`commerce/carts/${cart}/checkout`, input, options);
  }
}

export class PaymentMethods {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET commerce/payment-methods`: the channel's methods that apply. */
  list(options?: RequestOptions): Promise<Page<PaymentMethod>> {
    return this.c.http.list("commerce/payment-methods", "payment_methods", undefined, undefined, options);
  }

  /** `GET commerce/payment-methods/{method}/issuers`. Source: route contract §10.5. */
  issuers(method: string, options?: RequestOptions): Promise<Page<PaymentIssuer>> {
    return this.c.http.list(path`commerce/payment-methods/${method}/issuers`, "issuers", undefined, undefined, options);
  }
}

export class OrderPayments {
  constructor(private readonly c: ChannelInternals) {}

  /**
   * `POST commerce/orders/{order}/payments`: pays the unpaid amount; redirect to `_links.checkout.href`. Needs an
   * `Idempotency-Key` (generated).
   */
  create(order: Id, input: CreatePaymentInput, options?: RequestOptions): Promise<WithMeta<Payment>> {
    return this.c.http.post(path`commerce/orders/${order}/payments`, input, options);
  }

  /** `GET commerce/orders/{order}/payments`. Source: route contract §10.5. */
  list(order: Id, params?: ListParams, options?: RequestOptions): Promise<Page<Payment>> {
    return this.c.http.list(path`commerce/orders/${order}/payments`, "payments", params, undefined, options);
  }

  /** `GET commerce/orders/{order}/payments/{payment}`. Source: route contract §10.5. */
  get(order: Id, payment: Id, options?: RequestOptions): Promise<WithMeta<Payment>> {
    return this.c.http.get(path`commerce/orders/${order}/payments/${payment}`, undefined, options);
  }
}

export class Orders {
  readonly payments: OrderPayments;

  constructor(private readonly c: ChannelInternals) {
    this.payments = new OrderPayments(c);
  }

  /** `GET commerce/orders/{order}`: by the cart token or the signed-in user. */
  get(order: Id, params?: GetParams, options?: RequestOptions): Promise<WithMeta<Order>> {
    return this.c.http.get(path`commerce/orders/${order}`, getQuery(params), options);
  }

  /** `POST commerce/orders/{order}/cancellation`: unpaid, unfulfilled orders. Source: route contract §10.4. */
  cancel(order: Id, options?: RequestOptions): Promise<WithMeta<Order>> {
    return this.c.http.post(path`commerce/orders/${order}/cancellation`, undefined, options);
  }
}

export class CustomerAddresses {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET commerce/customers/{customer}/addresses`. */
  list(customer: Id, options?: RequestOptions): Promise<Page<Address>> {
    return this.c.http.list(path`commerce/customers/${customer}/addresses`, "addresses", undefined, undefined, options);
  }

  /** `POST commerce/customers/{customer}/addresses`. */
  create(customer: Id, input: CreateAddressInput, options?: RequestOptions): Promise<WithMeta<Address>> {
    return this.c.http.post(path`commerce/customers/${customer}/addresses`, input, options);
  }

  /** `GET commerce/customers/{customer}/addresses/{address}`. */
  get(customer: Id, address: Id, options?: RequestOptions): Promise<WithMeta<Address>> {
    return this.c.http.get(path`commerce/customers/${customer}/addresses/${address}`, undefined, options);
  }

  /** `PATCH commerce/customers/{customer}/addresses/{address}`. */
  update(customer: Id, address: Id, input: AddressInput, options?: RequestOptions): Promise<WithMeta<Address>> {
    return this.c.http.patch(path`commerce/customers/${customer}/addresses/${address}`, input, options);
  }

  /** `DELETE commerce/customers/{customer}/addresses/{address}`. */
  delete(customer: Id, address: Id, options?: RequestOptions): Promise<EmptyResponse> {
    return this.c.http.delete(path`commerce/customers/${customer}/addresses/${address}`, options);
  }
}

/** Billing through another customer (billing.md §11). */
export class CustomerBillingLink {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET commerce/customers/{customer}/billing-link`. */
  get(customer: Id, options?: RequestOptions): Promise<WithMeta<BillingLink>> {
    return this.c.http.get(path`commerce/customers/${customer}/billing-link`, undefined, options);
  }

  /** `POST commerce/customers/{customer}/billing-link`: invites a payer by email. */
  create(customer: Id, input: { payer_email: string; mode?: "ordered_by_payer" | "everything" }, options?: RequestOptions): Promise<WithMeta<InvitationSent>> {
    return this.c.http.post(path`commerce/customers/${customer}/billing-link`, input, options);
  }

  /** `DELETE commerce/customers/{customer}/billing-link`. */
  delete(customer: Id, options?: RequestOptions): Promise<WithMeta<BillingLink>> {
    return this.c.http.delete(path`commerce/customers/${customer}/billing-link`, options);
  }

  /** `POST commerce/customers/{customer}/billing-link/invitations/{link}/accept`. */
  acceptInvitation(customer: Id, link: Id, options?: RequestOptions): Promise<WithMeta<BillingLink>> {
    return this.c.http.post(path`commerce/customers/${customer}/billing-link/invitations/${link}/accept`, undefined, options);
  }

  /** `POST commerce/customers/{customer}/billing-link/invitations/{link}/decline`. */
  declineInvitation(customer: Id, link: Id, options?: RequestOptions): Promise<WithMeta<BillingLink>> {
    return this.c.http.post(path`commerce/customers/${customer}/billing-link/invitations/${link}/decline`, undefined, options);
  }
}

/** The customers a payer pays for (billing.md §11). */
export class CustomerBillingClients {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET commerce/customers/{customer}/billing-clients` (`status` filters). */
  list(customer: Id, params?: { status?: string }, options?: RequestOptions): Promise<Page<BillingLink>> {
    return this.c.http.list(path`commerce/customers/${customer}/billing-clients`, "billing_links", undefined, { status: params?.status }, options);
  }

  /** `POST commerce/customers/{customer}/billing-clients`: by customer code (a link) or email (an invitation). */
  create(
    customer: Id,
    input: { customer_code?: string; customer_email?: string; mode?: "ordered_by_payer" | "everything" },
    options?: RequestOptions,
  ): Promise<WithMeta<BillingLink | InvitationSent>> {
    return this.c.http.post(path`commerce/customers/${customer}/billing-clients`, input, options);
  }

  /** `GET commerce/customers/{customer}/billing-clients/{link}`. */
  get(customer: Id, link: Id, options?: RequestOptions): Promise<WithMeta<BillingLink>> {
    return this.c.http.get(path`commerce/customers/${customer}/billing-clients/${link}`, undefined, options);
  }

  /** `PATCH commerce/customers/{customer}/billing-clients/{link}`. */
  update(customer: Id, link: Id, input: { mode: "ordered_by_payer" | "everything" }, options?: RequestOptions): Promise<WithMeta<BillingLink>> {
    return this.c.http.patch(path`commerce/customers/${customer}/billing-clients/${link}`, input, options);
  }

  /** `DELETE commerce/customers/{customer}/billing-clients/{link}`. */
  delete(customer: Id, link: Id, options?: RequestOptions): Promise<WithMeta<BillingLink>> {
    return this.c.http.delete(path`commerce/customers/${customer}/billing-clients/${link}`, options);
  }

  /** `POST commerce/customers/{customer}/billing-clients/{link}/accept`. */
  accept(customer: Id, link: Id, options?: RequestOptions): Promise<WithMeta<BillingLink>> {
    return this.c.http.post(path`commerce/customers/${customer}/billing-clients/${link}/accept`, undefined, options);
  }

  /** `POST commerce/customers/{customer}/billing-clients/{link}/decline`. */
  decline(customer: Id, link: Id, options?: RequestOptions): Promise<WithMeta<BillingLink>> {
    return this.c.http.post(path`commerce/customers/${customer}/billing-clients/${link}/decline`, undefined, options);
  }
}

/** Members of a customer. Source: route contract §10.4. */
export class CustomerUsers {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET commerce/customers/{customer}/users`. */
  list(customer: Id, params?: ListParams, options?: RequestOptions): Promise<Page<CustomerUser>> {
    return this.c.http.list(path`commerce/customers/${customer}/users`, "users", params, undefined, options);
  }

  /** `PATCH commerce/customers/{customer}/users/{user}` (role, permissions). */
  update(customer: Id, user: Id, input: Record<string, unknown>, options?: RequestOptions): Promise<WithMeta<CustomerUser>> {
    return this.c.http.patch(path`commerce/customers/${customer}/users/${user}`, input, options);
  }

  /** `DELETE commerce/customers/{customer}/users/{user}`. */
  delete(customer: Id, user: Id, options?: RequestOptions): Promise<EmptyResponse> {
    return this.c.http.delete(path`commerce/customers/${customer}/users/${user}`, options);
  }
}

/** Invitations to join a customer. Source: route contract §10.4. */
export class CustomerInvitations {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET commerce/customers/{customer}/invitations`. */
  list(customer: Id, params?: ListParams, options?: RequestOptions): Promise<Page<CustomerInvitation>> {
    return this.c.http.list(path`commerce/customers/${customer}/invitations`, "invitations", params, undefined, options);
  }

  /** `POST commerce/customers/{customer}/invitations` (email, role). */
  create(customer: Id, input: { email: string; [key: string]: unknown }, options?: RequestOptions): Promise<WithMeta<CustomerInvitation>> {
    return this.c.http.post(path`commerce/customers/${customer}/invitations`, input, options);
  }

  /** `DELETE commerce/customers/{customer}/invitations/{invitation}`. */
  delete(customer: Id, invitation: Id, options?: RequestOptions): Promise<EmptyResponse> {
    return this.c.http.delete(path`commerce/customers/${customer}/invitations/${invitation}`, options);
  }
}

/** Mandates of a customer. Source: route contract §10.4. */
export class CustomerMandates {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET commerce/customers/{customer}/mandates`. */
  list(customer: Id, params?: ListParams, options?: RequestOptions): Promise<Page<Mandate>> {
    return this.c.http.list(path`commerce/customers/${customer}/mandates`, "mandates", params, undefined, options);
  }

  /** `GET commerce/customers/{customer}/mandates/{mandate}`. */
  get(customer: Id, mandate: Id, options?: RequestOptions): Promise<WithMeta<Mandate>> {
    return this.c.http.get(path`commerce/customers/${customer}/mandates/${mandate}`, undefined, options);
  }

  /** `DELETE commerce/customers/{customer}/mandates/{mandate}`. */
  delete(customer: Id, mandate: Id, options?: RequestOptions): Promise<EmptyResponse> {
    return this.c.http.delete(path`commerce/customers/${customer}/mandates/${mandate}`, options);
  }
}

/** Payments of a customer. Source: route contract §10.4. */
export class CustomerPayments {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET commerce/customers/{customer}/payments`. */
  list(customer: Id, params?: ListParams, options?: RequestOptions): Promise<Page<Payment>> {
    return this.c.http.list(path`commerce/customers/${customer}/payments`, "payments", params, undefined, options);
  }

  /** `GET commerce/customers/{customer}/payments/{payment}`. */
  get(customer: Id, payment: Id, options?: RequestOptions): Promise<WithMeta<Payment>> {
    return this.c.http.get(path`commerce/customers/${customer}/payments/${payment}`, undefined, options);
  }
}

/** The customers the signed-in user acts for (send one as `customer` / `Ominity-Customer`). */
export class Customers {
  readonly addresses: CustomerAddresses;
  readonly billingLink: CustomerBillingLink;
  readonly billingClients: CustomerBillingClients;
  readonly users: CustomerUsers;
  readonly invitations: CustomerInvitations;
  readonly mandates: CustomerMandates;
  readonly payments: CustomerPayments;

  constructor(private readonly c: ChannelInternals) {
    this.addresses = new CustomerAddresses(c);
    this.billingLink = new CustomerBillingLink(c);
    this.billingClients = new CustomerBillingClients(c);
    this.users = new CustomerUsers(c);
    this.invitations = new CustomerInvitations(c);
    this.mandates = new CustomerMandates(c);
    this.payments = new CustomerPayments(c);
  }

  /** `GET commerce/customers/{customer}`. */
  get(customer: Id, params?: GetParams, options?: RequestOptions): Promise<WithMeta<Customer>> {
    return this.c.http.get(path`commerce/customers/${customer}`, getQuery(params), options);
  }

  /** `PATCH commerce/customers/{customer}`. Source: route contract §10.4. */
  update(customer: Id, input: Record<string, unknown>, options?: RequestOptions): Promise<WithMeta<Customer>> {
    return this.c.http.patch(path`commerce/customers/${customer}`, input, options);
  }

  /** `GET commerce/customers/{customer}/orders`. */
  orders(customer: Id, params?: ListParams, options?: RequestOptions): Promise<Page<Order>> {
    return this.c.http.list(path`commerce/customers/${customer}/orders`, "orders", params, undefined, options);
  }

  /** `GET commerce/customers/{customer}/invoices`: issued invoices. */
  invoices(customer: Id, params?: ListParams, options?: RequestOptions): Promise<Page<Invoice>> {
    return this.c.http.list(path`commerce/customers/${customer}/invoices`, "invoices", params, undefined, options);
  }

  /** `GET commerce/customers/{customer}/settings`: the settings the customer may edit. */
  settings(customer: Id, options?: RequestOptions): Promise<WithMeta<CustomerSettings>> {
    return this.c.http.get(path`commerce/customers/${customer}/settings`, undefined, options);
  }

  /** `PATCH commerce/customers/{customer}/settings`: `{ key: value }`, null for what applies without one. */
  updateSettings(customer: Id, settings: Record<string, unknown>, options?: RequestOptions): Promise<WithMeta<CustomerSettings>> {
    return this.c.http.patch(path`commerce/customers/${customer}/settings`, { settings }, options);
  }

  /** `GET commerce/customers/{customer}/billing-account`. */
  billingAccount(customer: Id, options?: RequestOptions): Promise<WithMeta<BillingAccount>> {
    return this.c.http.get(path`commerce/customers/${customer}/billing-account`, undefined, options);
  }

  /** `GET commerce/customers/{customer}/roles`. Source: route contract §10.4. */
  roles(customer: Id, options?: RequestOptions): Promise<Page<CustomerRole>> {
    return this.c.http.list(path`commerce/customers/${customer}/roles`, "roles", undefined, undefined, options);
  }

  /** `GET commerce/customers/{customer}/groups`. Source: route contract §10.4. */
  groups(customer: Id, options?: RequestOptions): Promise<Page<CustomerGroup>> {
    return this.c.http.list(path`commerce/customers/${customer}/groups`, "groups", undefined, undefined, options);
  }
}

export class Invoices {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET commerce/invoices/{invoice}`. */
  get(invoice: Id, options?: RequestOptions): Promise<WithMeta<Invoice>> {
    return this.c.http.get(path`commerce/invoices/${invoice}`, undefined, options);
  }

  /** `GET commerce/invoices/{invoice}/pdf`. */
  pdf(invoice: Id, options?: RequestOptions): Promise<BinaryResponse> {
    return this.c.http.binary(path`commerce/invoices/${invoice}/pdf`, "application/pdf", undefined, options);
  }
}

export class Commerce {
  readonly products: Products;
  readonly categories: Categories;
  readonly productGroups: ProductGroups;
  readonly reviews: Reviews;
  readonly carts: Carts;
  readonly paymentMethods: PaymentMethods;
  readonly orders: Orders;
  readonly customers: Customers;
  readonly invoices: Invoices;

  constructor(private readonly c: ChannelInternals) {
    this.products = new Products(c);
    this.categories = new Categories(c);
    this.productGroups = new ProductGroups(c);
    this.reviews = new Reviews(c);
    this.carts = new Carts(c);
    this.paymentMethods = new PaymentMethods(c);
    this.orders = new Orders(c);
    this.customers = new Customers(c);
    this.invoices = new Invoices(c);
  }

  /** `GET commerce/customer-permissions`: the permissions a customer role can hold. Source: route contract §10.4. */
  customerPermissions(options?: RequestOptions): Promise<Page<CustomerPermission>> {
    return this.c.http.list("commerce/customer-permissions", "permissions", undefined, undefined, options);
  }

  /** `GET commerce/vat-numbers/{number}`: validation (cached, rate-limited). Source: route contract §10.5. */
  validateVatNumber(number: string, options?: RequestOptions): Promise<WithMeta<VatNumberValidation>> {
    return this.c.http.get(path`commerce/vat-numbers/${number}`, undefined, options);
  }
}
