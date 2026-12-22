/**
 * Metering on the Admin API, under `/api/admin/v1/extensions/metering/…` (`modules/core/Metering/routes/api/admin.php`).
 *
 * Every record type has the reads of {@link AdminRecords} (`list` with `filter`, `sort`, `include`, `search`, `limit`,
 * `page`; `get` by id). Writes run the same actions as the admin pages, with the key as actor; they take camelCase
 * bodies and answer with the record as its read shows it. Reads need `metering.view`, writes `metering.manage`
 * (sending events `metering.events.ingest`, replaying them `metering.events.replay`).
 */

import type { WithMeta } from "../kit/meta.js";
import { type QueryValue, path } from "../kit/query.js";
import type { EmptyResponse, Requester } from "../kit/requester.js";
import type { RequestOptions } from "../kit/transport.js";
import type { HalResource, Id } from "../channel/types/common.js";
import type {
  AutoTopUp,
  BilledUsagePeriod,
  BuyCreditInput,
  CreateSpendingLimitInput,
  CustomerUsage,
  DecimalString,
  FeatureType,
  MeteringGrant,
  SaveAutoTopUpInput,
  SpendingLimit,
  SubscriptionEntitlements,
  SubscriptionUsage,
  TopUp,
  UpdateSpendingLimitInput,
} from "../channel/types/metering.js";
import type { IngestEventsResult, UsageEventInput } from "../ingest/types.js";
import type { AdminRecords } from "./client.js";

type Answer<T> = Promise<WithMeta<T>>;

const BASE = "extensions/metering";

export type MeterAggregation = "count" | "sum" | "min" | "max" | "avg" | "latest" | "unique_count" | "weighted_sum";

/** What a `weighted_sum` meter counts a value per; a month is 730 hours. */
export type MeterTimeUnit = "minute" | "hour" | "day" | "month";

/** A version of a meter's definition: which events it counts and how. */
export interface MeterVersion {
  version: number;
  effectiveFrom: string;
  effectiveUntil: string | null;
  eventTypes: string[];
  /** Only events whose data paths hold one of the values (`{ "region": ["eu"] }`). */
  filters: Record<string, Array<string | null>>;
  /** The data path summed, averaged, …; null for `count`. */
  valuePath: string | null;
  aggregation: MeterAggregation;
  unit: string;
  precision: number;
  multiplier: string | null;
  /** Only for `weighted_sum`, which counts each value for as long as it lasts. */
  timeUnit: MeterTimeUnit | null;
  /** Dimension name → data path. */
  dimensions: Record<string, string>;
}

export interface Meter extends HalResource {
  id: number;
  code: string;
  name: string;
  description: string | null;
  status: "active" | "archived";
  versions: MeterVersion[];
  createdAt: string | null;
}

/** The definition of a meter version. */
export interface MeterVersionInput {
  eventTypes: string[];
  aggregation: MeterAggregation;
  /** Required for every aggregation but `count`. */
  valuePath?: string | null | undefined;
  unit: string;
  /** 0–12; 6 by default. */
  precision?: number | null | undefined;
  multiplier?: string | null | undefined;
  /** For `weighted_sum`: `hour` by default. */
  timeUnit?: MeterTimeUnit | null | undefined;
  filters?: Record<string, Array<string | null>> | null | undefined;
  dimensions?: Record<string, string> | null | undefined;
  /** A whole minute; now by default. */
  effectiveFrom?: string | null | undefined;
}

export interface CreateMeterInput {
  code: string;
  name: string;
  description?: string | null | undefined;
  version: MeterVersionInput;
}

export interface UpdateMeterInput {
  name?: string | undefined;
  description?: string | null | undefined;
  status?: "active" | "archived" | undefined;
}

export type UsageWindow = "minute" | "hour" | "day" | "week" | "month" | "total";

/** `GET meters/{meter}/usage`. `from` and `to` are whole minutes; at most 2,000 windows. */
export interface MeterUsageParams {
  from: string;
  to: string;
  /** `total` by default. */
  window?: UsageWindow | undefined;
  /** IANA time zone of the windows; UTC by default. */
  timezone?: string | undefined;
  /** `subject` and dimension names (at most 6). */
  groupBy?: string[] | undefined;
  /** Only the subjects assigned to this customer, for the time they were. */
  customerId?: number | undefined;
  /** Only these subject keys. */
  subjects?: string[] | undefined;
  /** Dimension name → values. */
  filter?: Record<string, string[]> | undefined;
}

