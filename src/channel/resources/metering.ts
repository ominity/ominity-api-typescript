/**
 * Metering (usage-based billing) on the Channel API, under `/api/channel/v1/extensions/metering/customers/{customer}/…`
 * (`modules/core/Metering/routes/api/channel.php`). The signed-in user acts for the customer in the path; a customer
 * or subscription it cannot reach answers 404.
 *
 * Reading usage needs the subscription view permission, reading limits and top-ups "view invoices", setting limits
 * "manage payments", buying credit "place orders" and automatic top-up "view/manage mandates".
 */

import type { WithMeta } from "../../kit/meta.js";
import type { Page } from "../../kit/page.js";
import { path } from "../../kit/query.js";
import type { EmptyResponse } from "../../kit/requester.js";
import type { RequestOptions } from "../../kit/transport.js";
import type { Id } from "../types/common.js";
import type {
  AutoTopUp,
  BuyCreditInput,
  CreateSpendingLimitInput,
  CustomerUsage,
  MeteringGrant,
  SaveAutoTopUpInput,
  SpendingLimit,
  SubscriptionEntitlements,
  SubscriptionUsage,
  TopUp,
  TopUpListParams,
  UpdateSpendingLimitInput,
} from "../types/metering.js";
import type { ChannelInternals } from "./internals.js";

const base = (customer: Id): string => path`extensions/metering/customers/${customer}`;

/** The customer's own limits on its usage cost. */
export class MeteringSpendingLimits {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET extensions/metering/customers/{customer}/spending-limits`: with what was spent this period and whether a limit is reached. */
  list(customer: Id, options?: RequestOptions): Promise<Page<SpendingLimit>> {
    return this.c.http.list(`${base(customer)}/spending-limits`, "spendingLimits", undefined, undefined, options);
  }

  /**
   * `POST …/spending-limits` (201): on the whole account, or on one subscription with `subscriptionId`. Setting a limit
   * again for the same scope and currency changes it. With `onReach: "stop"` usage that costs money is refused once the
   * limit is reached, until the period ends or the limit is raised.
   */
  create(customer: Id, input: CreateSpendingLimitInput, options?: RequestOptions): Promise<WithMeta<SpendingLimit>> {
    return this.c.http.post(`${base(customer)}/spending-limits`, input, options);
  }

  /** `PATCH …/spending-limits/{spendingLimit}`: raising it above what was spent lets usage go on at once. */
  update(customer: Id, spendingLimit: Id, input: UpdateSpendingLimitInput, options?: RequestOptions): Promise<WithMeta<SpendingLimit>> {
    return this.c.http.patch(`${base(customer)}${path`/spending-limits/${spendingLimit}`}`, input, options);
  }

  /** `DELETE …/spending-limits/{spendingLimit}` (204). */
  delete(customer: Id, spendingLimit: Id, options?: RequestOptions): Promise<EmptyResponse> {
    return this.c.http.delete(`${base(customer)}${path`/spending-limits/${spendingLimit}`}`, options);
  }
}

/** Prepaid credit bought by the customer. */
export class MeteringTopUps {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET …/top-ups`: newest first (`page`, `limit` up to 250). */
  list(customer: Id, params?: TopUpListParams, options?: RequestOptions): Promise<Page<TopUp>> {
    return this.c.http.list(`${base(customer)}/top-ups`, "topUps", { page: params?.page, limit: params?.limit }, undefined, options);
  }

  /**
   * `POST …/top-ups` (201): places an order for the credit (`orderId`). Pay it like any other order
   * (`commerce.orders.payments.create`); once paid, the amount is on the balance and pays usage first.
   */
  buy(customer: Id, input: BuyCreditInput, options?: RequestOptions): Promise<WithMeta<TopUp>> {
    return this.c.http.post(`${base(customer)}/top-ups`, input, options);
  }
}

/** Credit bought automatically, charged to a mandate. */
export class MeteringAutoTopUps {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET …/auto-top-ups`: one per currency, turned-off ones too. */
  list(customer: Id, options?: RequestOptions): Promise<Page<AutoTopUp>> {
    return this.c.http.list(`${base(customer)}/auto-top-ups`, "autoTopUps", undefined, undefined, options);
  }

  /**
   * `PUT …/auto-top-up`: sets it up for a currency (needs a valid mandate), changes it, or turns it off with
   * `enabled: false`. Setting it up is the customer's consent to these charges. Turning off one that was never set
   * up answers 204: an empty object.
   */
  save(customer: Id, input: SaveAutoTopUpInput, options?: RequestOptions): Promise<WithMeta<AutoTopUp | Record<string, never>>> {
    return this.c.http.put(`${base(customer)}/auto-top-up`, input, options);
  }
}

/** Usage, forecasts, limits, entitlements and prepaid credit of a customer (user). */
export class Metering {
  readonly spendingLimits: MeteringSpendingLimits;
  readonly topUps: MeteringTopUps;
  readonly autoTopUps: MeteringAutoTopUps;

  constructor(private readonly c: ChannelInternals) {
    this.spendingLimits = new MeteringSpendingLimits(c);
    this.topUps = new MeteringTopUps(c);
    this.autoTopUps = new MeteringAutoTopUps(c);
  }

  /**
   * `GET extensions/metering/customers/{customer}/usage`: every subscription's usage cost so far in its current period
   * with a forecast to the period's end, totals per currency and the spending limits.
   */
  usage(customer: Id, options?: RequestOptions): Promise<WithMeta<CustomerUsage>> {
    return this.c.http.get(`${base(customer)}/usage`, undefined, options);
  }

  /** `GET …/subscriptions/{subscription}/usage`: the current period so far (an estimate) and the billed periods. */
  subscriptionUsage(customer: Id, subscription: Id, options?: RequestOptions): Promise<WithMeta<SubscriptionUsage>> {
    return this.c.http.get(`${base(customer)}${path`/subscriptions/${subscription}/usage`}`, undefined, options);
  }

  /** `GET …/subscriptions/{subscription}/entitlements`: every feature of the plan, with what is used and left. Advisory. */
  entitlements(customer: Id, subscription: Id, options?: RequestOptions): Promise<WithMeta<SubscriptionEntitlements>> {
    return this.c.http.get(`${base(customer)}${path`/subscriptions/${subscription}/entitlements`}`, undefined, options);
  }

  /** `GET …/subscriptions/{subscription}/grants`: extra quantity on top of the plan, revoked ones included. */
  grants(customer: Id, subscription: Id, options?: RequestOptions): Promise<Page<MeteringGrant>> {
    return this.c.http.list(`${base(customer)}${path`/subscriptions/${subscription}/grants`}`, "grants", undefined, undefined, options);
  }
}
