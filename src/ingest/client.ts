/**
 * The ingestion API client (`/api/ingest/v1`): integrations send usage events and ask whether a subject may use a
 * feature before using it. Server-to-server, with a metering source key (`omi_ing_…`, Metering → Sources) as the
 * bearer. The key decides the source of every event.
 */

import { OminityApiError, OminityConfigurationError } from "../kit/errors.js";
import { withMeta, type WithMeta } from "../kit/meta.js";
import { path } from "../kit/query.js";
import { createRequester, Requester } from "../kit/requester.js";
import { isBrowserRuntime } from "../kit/runtime.js";
import { RequestOptions, RetryOptions, Transport } from "../kit/transport.js";
import { SDK_METADATA } from "../lib/config.js";
import { Fetcher, HTTPClient } from "../lib/http.js";
import type {
  CommitReservationInput,
  EntitlementCheckInput,
  EntitlementDecision,
  IngestedEvent,
  IngestEventsResult,
  Reservation,
  ReserveInput,
  ReserveResult,
  UsageEventInput,
} from "./types.js";

export interface IngestClientOptions {
  /** The installation URL (`https://shop.example.test`); the client adds `/api/ingest/v1`. */
  baseUrl: string;
  /** A metering source key (`omi_ing_…`), sent as `Authorization: Bearer`. A string or a provider. */
  key: string | (() => string | Promise<string>);
  fetcher?: Fetcher | undefined;
  httpClient?: HTTPClient | undefined;
  timeoutMs?: number | undefined;
  retries?: RetryOptions | false | undefined;
  userAgent?: string | undefined;
  /** Allows the client in a browser-like runtime (jsdom tests only): a source key must never reach a browser. */
  dangerouslyAllowInBrowser?: boolean | undefined;
}

/** Usage events of the key's source. */
export class IngestEvents {
  constructor(private readonly http: Requester) {}

  /**
   * `POST events` with `{ events: [...] }` (202): up to the installation's batch size (1000 by default) and 1 MB per
   * request. Every event gets its own result; a rejected or conflicting event does not fail the others, so check
   * `rejected` and `conflicts`. Retrying with the same event ids is safe (`duplicate`).
   */
  send(events: UsageEventInput[], options?: RequestOptions): Promise<WithMeta<IngestEventsResult>> {
    return this.http.post("events", { events: events.map((event) => ({ ...event, specversion: event.specversion ?? "1.0" })) }, options);
  }

  /** `GET events/{event}`: where an event is (stored, measured or rejected, and why); 404 when it never arrived. */
  get(eventId: string, options?: RequestOptions): Promise<WithMeta<IngestedEvent>> {
    return this.http.get(path`events/${eventId}`, undefined, options);
  }
}

/** The decision API: may a subject use a feature, and reservations for hard limits. */
export class IngestEntitlements {
  constructor(private readonly http: Requester) {}

  /**
   * `POST entitlements/check`: whether the subject may use the feature (`quantity` of it). Advisory: usage arrives with
   * a short delay, so two concurrent checks can both pass. Reserve when the limit must hold.
   */
  check(input: EntitlementCheckInput, options?: RequestOptions): Promise<WithMeta<EntitlementDecision>> {
    return this.http.post("entitlements/check", input, options);
  }

  /**
   * `POST entitlements/reservations`: holds `quantity` of the feature until it is committed, released or expires
   * (`ttlSeconds`). A refusal (409) is returned as the decision with `allowed: false`, not thrown, so check `allowed`
   * (and `reason`). Pass `options.idempotencyKey` to retry the same reservation safely: the answer then has
   * `replayed: true`.
   */
  async reserve(input: ReserveInput, options?: RequestOptions): Promise<WithMeta<ReserveResult>> {
    try {
      return await this.http.post<ReserveResult>("entitlements/reservations", input, options);
    } catch (error) {
      if (error instanceof OminityApiError && error.status === 409 && isDecision(error.body)) {
        return withMeta(error.body as ReserveResult, {
          status: error.status,
          headers: error.headers ?? new Headers(),
          executionId: error.executionId,
          requestId: error.requestId,
          idempotencyKey: error.headers?.get("idempotency-key") ?? options?.idempotencyKey,
        });
      }
      throw error;
    }
  }

  /** `POST entitlements/reservations/{reservation}/commit`: records the quantity actually used as a usage event. */
  commit(reservation: string, input: CommitReservationInput, options?: RequestOptions): Promise<WithMeta<Reservation>> {
    return this.http.post(path`entitlements/reservations/${reservation}/commit`, input, options);
  }

  /** `POST entitlements/reservations/{reservation}/release`: gives the held quantity back without using it. */
  release(reservation: string, options?: RequestOptions): Promise<WithMeta<Reservation>> {
    return this.http.post(path`entitlements/reservations/${reservation}/release`, {}, options);
  }
}

function isDecision(body: unknown): boolean {
  return body != null && typeof body === "object" && (body as { allowed?: unknown }).allowed === false;
}

export class IngestClient {
  /** The request API, for endpoints this client does not wrap yet. */
  readonly http: Requester;
  readonly events: IngestEvents;
  readonly entitlements: IngestEntitlements;

  constructor(private readonly options: IngestClientOptions) {
    if (!options || !options.key) {
      throw new OminityConfigurationError("key is required: a metering source key (omi_ing_…).");
    }
    if (isBrowserRuntime() && !options.dangerouslyAllowInBrowser) {
      throw new OminityConfigurationError("The ingestion client must not run in a browser: a source key would be readable by anyone. Send usage from your server.");
    }
    const transport = new Transport({
      baseUrl: options.baseUrl,
      prefix: "/api/ingest/v1",
      httpClient: options.httpClient ?? new HTTPClient(options.fetcher ? { fetcher: options.fetcher } : {}),
      timeoutMs: options.timeoutMs,
      retries: options.retries,
      userAgent: isBrowserRuntime() ? undefined : `${SDK_METADATA.userAgent}${options.userAgent ? ` ${options.userAgent}` : ""}`,
      headers: async (_spec, _url, headers) => {
        const key = typeof this.options.key === "function" ? await this.options.key() : this.options.key;
        headers.set("Authorization", `Bearer ${key}`);
      },
    });
    this.http = createRequester(transport);
    this.events = new IngestEvents(this.http);
    this.entitlements = new IngestEntitlements(this.http);
  }
}
