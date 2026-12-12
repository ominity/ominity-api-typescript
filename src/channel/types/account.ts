/**
 * The signed-in account, its customers and what it manages for them.
 */

import type { HalResource, Money, PostalAddress } from "./common.js";

export interface Account extends HalResource {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  /** E.164. */
  phone: string | null;
  phoneVerifiedAt: string | null;
  avatar: string | null;
  language: string | null;
  isMfaEnabled: boolean;
}

export interface UpdateAccountInput {
  firstName?: string | undefined;
  lastName?: string | undefined;
  language?: string | undefined;
  /** E.164, or null to remove it. */
  phone?: string | null | undefined;
}

export interface Customer extends HalResource {
  id: number;
  type: string;
  name: string;
  email: string | null;
  phone: string | null;
  companyVat: string | null;
  billingAddress: PostalAddress | null;
  shippingAddress: PostalAddress | null;
  isTaxExempt: boolean;
  ownerId: number | null;
  updatedAt: string;
  createdAt: string;
}

export interface Address extends HalResource {
  id: number;
  customerId: number;
  firstName: string | null;
  lastName: string | null;
  street: string;
  number: string | null;
  additional: string | null;
  postalCode: string;
  city: string;
  region: string | null;
  country: string;
  updatedAt: string;
}

export interface AddressInput {
  firstName?: string | null | undefined;
  lastName?: string | null | undefined;
  street?: string | undefined;
  number?: string | undefined;
  additional?: string | null | undefined;
  postalCode?: string | undefined;
  city?: string | undefined;
  region?: string | null | undefined;
  country?: string | undefined;
}

export interface CreateAddressInput extends AddressInput {
  street: string;
  number: string;
  postalCode: string;
  city: string;
  country: string;
}

export interface InvoiceLine {
  id: number;
  title: string;
  description: string | null;
  quantity: number;
  unitPrice: Money;
  discountAmount: Money;
  vatAmount: Money;
  totalAmount: Money;
  vatRate: string | number;
  type: string;
  [key: string]: unknown;
}

export interface Invoice extends HalResource {
  id: number;
  customerId: number;
  number: string;
  status: string;
  email: string | null;
  companyName: string | null;
  companyVat: string | null;
  billingAddress: PostalAddress | null;
  subtotalAmount: Money;
  discountAmount: Money;
  vatAmount: Money;
  totalAmount: Money;
  amountPaid: Money;
  lines: InvoiceLine[];
  isTaxExempt: boolean;
  notes: string | null;
  invoicedAt: string | null;
  dueAt: string | null;
  paidAt: string | null;
}

export interface CustomerSetting {
  /** Dotted, camelCase per part (`documents.deliveryMethod`); the key to send to `updateSettings()`. */
  key: string;
  label: string;
  description: string | null;
  type: string;
  options: unknown[] | null;
  min: number | null;
  max: number | null;
  unit: string | null;
  ownValue: unknown;
  inherited: { value: unknown; valueLabel: string | null } | null;
  [key: string]: unknown;
}

export interface CustomerSettings extends HalResource {
  settings: CustomerSetting[];
}

export interface Passkey extends HalResource {
  id: number;
  name: string;
  authenticator: string | null;
  isSynced: boolean;
  transports: string[];
  lastUsedAt: string | null;
  createdAt: string;
}

export interface PasskeyRegistrationChallenge {
  challengeId: string;
  expiresAt: string;
  /** `PublicKeyCredentialCreationOptions` as JSON, for `navigator.credentials.create()`. */
  publicKey: Record<string, unknown>;
  [key: string]: unknown;
}

export interface ContactTopic {
  key: string;
  name: string;
  media: string[];
  subscribed: Record<string, boolean>;
  [key: string]: unknown;
}

export interface ContactPreferences extends HalResource {
  email: string | null;
  phone: string | null;
  language: string | null;
  topics: ContactTopic[];
}

export interface BillingLink extends HalResource {
  id: number;
  status: string;
  mode: "ordered_by_payer" | "everything" | string;
  paymentFailure: unknown;
  invitedBy: unknown;
  managed: boolean;
  customer: unknown;
  payer: unknown;
  acceptedAt: string | null;
  endedAt: string | null;
  endReason: string | null;
  createdAt: string;
}

export interface BillingAccount extends HalResource {
  policy: unknown;
  settings: unknown;
  nextInvoiceAt: string | null;
  open: Array<{ currency: string; value: string; orders: number }>;
}

/** `202 {status: "sent"}` when an invitation went out by email. */
export interface InvitationSent {
  status: "sent";
  [key: string]: unknown;
}

