/**
 * Response metadata of the 2.0 clients: what the API says about a response besides its body.
 */

/** The `_context` block the Channel API adds to every successful HAL response. */
export interface ResponseContext {
  channelId: number;
  language: string;
  currency: string | null;
  signedIn: boolean;
  customerId: number | null;
  priceDisplay: string | null;
  [key: string]: unknown;
}

/** Rate limit headers of a response. */
export interface RateLimitInfo {
  /** `X-RateLimit-Limit`: requests allowed in the window. */
  limit?: number | undefined;
  /** `X-RateLimit-Remaining`: requests left in the window. */
  remaining?: number | undefined;
  /** `Retry-After` in seconds, on a 429. */
  retryAfter?: number | undefined;
}

export interface ResponseMeta {
  /** The HTTP status. */
  status: number;
  /** All response headers. */
  headers: Headers;
  /** `X-Execution-Id`: the execution a write ran in (quote it to support). */
  executionId?: string | undefined;
  /** The `Idempotency-Key` the request was sent with (echoed by the API on execution writes). */
  idempotencyKey?: string | undefined;
  /** `X-Request-Id`. */
  requestId?: string | undefined;
  /** The `_context` block of the body (Channel API). */
  context?: ResponseContext | undefined;
  /** `Content-Language`: the language the response is in. */
  contentLanguage?: string | undefined;
  /** `ETag`, for `If-Match` on a later write. */
  etag?: string | undefined;
  rateLimit?: RateLimitInfo | undefined;
  /** `Ominity-Query-Cost`: the cost of a GraphQL query. */
  queryCost?: number | undefined;
}

/** A response body with its metadata on the non-enumerable `$meta` property (left out of JSON and spreads). */
export type WithMeta<T> = T & { readonly $meta: ResponseMeta };

function numberHeader(headers: Headers, name: string): number | undefined {
  const value = headers.get(name);
  if (value == null || value.trim() === "") {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

/** `Retry-After` as seconds (a number of seconds or an HTTP date). */
export function retryAfterSeconds(headers: Headers): number | undefined {
  const value = headers.get("retry-after");
  if (value == null || value.trim() === "") {
    return undefined;
  }
  const seconds = Number(value);
  if (Number.isFinite(seconds)) {
    return seconds;
  }
  const date = Date.parse(value);
  return Number.isNaN(date) ? undefined : Math.max(0, Math.ceil((date - Date.now()) / 1000));
}

export function readMeta(response: Response, body: unknown, sentIdempotencyKey?: string): ResponseMeta {
  const headers = response.headers;
  const rateLimit: RateLimitInfo = {
    limit: numberHeader(headers, "x-ratelimit-limit"),
    remaining: numberHeader(headers, "x-ratelimit-remaining"),
    retryAfter: retryAfterSeconds(headers),
  };
  const hasRateLimit = Object.values(rateLimit).some((value) => value !== undefined);
  const context = body != null && typeof body === "object" && "_context" in body
    ? (body as { _context?: ResponseContext })._context
    : undefined;

  return {
    status: response.status,
    headers,
    executionId: headers.get("x-execution-id") ?? undefined,
    idempotencyKey: headers.get("idempotency-key") ?? sentIdempotencyKey,
    requestId: headers.get("x-request-id") ?? undefined,
    context,
    contentLanguage: headers.get("content-language") ?? undefined,
    etag: headers.get("etag") ?? undefined,
    rateLimit: hasRateLimit ? rateLimit : undefined,
    queryCost: numberHeader(headers, "ominity-query-cost"),
  };
}

/** Puts `meta` on `value` as a non-enumerable `$meta`; a body that is not an object becomes `{}`. */
export function withMeta<T>(value: T, meta: ResponseMeta): WithMeta<T> {
  const target = (value != null && typeof value === "object" ? value : {}) as T;
  Object.defineProperty(target, "$meta", { value: meta, enumerable: false, configurable: true });
  return target as WithMeta<T>;
}
