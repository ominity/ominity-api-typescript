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

// ---- Route contract §10.3 / §10.4 (not built in the platform when this was written) ----

/** Source: route contract §10.3. */
export interface MfaMethod extends HalResource {
  method: string;
  enabled?: boolean | undefined;
}

/** Source: route contract §10.3: the setup of a method being enabled (TOTP secret, QR code). */
export interface MfaSetup extends HalResource {
  method?: string | undefined;
  secret?: string | undefined;
  qrCode?: string | undefined;
}

/** Source: route contract §10.3. */
export interface RecoveryCodes extends HalResource {
  count?: number | undefined;
  /** Only right after regenerating; shown once. */
  codes?: string[] | undefined;
}

/** Source: route contract §10.3. */
export interface SignInActivity extends HalResource {
  createdAt: string;
  method?: string | undefined;
  device?: string | null | undefined;
  location?: string | null | undefined;
}

/** Source: route contract §10.4. */
export interface CustomerUser extends HalResource {
  id: number;
}

/** Source: route contract §10.4. */
export interface CustomerInvitation extends HalResource {
  id: number;
}

/** Source: route contract §10.4. */
export interface CustomerRole extends HalResource {
  id: number;
  name: string;
}

/** Source: route contract §10.4. */
export interface CustomerPermission extends HalResource {
  name: string;
}

/** Source: route contract §10.4. */
export interface CustomerGroup extends HalResource {
  id: number;
  name: string;
}

/** Source: route contract §10.4. */
export interface Mandate extends HalResource {
  id: number | string;
  status?: string | undefined;
}