/** `PATCH commerce/customers/{customer}`: only what is sent changes; only the owner may change `ownerId`. */
export interface UpdateCustomerInput {
  type?: "business" | "private" | (string & {}) | undefined;
  name?: string | null | undefined;
  email?: string | null | undefined;
  /** International format; stored in E.164. */
  phone?: string | null | undefined;
  companyVat?: string | null | undefined;
  /** A member's user id. */
  ownerId?: number | undefined;
  /** One of the customer's addresses. */
  billingAddressId?: number | null | undefined;
  shippingAddressId?: number | null | undefined;
}

/** `POST account/customers`: a self-service customer the user owns. */
export interface CreateCustomerInput {
  /** `business` (default) or `private`. */
  type?: "business" | "private" | (string & {}) | undefined;
  /** The company name; required for a business. */
  name?: string | null | undefined;
}

/** `POST account/phone/verification` (202). */
export interface PhoneVerificationSent {
  expiresAt: string;
  [key: string]: unknown;
}

/** `POST account/phone/verify`. */
export interface PhoneVerified {
  /** E.164. */
  phone: string | null;
  phoneVerified: boolean;
  [key: string]: unknown;
}

/**
 * A two-factor method of the account (`userMfaMethods`): the ones it has (on, or being set up) and the ones it can
 * add (`isEnabled: false`, no dates).
 */
export interface MfaMethod extends HalResource {
  method: "authenticator" | "email" | "sms" | (string & {});
  isEnabled: boolean;
  verifiedAt: string | null;
  lastUsedAt: string | null;
  lastSentAt: string | null;
  /** For `authenticator` while it is being set up: the QR code, the `otpauth://` URI and the secret. */
  details?: { qrCode?: string; uri?: string; secret?: string; [key: string]: unknown } | null | undefined;
}

/** A recovery code (`userRecoveryCodes`): masked except right after `regenerateRecoveryCodes()`. */
export interface RecoveryCode extends HalResource {
  id: number;
  code: string;
  usedAt: string | null;
  createdAt: string;
}

/** The answer of `POST account/recovery-codes` (201): the new codes, in full, the only time they are shown. */
export interface RecoveryCodeList extends HalResource {
  count: number;
  _embedded: { userRecoveryCodes: RecoveryCode[]; [key: string]: unknown };
}

/** A sign-in of the account (`userLogins`), newest first. */
export interface SignInActivity extends HalResource {
  id: number;
  channelId: number | null;
  /** `password`, `email_code`, `passkey`, `social`, … */
  method: string | null;
  location: string | null;
  device: string | null;
  browser: string | null;
  createdAt: string;
}

/** A member of a customer (`customerUsers`). */
export interface CustomerUser extends HalResource {
  userId: number;
  customerId: number;
  roleId: number | null;
  isOwner: boolean;
  /** The member's effective permissions on this channel. */
  permissions: string[];
  firstName: string | null;
  lastName: string | null;
  email: string;
  avatar: string | null;
  updatedAt: string;
  createdAt: string;
}

/** An invitation to join a customer (`customerUserInvitations`). */
export interface CustomerInvitation extends HalResource {
  id: number;
  customerId: number;
  roleId: number | null;
  email: string;
  makesOwner: boolean;
  existingUser: boolean;
  requiresAccountCreation: boolean;
  status: "pending" | "accepted" | "revoked" | "expired" | (string & {});
  expiresAt: string | null;
  acceptedAt: string | null;
  revokedAt: string | null;
  updatedAt: string;
  createdAt: string;
}

/** `POST commerce/customers/{customer}/invitations`. */
export interface CreateCustomerInvitationInput {
  email: string;
  /** A role the channel offers (`customers.roles()`). */
  roleId: number;
  /** The storefront's accept page, on one of the channel's domains; `{token}` is replaced by the invitation token. */
  acceptUrl: string;
  /** The email's language; the request's by default. */
  language?: string | undefined;
}

/** A role the channel offers to customers (`customerUserRoles`). */
export interface CustomerRole extends HalResource {
  id: number;
  key: string;
  name: string;
  description: string;
  permissions: string[];
  isAssignable: boolean;
}

/** `GET commerce/customer-permissions`: every permission a role can hold, grouped. */
export interface CustomerPermissionCatalog extends HalResource {
  resource: "customer_user_permission_catalog";
  groups: Array<{ key: string; name: string; [key: string]: unknown }>;
  permissions: CustomerPermission[];
}

export interface CustomerPermission {
  key: string;
  group: string;
  name: string;
  [key: string]: unknown;
}

/** A group of a customer (`customerGroups`): names only. */
export interface CustomerGroup extends HalResource {
  id: number;
  name: string;
}

/** A mandate of a customer (recurring payments). */
export interface Mandate extends HalResource {
  id: number;
  customerId: number;
  paymentmethodId: number;
  imageUrl: string | null;
  status: string;
  isDefault: boolean;
  details: Record<string, unknown> | null;
  signedAt: string | null;
  createdAt: string;
}