export interface MeterUsageRow {
  windowStart: string;
  windowEnd: string;
  /** The subject key, when grouped by `subject`. */
  subject?: string | null | undefined;
  dimensions?: Record<string, string | null> | undefined;
  value: DecimalString | null;
}

export interface MeterUsage extends HalResource {
  resource?: "usage" | undefined;
  /** The meter's code. */
  meter: string;
  aggregation: MeterAggregation;
  unit: string;
  from: string;
  to: string;
  window: UsageWindow;
  timezone: string;
  /** Events received but not measured yet. */
  pendingEvents: number;
  rows: MeterUsageRow[];
}

export interface EventSource extends HalResource {
  id: number;
  code: string;
  name: string;
  description: string | null;
  status: "active" | "paused" | "archived";
  allowedSources: string[];
  allowedTypes: string[];
  subjectPrefix: string | null;
  futureToleranceSeconds: number | null;
  historyLimitDays: number | null;
  lastReceivedAt: string | null;
  lastProcessedAt: string | null;
  createdAt: string | null;
}

export interface UpdateEventSourceInput {
  name?: string | undefined;
  description?: string | null | undefined;
  status?: "active" | "paused" | "archived" | undefined;
  allowedSources?: string[] | null | undefined;
  allowedTypes?: string[] | null | undefined;
  subjectPrefix?: string | null | undefined;
  /** 0–86400. */
  futureToleranceSeconds?: number | null | undefined;
  /** 1–3650. */
  historyLimitDays?: number | null | undefined;
}

export interface CreateEventSourceInput extends UpdateEventSourceInput {
  code: string;
  name: string;
}

export interface IssueSourceKeyInput {
  name: string;
  allowedIps?: string[] | null | undefined;
  expiresAt?: string | null | undefined;
}

/** The answer of issuing a key: the source, the key and its `secret`, shown in this answer only. */
export type IssuedSourceKey = EventSource & {
  key: { id: number; name: string; prefix: string; expiresAt: string | null };
  secret: string;
};

export interface SubjectAssignment {
  id: number;
  customerId: number;
  billingAccountId: number | null;
  subscriptionId: number | null;
  channelId: number | null;
  reference: string | null;
  effectiveFrom: string;
  effectiveUntil: string | null;
  endReason: string | null;
}

export interface Subject extends HalResource {
  id: number;
  key: string;
  kind: string;
  name: string | null;
  metadata: Record<string, unknown>;
  firstSeenAt: string | null;
  lastSeenAt: string | null;
  /** With `include: "assignments"`. */
  assignments?: SubjectAssignment[] | undefined;
  createdAt: string | null;
}

export interface CreateSubjectInput {
  key: string;
  kind?: string | undefined;
  name?: string | null | undefined;
  metadata?: Record<string, unknown> | null | undefined;
}

export interface AssignSubjectInput {
  customerId: number;
  billingAccountId?: number | null | undefined;
  subscriptionId?: number | null | undefined;
  channelId?: number | null | undefined;
  reference?: string | null | undefined;
  effectiveFrom?: string | null | undefined;
}

export interface UsageEvent extends HalResource {
  id: number;
  sourceId: number;
  /** The CloudEvent id. */
  eventId: string;
  type: string;
  /** The CloudEvent source. */
  source: string;
  /** The subject key. */
  subject: string;
  subjectId: number | null;
  dataSchema: string | null;
  time: string;
  receivedAt: string;
  data: Record<string, unknown>;
  status: "accepted" | "processed" | "rejected";
  metersMatched: number | null;
  processedAt: string | null;
  errorCode: string | null;
  errorDetail: string | null;
}

/** A usage billing period of a subscription; open periods too (`status: "open"`). */
export interface BillingPeriod extends HalResource, Omit<BilledUsagePeriod, "status"> {
  resource?: "meteringBillingPeriod" | undefined;
  subscriptionId: number;
  status: "open" | "finalized" | "failed" | (string & {});
}

export interface FeatureOfferValue {
  productId: number | null;
  offerId: number | null;
  value: unknown;
}

export interface Feature extends HalResource {
  resource?: "meteringFeature" | undefined;
  id: number;
  code: string;
  name: string;
  type: FeatureType;
  meterId: number | null;
  limitKind: "hard" | "soft";
  resets: "billing_period" | "month" | "week" | "day";
  onUnavailable: "open" | "closed";
  /** The feature's value per product or offer. */
  offers: FeatureOfferValue[];
}

