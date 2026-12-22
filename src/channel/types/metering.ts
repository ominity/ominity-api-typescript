/**
 * Metering (usage-based billing): usage, forecasts, spending limits, entitlements, grants, prepaid credit and its
 * top-ups. The same shapes on the Channel API and the Admin API. Money and quantities are
 * decimal strings (`"61.2"`, `"25000"`), never numbers; times are ISO 8601 in UTC.
 */

import type { HalResource } from "./common.js";

/** A decimal as a plain string (`"7.5"`, `"100000"`). */
export type DecimalString = string;

/** Why the decision API refuses (or warns about) a use of a feature. `soft_limit_overage` is still allowed. */
export type EntitlementReason =
  | "limit_reached"
  | "soft_limit_overage"
  | "spending_limit_reached"
  | "insufficient_balance"
  | "suspended"
  | "disabled"
  | "no_entitlement"
  | "unknown_subject"
  | (string & {});

export type FeatureType = "boolean" | "static" | "metered";

/** A line of the current period's estimate: one usage component of the plan. */
export interface UsageEstimateLine {
  /** The price component key. */
  component: string;
  /** The meter's code. */
  meter: string;
  quantity: DecimalString;
  unit: string;
  estimatedAmount: DecimalString;
  /** Left out until a forecast can be made (the first hour of a period). */
  forecastQuantity?: DecimalString | undefined;
  forecastAmount?: DecimalString | undefined;
  /** Set when the component could not be priced. */
  error?: string | undefined;
}

/** The current (open) billing period so far, priced as it would be billed now. An estimate. */
export interface UsageEstimate {
  /** The billing period id. */
  id: number;
  from: string;
  until: string;
  /** The minute the estimate was made. */
  asOf: string;
  currency: string;
  estimatedAmount: DecimalString;
  /** What was billed during the period already; the rest is billed when it ends. */
  billedAmount: DecimalString;
  /** The period's usage projected to its end at the pace so far; null in the first hour of a period. */
  forecastAmount: DecimalString | null;
  lines: UsageEstimateLine[];
}

/** A line of a billed period: what a component charged, with its corrections. */
export interface BilledUsageLine {
  component: string;
  meter: string;
  /** 0 for the first billing, 1, 2, … for corrections. */
  correction: number;
  quantity: DecimalString;
  unit: string;
  amount: DecimalString;
  settlement: string;
  orderId: number | null;
  creditNoteId: number | null;
}

/** A billing period that is no longer open: finalized (billed) or failed. */
export interface BilledUsagePeriod {
  id: number;
  from: string;
  until: string;
  status: "finalized" | "failed" | (string & {});
  /** Why billing failed. */
  error: string | null;
  currency: string;
  amount: DecimalString;
  orderId: number | null;
  finalizedAt: string | null;
  corrections: number;
  lines: BilledUsageLine[];
}

/** `GET …/subscriptions/{subscription}/usage`: the current period so far and the last billed periods (12). */
export interface SubscriptionUsage extends HalResource {
  resource?: "subscriptionUsage" | undefined;
  subscriptionId: number;
  /** Null when the subscription has no open period. */
  current: UsageEstimate | null;
  periods: BilledUsagePeriod[];
}

/** One subscription's current period in a customer's usage overview. */
export interface CustomerUsageSubscription {
  subscriptionId: number;
  periodId: number;
  from: string;
  until: string;
  currency: string;
  estimatedAmount: DecimalString;
  forecastAmount: DecimalString | null;
}

/** The totals per currency of a customer's usage overview. */
export interface CustomerUsageTotal {
  currency: string;
  estimatedAmount: DecimalString;
  /** Null while any subscription in the currency has no forecast yet. */
  forecastAmount: DecimalString | null;
}

/**
 * `GET …/customers/{customer}/usage`: every subscription's usage so far in its current period with a forecast, the
 * totals per currency and the customer's spending limits. Estimates: usage still arriving can change them.
 */
export interface CustomerUsage extends HalResource {
  resource?: "customerUsage" | undefined;
  customerId: number;
  /**
   * The currencies the customer uses (its subscriptions, credit, spending limits and automatic top-ups), sorted.
   * Offer only these when it sets a limit or buys credit; empty for a new customer, which uses the channel's default.
   */
  currencies: string[];
  asOf: string;
  subscriptions: CustomerUsageSubscription[];
  totals: CustomerUsageTotal[];
  spendingLimits: SpendingLimit[];
}

export type SpendingLimitAction = "notify" | "stop";

/**
 * The most a customer wants its usage to cost in the current billing period, on the whole account (`scope:
 * "account"`) or on one subscription. `spent` is measured every few minutes; `reached` says whether a `stop` limit
 * refuses usage now.
 */
