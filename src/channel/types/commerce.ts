/**
 * Catalogue, cart, checkout, orders and payments.
 */

import type { HalResource, Money, PostalAddress, RouteRefs } from "./common.js";

export interface ProductOffer extends HalResource {
  id: number;
  productId: number;
  type: string;
  purchasable: boolean;
  quantity: number | null;
  key: string | null;
  isDefault: boolean;
  label: string | null;
  description: string | null;
  position: number;
  /** Prices for the visitor (currency, tax display, customer); keys are camelCase (`unitAmount`). */
  terms: Record<string, unknown> | null;
}

export interface Product extends HalResource {
  id: number;
  sku: string | null;
  ean: string | null;
  mpn: string | null;
  title: string;
  shortTitle: string | null;
  coverImage: unknown;
  additionalImages: unknown[];
  shortDescription: string | null;
  description: string | null;
  bulletpoints: string[] | null;
  boxContent: string[] | null;
  type: string;
  condition: string | null;
  categoryId: number | null;
  stock: number | null;
  isBackorderAllowed: boolean;
  routes: RouteRefs;
  offers?: ProductOffer[] | undefined;
  measurements: Record<string, unknown> | null;
  reviews: Record<string, unknown> | null;
  publishedAt: string | null;
  videos: unknown[];
  updatedAt: string;
}

export interface Category extends HalResource {
  id: number;
  parentId: number | null;
  name: string;
  slug: string;
  fullSlug: string;
  description: string | null;
  coverImage: unknown;
  routes: RouteRefs;
  productsCount?: number | undefined;
  updatedAt: string;
}

export interface ProductGroup extends HalResource {
  id: number;
  label: string;
  type: string;
  order: number;
  isReviewsGrouped: boolean;
}

export interface Review extends HalResource {
  id: number;
  productId: number;
  name: string;
  title: string | null;
  content: string | null;
  rating: number;
  media: unknown[];
  ageGroup: string | null;
  country: string | null;
  createdAt: string;
}

export interface CartItem extends HalResource {
  id: number;
  productId: number;
  productOfferId: number | null;
  quantity: number;
  unitAmount: Money;
  discountAmount: Money;
  taxAmount: Money;
  totalAmount: Money;
  isShippingRequired: boolean;
}

export interface Cart extends HalResource {
  id: string;
  status: string;
  languageId: number | null;
  email: string | null;
  companyName: string | null;
  companyVat: string | null;
  billingAddress: PostalAddress | null;
  shippingAddress: PostalAddress | null;
  subtotalAmount: Money;
  shippingAmount: Money;
  discountAmount: Money;
  taxAmount: Money;
  totalAmount: Money;
  country: string;
  currency: string;
  isShippingRequired: boolean;
  shippingMethodId: string | null;
  isTaxExempt: boolean;
  items: CartItem[];
  totalQuantity: number;
  promotionCodes: string[];
  updatedAt: string;
  createdAt: string;
}

/** `POST commerce/carts` answers the cart token once; the client keeps it and sends it as `Ominity-Cart-Token`. */
export interface CreatedCart extends Cart {
  token: string;
}

export interface CartItemInput {
  productId: number;
  productOfferId?: number | undefined;
  /** 1–999. */
  quantity?: number | undefined;
}

export interface CartInput {
  /** ISO 3166-1 alpha-2; required to create a cart. */
  country?: string | undefined;
  email?: string | null | undefined;
  companyName?: string | null | undefined;
  companyVat?: string | null | undefined;
  shippingMethodId?: string | null | undefined;
  /** At most 10. */
  promotionCodes?: string[] | undefined;
  billingAddress?: PostalAddress | null | undefined;
  shippingAddress?: PostalAddress | null | undefined;
  /** At most 100 (create only). */
  items?: CartItemInput[] | undefined;
}

export interface CreateCartInput extends CartInput {
  country: string;
}

export interface CheckoutInput {
  email?: string | undefined;
  /** At most 2000 characters. */
  notes?: string | undefined;
}

export interface DeliveryTime {
  id: number;
  name: string;
  minimum: number;
  maximum: number;
  unit: string;
}

export interface ShippingMethod extends HalResource {
  id: string;
  name: string;
  description: string | null;
  subtotalAmount: Money;
  taxAmount: Money;
  totalAmount: Money;
  taxRate: string | number;
}

/** An issuer of a payment method (iDEAL's banks); pass its `id` as `issuerId` when paying. */
export interface PaymentIssuer extends HalResource {
  id: number;
  paymentmethodId: number;
  /** The gateway's issuer key. */
  issuer: string;
  name: string;
  icon: string | null;
}

export interface PaymentMethod extends HalResource {
  id: number;
  method: string;
  label: string;
  icon: string | null;
  minimumAmount: Money | null;
  maximumAmount: Money | null;
  issuers: PaymentIssuer[] | null;
  features: string[];
}

export interface OrderLine {
  id: number;
  type: string;
  orderable: unknown;
  offerType: string | null;
  status: string;
  quantity: number;
  unitPrice: Money;
  discountAmount: Money;
  totalAmount: Money;
  vatRate: string | number;
  vatAmount: Money;
  /** What the line was ordered with, keys in camelCase (`product.offerId`, `product.packSize`). */
  metadata: Record<string, unknown> | null;
  [key: string]: unknown;
}

export interface Order extends HalResource {
  id: number;
  number: string;
  status: string;
  companyName: string | null;
  companyVat: string | null;
  billingAddress: PostalAddress | null;
  shippingAddress: PostalAddress | null;
  subtotalAmount: Money;
  shipping: Record<string, unknown> | null;
  shippingAmount: Money;
  discountAmount: Money;
  vatAmount: Money;
  totalAmount: Money;
  lines: OrderLine[];
  promotionCodes: string[];
  shippingMethodId: string | null;
  isTaxExempt: boolean;
  notes: string | null;
  createdAt: string;
  payments?: Payment[] | undefined;
  paidBy?: unknown;
}

/** A payment; redirect the visitor to `_links.checkout.href`. */
export interface Payment extends HalResource {
  id: number | string;
  paymentmethodId: string | null;
  status: string;
  type: string;
  amount: Money;
  description: string | null;
  expiresAt: string | null;
  completedAt: string | null;
  details: Record<string, unknown> | null;
}

export interface CreatePaymentInput {
  /** One of `commerce.paymentMethods.list()`. */
  paymentMethodId: number;
  /** One of `commerce.paymentMethods.issuers()`. */
  issuerId?: number | undefined;
  /** Must be on one of the channel's domains or an origin the key lists. */
  redirectUrl: string;
}

/**
 * `GET commerce/vat-numbers/{number}`. No company name or address: the check keeps only validity.
 */
export interface VatNumberValidation extends HalResource {
  resource?: "vat_validation" | undefined;
  /** Normalised: upper case, without spaces, dots or dashes. */
  vatNumber: string;
  /** ISO 3166-1 alpha-2 (`EL` numbers answer `GR`). */
  countryCode: string;
  isValid: boolean;
  /** Whether checkout exempts orders with this number from VAT. */
  isTaxExempt: boolean;
  /** When VIES last checked it; null when the installation does not check with VIES. */
  validatedAt: string | null;
}