export interface SaveFeatureInput {
  code?: string | null | undefined;
  name: string;
  type?: FeatureType | null | undefined;
  meterId?: number | null | undefined;
  limitKind?: "hard" | "soft" | null | undefined;
  resets?: "billing_period" | "month" | "week" | "day" | null | undefined;
  onUnavailable?: "open" | "closed" | null | undefined;
}

export interface CreateFeatureInput extends SaveFeatureInput {
  code: string;
  type: FeatureType;
}

/** The feature's value on a product or an offer (one of them); null removes it. */
export interface SetOfferFeatureInput {
  productId?: number | null | undefined;
  offerId?: number | null | undefined;
  value: Record<string, unknown> | unknown[] | null;
}

export interface IssueGrantInput {
  subscriptionId: number;
  amount: DecimalString | number;
  reason?: string | null | undefined;
  effectiveFrom?: string | null | undefined;
  expiresAt?: string | null | undefined;
}

export type ThresholdMeasure = "quantity" | "amount" | "limit_used";

/** A level of usage that fires the "Usage threshold crossed" workflow trigger. */
export interface Threshold extends HalResource {
  resource?: "meteringThreshold" | undefined;
  id: number;
  name: string;
  measure: ThresholdMeasure;
  meterId: number | null;
  featureId: number | null;
  level: DecimalString;
  customerId: number | null;
  subscriptionId: number | null;
  enabled: boolean;
}

export interface SaveThresholdInput {
  name: string;
  measure: ThresholdMeasure;
  meterId?: number | null | undefined;
  featureId?: number | null | undefined;
  level: DecimalString | number;
  customerId?: number | null | undefined;
  subscriptionId?: number | null | undefined;
  enabled?: boolean | null | undefined;
}

export interface AdminBuyCreditInput extends BuyCreditInput {
  customerId: number;
  billingAccountId?: number | null | undefined;
}

export interface AdminSaveAutoTopUpInput extends SaveAutoTopUpInput {
  customerId: number;
}

export interface AdminCreateSpendingLimitInput extends CreateSpendingLimitInput {
  customerId: number;
}

export interface AdminMeters extends AdminRecords<Meter> {
  /** `POST meters` (201): a meter with its first version. */
  create(input: CreateMeterInput, options?: RequestOptions): Answer<Meter>;
  /** `PATCH meters/{meter}`. */
  update(meter: Id, input: UpdateMeterInput, options?: RequestOptions): Answer<Meter>;
  /** `POST meters/{meter}/versions`: a new definition from `effectiveFrom`; the current one ends there. */
  addVersion(meter: Id, input: MeterVersionInput, options?: RequestOptions): Answer<Meter>;
  /** `GET meters/{meter}/usage`: the meter's usage per window, subject and dimension. */
  usage(meter: Id, params: MeterUsageParams, options?: RequestOptions): Answer<MeterUsage>;
}

export interface AdminEventSources extends AdminRecords<EventSource> {
  create(input: CreateEventSourceInput, options?: RequestOptions): Answer<EventSource>;
  update(source: Id, input: UpdateEventSourceInput, options?: RequestOptions): Answer<EventSource>;
  /** `POST sources/{source}/keys` (201): an ingestion key; `secret` is in this answer only. */
  issueKey(source: Id, input: IssueSourceKeyInput, options?: RequestOptions): Answer<IssuedSourceKey>;
  /** `POST sources/{source}/keys/{key}/revoke`: the key stops working at once. */
  revokeKey(source: Id, key: Id, options?: RequestOptions): Answer<EventSource>;
  /** `POST sources/{source}/events` (202): sends events for the source, as the ingestion API does. */
  sendEvents(source: Id, events: UsageEventInput[], options?: RequestOptions): Answer<IngestEventsResult>;
}

export interface AdminSubjects extends AdminRecords<Subject> {
  create(input: CreateSubjectInput, options?: RequestOptions): Answer<Subject>;
  /** `POST subjects/{subject}/assignments`: its usage belongs to the customer (and subscription) from `effectiveFrom`. */
  assign(subject: Id, input: AssignSubjectInput, options?: RequestOptions): Answer<Subject>;
  /** `POST subjects/{subject}/assignments/{assignment}/end`: at `effectiveUntil` (a whole minute; now by default). */
  endAssignment(subject: Id, assignment: Id, input?: { effectiveUntil?: string | null }, options?: RequestOptions): Answer<Subject>;
}

