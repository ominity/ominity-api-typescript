/**
 * Shapes of the ingestion API (`/api/ingest/v1`): usage events (CloudEvents 1.0), their results, entitlement
 * decisions and reservations. Quantities are decimal strings.
 */

import type { DecimalString, Entitlement, EntitlementReason } from "../channel/types/metering.js";

/**
 * A usage event, as a CloudEvent 1.0 in structured JSON. `id` is unique per source: sending the same event again is a
 * `duplicate`, another event with the same id a `conflict`. The source of the event comes from the key, never from
 * the event.
 */
export interface UsageEventInput {
  /** Unique per source, at most 191 characters. Reuse it when you retry. */
  id: string;
  /** `"1.0"`; filled in when left out. */
  specversion?: "1.0" | undefined;
  /** Where the event comes from (`//api.example.test`); the source may restrict it. */
  source: string;
  /** The event type the meters count (`api.request`). */
  type: string;
  /** Who used it: the subject key assigned to a customer or subscription (`workspace_42`). */
  subject: string;
  /** RFC 3339 with a time zone; the moment it was received when left out. */
  time?: string | undefined;
  /** `application/json` only. */
  datacontenttype?: string | undefined;
  dataschema?: string | undefined;
  /** A JSON object, at most 64 KB. */
  data?: Record<string, unknown> | null | undefined;
}

/** What happened to one event of a batch. `code` and `detail` say why it was rejected or conflicts. */
export interface IngestEventResult {
  /** The event's position in the batch. */
  index: number;
  id: string | null;
  status: "accepted" | "duplicate" | "conflict" | "rejected";
  /** `invalid_id`, `invalid_specversion`, `invalid_subject`, `type_not_allowed`, `time_too_old`, `event_id_conflict`, … */
  code?: string | undefined;
  detail?: string | undefined;
}

/** The answer to a batch (202): counts and a result per event. */
export interface IngestEventsResult {
  accepted: number;
  duplicates: number;
  conflicts: number;
  rejected: number;
  results: IngestEventResult[];
}

/** `GET events/{event}`: where an event of the key's source is. */
export interface IngestedEvent {
  id: string;
  type: string;
  subject: string;
  time: string;
  receivedAt: string;
  /** `accepted` (stored, not measured yet), `processed` (measured) or `rejected`. */
  status: "accepted" | "processed" | "rejected" | (string & {});
  metersMatched: number | null;
  processedAt: string | null;
  errorCode: string | null;
  errorDetail: string | null;
}

/** `POST entitlements/check`. */
export interface EntitlementCheckInput {
  /** The subject key. */
  subject: string;
  /** The feature's code. */
  feature: string;
  /** How much the subject wants to use; without it, whether anything is left. */
  quantity?: DecimalString | number | undefined;
}

/**
 * A decision of the decision API. `allowed` says whether to go ahead; `reason` why not (or `soft_limit_overage`, which
 * is allowed: the use is billed as overage):
 *
 * - `limit_reached`: a hard limit of the plan would be passed.
 * - `soft_limit_overage`: a soft limit is passed; allowed, billed as overage.
 * - `spending_limit_reached`: the customer's spending limit with "stop" is reached.
 * - `insufficient_balance` (reservations): the prepaid credit cannot pay for it.
 * - `suspended`: the subscription is suspended.
 * - `disabled`: an on/off feature is off in the plan.
 * - `no_entitlement`: the plan does not give the feature (or the feature code is unknown).
 * - `unknown_subject`: the subject is not assigned to a subscription now.
 *
 * Unknown features and subjects answer only `allowed`, `reason`, `feature` and `subject`.
 */
export interface EntitlementDecision extends Partial<Omit<Entitlement, "allowed" | "reason" | "feature">> {
  allowed: boolean;
  reason: EntitlementReason | null;
  feature: string;
  subject?: string | undefined;
  /** True on a check: usage arrives with a short delay, so the answer is advisory. Reserve for a hard guarantee. */
  advisory?: boolean | undefined;
}

/** `POST entitlements/reservations`. Send an `idempotencyKey` (request option) to retry safely. */
export interface ReserveInput {
  subject: string;
  feature: string;
  quantity: DecimalString | number;
  /** How long the hold lasts: 1–86400 seconds, 300 by default. */
  ttlSeconds?: number | undefined;
}

/** A hold on a quantity of a feature, until it is committed, released or expires. */
export interface Reservation {
  resource: "reservation";
  /** A UUID. */
  id: string;
  status: "held" | "committed" | "released" | "expired" | (string & {});
  subject: string;
  quantity: DecimalString;
  /** The quantity committed. */
  actual: DecimalString | null;
  expiresAt: string;
  /** The usage event a commit recorded. */
  eventId: string | null;
}

/** A reservation that was made (201): the reservation with the decision; `replayed` when the idempotency key was seen. */
export type ReservationGranted = Reservation & EntitlementDecision & { allowed: true; replayed?: boolean | undefined };

/** A reservation that was refused (409): the decision, with `allowed: false` and the reason. */
export type ReservationRefused = EntitlementDecision & { allowed: false; reason: EntitlementReason };

export type ReserveResult = ReservationGranted | ReservationRefused;

/** `POST entitlements/reservations/{reservation}/commit`: the quantity actually used (0 or more). */
export interface CommitReservationInput {
  quantity: DecimalString | number;
}