export interface SpendingLimit extends HalResource {
  resource?: "meteringSpendingLimit" | undefined;
  id: number;
  customerId: number;
  subscriptionId: number | null;
  scope: "account" | "subscription";
  currency: string;
  amount: DecimalString;
  /** Also notify at this percentage of the limit (1–99). */
  warnAt: number | null;
  onReach: SpendingLimitAction;
  /** The usage cost of the current period when last measured; null before the first measurement. */
  spent: DecimalString | null;
  measuredAt: string | null;
  warned: boolean;
  reached: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

/** `POST …/spending-limits`: setting a limit again for the same scope and currency changes it. */
export interface CreateSpendingLimitInput {
  /** Leave out for a limit on the whole account. */
  subscriptionId?: number | null | undefined;
  currency: string;
  amount: DecimalString | number;
  /** 1–99. */
  warnAt?: number | null | undefined;
  /** `notify` by default. */
  onReach?: SpendingLimitAction | null | undefined;
}

/** `PATCH …/spending-limits/{spendingLimit}`. Leaving `warnAt` out keeps it; null removes it. */
export interface UpdateSpendingLimitInput {
  amount: DecimalString | number;
  warnAt?: number | null | undefined;
  onReach?: SpendingLimitAction | null | undefined;
}

/** A subscription's entitlement to one feature now (also the decision API's answer, without `subject`). */
export interface Entitlement {
  /** Whether the use is allowed (true with `soft_limit_overage`). */
  allowed: boolean;
  reason: EntitlementReason | null;
  /** The feature's code. */
  feature: string;
  type: FeatureType;
  subscriptionId: number | null;
  /** The value of a static feature. */
  value: unknown;
  /** For metered features: the limit of the current period, used, held by reservations and left. */
  limit: DecimalString | null;
  used: DecimalString | null;
  reserved: DecimalString | null;
  remaining: DecimalString | null;
  resetsAt: string | null;
}

/** `GET …/subscriptions/{subscription}/entitlements`. Advisory: usage arrives with a short delay. */
export interface SubscriptionEntitlements extends HalResource {
  resource?: "subscriptionEntitlements" | undefined;
  subscriptionId: number;
  features: Entitlement[];
}

/** Extra quantity of a metered feature given to a subscription on top of its plan. */
export interface MeteringGrant extends HalResource {
  resource?: "meteringGrant" | undefined;
  id: number;
  subscriptionId: number;
  featureId: number;
  /** The feature's code (null when the answer did not load it). */
  feature: string | null;
  amount: DecimalString;
  source: string;
  reason: string | null;
  effectiveFrom: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string | null;
}

/** Prepaid credit bought: waiting for its order to be paid, credited or cancelled. */
export interface TopUp extends HalResource {
  resource?: "meteringTopUp" | undefined;
  id: number;
  customerId: number;
  billingAccountId: number;
  amount: DecimalString;
  currency: string;
  vatTreatment: "at_purchase" | "at_consumption" | (string & {});
  trigger: "manual" | "automatic" | (string & {});
  status: "pending" | "credited" | "cancelled" | (string & {});
  /** The order to pay. */
  orderId: number | null;
  creditedAt: string | null;
  createdAt: string | null;
}

/** `POST …/top-ups`: places an order for the credit; pay it like any other order. */
export interface BuyCreditInput {
  amount: DecimalString | number;
  currency: string;
}

/** Credit bought automatically and charged to a mandate when the balance drops below `below`. */
export interface AutoTopUp extends HalResource {
  resource?: "meteringAutoTopUp" | undefined;
  /** Left out when automatic top-up was turned off without ever being set up. */
  id?: number | undefined;
  billingAccountId?: number | undefined;
  currency: string;
  enabled: boolean;
  below?: DecimalString | undefined;
  amount?: DecimalString | undefined;
  /** The most bought automatically in a calendar month. */
  monthlyLimit?: DecimalString | undefined;
  consentedAt?: string | null | undefined;
  consentedBy?: string | null | undefined;
}

/** `PUT …/auto-top-up`: `enabled: false` turns it off; with `true`, `below`, `amount` and `monthlyLimit` are required. */
export interface SaveAutoTopUpInput {
  currency: string;
  enabled: boolean;
  below?: DecimalString | number | undefined;
  amount?: DecimalString | number | undefined;
  monthlyLimit?: DecimalString | number | undefined;
}

/** A customer's prepaid credit in one currency. */
export interface CreditBalance {
  currency: string | null;
  balance: DecimalString;
  /** Held by reservations. */
  held: DecimalString;
  /** What can be spent now. */
  available: DecimalString;
  deficit: DecimalString;
}

/** `GET commerce/customers/{customer}/credit`: the balance per currency of the customer's default billing account. */
export interface CustomerCredit extends HalResource {
  resource?: "credit" | undefined;
  /** Null when the customer has no billing account yet. */
  billingAccountId: number | null;
  balances: CreditBalance[];
}

export type CreditEntryType = "opening" | "grant" | "purchase" | "spend" | "capture" | "expire" | "reverse" | "adjust";

/** A line of the credit ledger. */
export interface CreditEntry extends HalResource {
  resource?: "creditEntry" | undefined;
  id: number;
  currency: string | null;
  type: CreditEntryType | (string & {});
  amount: DecimalString;
  balanceAfter: DecimalString;
  reason: string | null;
  /** What caused it (`TopUp`, `Order`, …) and its id. */
  referenceType: string | null;
  referenceId: number | null;
  createdAt: string | null;
}

/** `GET …/credit/entries`: newest first. */
export interface CreditEntriesParams {
  /** Only entries in this currency. */
  currency?: string | undefined;
  page?: number | undefined;
  /** At most 250; 25 by default. */
  limit?: number | undefined;
}

/** Page parameters of the customer's top-ups. */
export interface TopUpListParams {
  page?: number | undefined;
  /** At most 250; 25 by default. */
  limit?: number | undefined;
}