export interface AdminUsageEvents extends AdminRecords<UsageEvent> {
  /** `POST events/replay` (202): rejected events (at most the API's maximum per call) are processed again. */
  replay(ids: number[], options?: RequestOptions): Answer<{ replayed: number }>;
}

export interface AdminBillingPeriods extends AdminRecords<BillingPeriod> {
  /** `POST billing-periods/{billingPeriod}/retry`: a period that could not be billed is billed at the next run. */
  retry(billingPeriod: Id, options?: RequestOptions): Answer<BillingPeriod>;
}

export interface AdminTopUps extends AdminRecords<TopUp> {
  /** `POST top-ups` (201): an order for prepaid credit on the customer's behalf. */
  buy(input: AdminBuyCreditInput, options?: RequestOptions): Answer<TopUp>;
}

export interface AdminAutoTopUps extends AdminRecords<AutoTopUp> {
  /**
   * `POST auto-top-ups`: sets up, changes or turns off (`enabled: false`) a customer's automatic top-up, only with the
   * customer's consent. Turning off one that never existed answers 204.
   */
  save(input: AdminSaveAutoTopUpInput, options?: RequestOptions): Answer<AutoTopUp | Record<string, never>>;
}

export interface AdminFeatures extends AdminRecords<Feature> {
  create(input: CreateFeatureInput, options?: RequestOptions): Answer<Feature>;
  update(feature: Id, input: SaveFeatureInput, options?: RequestOptions): Answer<Feature>;
  /** `POST features/{feature}/offers`: the feature's value on a product or offer. */
  setOfferValue(feature: Id, input: SetOfferFeatureInput, options?: RequestOptions): Answer<Feature>;
}

export interface AdminThresholds extends AdminRecords<Threshold> {
  create(input: SaveThresholdInput, options?: RequestOptions): Answer<Threshold>;
  update(threshold: Id, input: SaveThresholdInput, options?: RequestOptions): Answer<Threshold>;
}

export interface AdminGrants extends AdminRecords<MeteringGrant> {
  /**
   * `POST features/{feature}/grants` (201): extra quantity of a metered feature for a subscription, in every period
   * from `effectiveFrom` until `expiresAt`. Answers with the grant.
   */
  issue(feature: Id, input: IssueGrantInput, options?: RequestOptions): Answer<MeteringGrant>;
  /** `POST grants/{grant}/revoke`: stops adding to the limit at once; revoking twice changes nothing. */
  revoke(grant: Id, options?: RequestOptions): Answer<MeteringGrant>;
}

export interface AdminSpendingLimits extends AdminRecords<SpendingLimit> {
  /** `POST spending-limits` (201): for the same customer, scope and currency it changes the existing limit. */
  create(input: AdminCreateSpendingLimitInput, options?: RequestOptions): Answer<SpendingLimit>;
  update(spendingLimit: Id, input: UpdateSpendingLimitInput, options?: RequestOptions): Answer<SpendingLimit>;
  /** `DELETE spending-limits/{spendingLimit}` (204). */
  delete(spendingLimit: Id, options?: RequestOptions): Promise<EmptyResponse>;
}

/** Metering on the Admin API: usage reads, records and their writes. */
export interface AdminMetering {
  meters: AdminMeters;
  sources: AdminEventSources;
  subjects: AdminSubjects;
  events: AdminUsageEvents;
  billingPeriods: AdminBillingPeriods;
  topUps: AdminTopUps;
  autoTopUps: AdminAutoTopUps;
  features: AdminFeatures;
  thresholds: AdminThresholds;
  grants: AdminGrants;
  spendingLimits: AdminSpendingLimits;
  /** `GET customers/{customer}/usage`: every subscription's current period with forecast, totals and spending limits. */
  customerUsage(customer: Id, options?: RequestOptions): Answer<CustomerUsage>;
  /** `GET subscriptions/{subscription}/usage`: the current period so far and the billed periods. */
  subscriptionUsage(subscription: Id, options?: RequestOptions): Answer<SubscriptionUsage>;
  /** `GET subscriptions/{subscription}/entitlements`: every feature the subscription has now, with what is left. */
  subscriptionEntitlements(subscription: Id, options?: RequestOptions): Answer<SubscriptionEntitlements>;
}

/** Arrays as `key[0]=a&key[1]=b`: the usage query validates them as arrays, not comma lists. */
function indexed(values: readonly string[] | undefined): Record<string, string> | undefined {
  return values === undefined ? undefined : Object.fromEntries(values.map((value, index) => [String(index), value]));
}

