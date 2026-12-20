/**
 * `@ominity/api-typescript/ingest`: the ingestion API client (servers only), for integrations that send usage events
 * and ask before using a metered feature.
 */

export { IngestClient, IngestEntitlements, IngestEvents } from "./client.js";
export type { IngestClientOptions } from "./client.js";
export type * from "./types.js";
export type { DecimalString, Entitlement, EntitlementReason, FeatureType } from "../channel/types/metering.js";
export { OminityApiError, OminityConfigurationError } from "../kit/errors.js";
export type { OminityErrorCode } from "../kit/errors.js";
export type { RateLimitInfo, ResponseMeta, WithMeta } from "../kit/meta.js";
export type { Requester } from "../kit/requester.js";
export type { HttpMethod, RequestOptions, RequestSpec, RetryOptions } from "../kit/transport.js";
export { HTTPClient } from "../lib/http.js";
export type { Fetcher, HTTPClientOptions } from "../lib/http.js";
export { SDK_VERSION } from "../lib/config.js";