export function meterUsageQuery(params: MeterUsageParams): Record<string, QueryValue> {
  return {
    from: params.from,
    to: params.to,
    window: params.window,
    timezone: params.timezone,
    groupBy: indexed(params.groupBy),
    customerId: params.customerId,
    subjects: indexed(params.subjects),
    filter: params.filter === undefined
      ? undefined
      : Object.fromEntries(Object.entries(params.filter).map(([name, values]) => [name, indexed(values)])),
  };
}

export function adminMetering(http: Requester, records: <T>(path: string) => AdminRecords<T>): AdminMetering {
  const at = (rest: string): string => `${BASE}/${rest}`;
  return {
    meters: {
      ...records<Meter>(at("meters")),
      create: (input, options) => http.post(at("meters"), input, options),
      update: (meter, input, options) => http.patch(at(path`meters/${meter}`), input, options),
      addVersion: (meter, input, options) => http.post(at(path`meters/${meter}/versions`), input, options),
      usage: (meter, params, options) => http.get(at(path`meters/${meter}/usage`), meterUsageQuery(params), options),
    },
    sources: {
      ...records<EventSource>(at("sources")),
      create: (input, options) => http.post(at("sources"), input, options),
      update: (source, input, options) => http.patch(at(path`sources/${source}`), input, options),
      issueKey: (source, input, options) => http.post(at(path`sources/${source}/keys`), input, options),
      revokeKey: (source, key, options) => http.post(at(path`sources/${source}/keys/${key}/revoke`), {}, options),
      sendEvents: (source, events, options) => http.post(at(path`sources/${source}/events`), { events: events.map((event) => ({ ...event, specversion: event.specversion ?? "1.0" })) }, options),
    },
    subjects: {
      ...records<Subject>(at("subjects")),
      create: (input, options) => http.post(at("subjects"), input, options),
      assign: (subject, input, options) => http.post(at(path`subjects/${subject}/assignments`), input, options),
      endAssignment: (subject, assignment, input, options) => http.post(at(path`subjects/${subject}/assignments/${assignment}/end`), input ?? {}, options),
    },
    events: {
      ...records<UsageEvent>(at("events")),
      replay: (ids, options) => http.post(at("events/replay"), { ids }, options),
    },
    billingPeriods: {
      ...records<BillingPeriod>(at("billing-periods")),
      retry: (billingPeriod, options) => http.post(at(path`billing-periods/${billingPeriod}/retry`), {}, options),
    },
    topUps: {
      ...records<TopUp>(at("top-ups")),
      buy: (input, options) => http.post(at("top-ups"), input, options),
    },
    autoTopUps: {
      ...records<AutoTopUp>(at("auto-top-ups")),
      save: (input, options) => http.post(at("auto-top-ups"), input, options),
    },
    features: {
      ...records<Feature>(at("features")),
      create: (input, options) => http.post(at("features"), input, options),
      update: (feature, input, options) => http.patch(at(path`features/${feature}`), input, options),
      setOfferValue: (feature, input, options) => http.post(at(path`features/${feature}/offers`), input, options),
    },
    thresholds: {
      ...records<Threshold>(at("thresholds")),
      create: (input, options) => http.post(at("thresholds"), input, options),
      update: (threshold, input, options) => http.patch(at(path`thresholds/${threshold}`), input, options),
    },
    grants: {
      ...records<MeteringGrant>(at("grants")),
      issue: (feature, input, options) => http.post(at(path`features/${feature}/grants`), input, options),
      revoke: (grant, options) => http.post(at(path`grants/${grant}/revoke`), {}, options),
    },
    spendingLimits: {
      ...records<SpendingLimit>(at("spending-limits")),
      create: (input, options) => http.post(at("spending-limits"), input, options),
      update: (spendingLimit, input, options) => http.patch(at(path`spending-limits/${spendingLimit}`), input, options),
      delete: (spendingLimit, options) => http.delete(at(path`spending-limits/${spendingLimit}`), options),
    },
    customerUsage: (customer, options) => http.get(at(path`customers/${customer}/usage`), undefined, options),
    subscriptionUsage: (subscription, options) => http.get(at(path`subscriptions/${subscription}/usage`), undefined, options),
    subscriptionEntitlements: (subscription, options) => http.get(at(path`subscriptions/${subscription}/entitlements`), undefined, options),
  };
}
