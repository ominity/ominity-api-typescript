/**
 * The request lifecycle of the 2.0 clients: URL, headers, idempotency, timeout, retries, errors and metadata.
 */

import { HTTPClient, isConnectionError } from "../lib/http.js";
import { errorFromResponse, OminityApiError, OminityConfigurationError } from "./errors.js";
import { readMeta, ResponseMeta, retryAfterSeconds, withMeta, WithMeta } from "./meta.js";
import { Page } from "./page.js";
import { encodeQuery, QueryParams } from "./query.js";
import { randomUuid } from "./runtime.js";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface RetryOptions {
  /** Retries after the first attempt. Default 2. */
  maxRetries?: number | undefined;
  /** First backoff delay. Default 500 ms. */
  initialDelayMs?: number | undefined;
  /** Longest backoff delay. Default 5000 ms. */
  maxDelayMs?: number | undefined;
  /** A 429 or 503 asking to wait longer than this is not retried but thrown. Default 10 s. */
  maxRetryAfterSeconds?: number | undefined;
}

/** Options of one call. */
export interface RequestOptions {
  signal?: AbortSignal | undefined;
  /** Extra headers for this call. */
  headers?: Record<string, string> | undefined;
  /** The `Idempotency-Key` of a write; generated when left out. Writes only; reused across retries. */
  idempotencyKey?: string | undefined;
  /** `If-Match`, with a resource's `$meta.etag`, where the API offers it. */
  ifMatch?: string | undefined;
  timeoutMs?: number | undefined;
  /** `false` to never retry this call. */
  retries?: RetryOptions | false | undefined;
}

export interface RequestSpec {
  method: HttpMethod;
  /** Relative to the API prefix (`commerce/products`), or an absolute URL under it (pagination links). */
  path: string;
  query?: QueryParams | undefined;
  /** Sent as JSON. */
  body?: unknown;
  /** `Accept` header; default `application/hal+json, application/json`. */
  accept?: string | undefined;
  /** `binary` returns the body as an `ArrayBuffer`. */
  responseType?: "json" | "binary" | undefined;
  options?: RequestOptions | undefined;
}

export interface TransportConfig {
  baseUrl: string;
  /** `/api/channel/v1` or `/api/admin/v1`. */
  prefix: string;
  httpClient: HTTPClient;
  timeoutMs?: number | undefined;
  retries?: RetryOptions | false | undefined;
  /** Credentials and context of the client, per request. */
  headers: (spec: RequestSpec, url: URL, headers: Headers) => Promise<void> | void;
  /** Called with every successful answer (to capture a cart token, for instance). */
  onResponse?: ((spec: RequestSpec, data: unknown, meta: ResponseMeta) => Promise<void> | void) | undefined;
  userAgent?: string | undefined;
}

/** A binary answer (an invoice PDF). */
export interface BinaryResponse {
  data: ArrayBuffer;
  contentType: string;
  /** From `Content-Disposition`, when present. */
  filename?: string | undefined;
  $meta: ResponseMeta;
}

const RETRY_STATUSES = new Set([429, 502, 503, 504]);

function isJsonLike(contentType: string | null): boolean {
  const type = (contentType ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
  return type === "application/json" || (type.startsWith("application/") && type.endsWith("+json"));
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text === "") {
    return undefined;
  }
  if (isJsonLike(response.headers.get("content-type"))) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return text;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (ms <= 0) {
      resolve();
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason);
    }, { once: true });
  });
}

export class Transport {
  /** The API root, ending in a slash (`https://shop.example.test/api/channel/v1/`). */
  readonly apiBase: URL;

  constructor(private readonly config: TransportConfig) {
    if (!config.baseUrl) {
      throw new OminityConfigurationError("baseUrl is required: the URL of the Ominity installation (https://shop.example.test).");
    }
    let base: URL;
    try {
      base = new URL(config.baseUrl);
    } catch {
      throw new OminityConfigurationError(`baseUrl is not a valid URL: ${config.baseUrl}`);
    }
    base.pathname = `${base.pathname.replace(/\/+$/, "")}${config.prefix}/`;
    base.search = "";
    base.hash = "";
    this.apiBase = base;
  }

  /** The URL of a path under the API prefix. */
  url(pathOrUrl: string, query?: QueryParams): URL {
    let url: URL;
    if (/^https?:\/\//i.test(pathOrUrl)) {
      url = new URL(pathOrUrl);
      if (url.origin !== this.apiBase.origin || !url.pathname.startsWith(this.apiBase.pathname)) {
        throw new OminityConfigurationError(`Refusing to follow a link outside the API: ${pathOrUrl}`);
      }
    } else {
      url = new URL(pathOrUrl.replace(/^\/+/, ""), this.apiBase);
    }
    const extra = encodeQuery(query);
    if (extra) {
      url.search = url.search ? `${url.search}&${extra}` : `?${extra}`;
    }
    return url;
  }

  /** Sends a request and answers the parsed body with its metadata; throws {@link OminityApiError}. */
  async send(spec: RequestSpec): Promise<{ data: unknown; meta: ResponseMeta; response: Response }> {
    const url = this.url(spec.path, spec.query);
    const options = spec.options ?? {};
    const isWrite = spec.method !== "GET";
    const idempotencyKey = isWrite ? (options.idempotencyKey ?? randomUuid()) : undefined;

    const headers = new Headers();
    headers.set("Accept", spec.accept ?? "application/hal+json, application/json");
    if (spec.body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    if (idempotencyKey) {
      headers.set("Idempotency-Key", idempotencyKey);
    }
    if (options.ifMatch) {
      headers.set("If-Match", options.ifMatch);
    }
    if (this.config.userAgent) {
      headers.set("User-Agent", this.config.userAgent);
    }
    await this.config.headers(spec, url, headers);
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      headers.set(name, value);
    }
    const body = spec.body === undefined ? undefined : JSON.stringify(spec.body);

    const retry = options.retries === false || this.config.retries === false
      ? { maxRetries: 0 }
      : { ...(this.config.retries || {}), ...(options.retries || {}) };
    const maxRetries = retry.maxRetries ?? 2;
    const initialDelay = retry.initialDelayMs ?? 500;
    const maxDelay = retry.maxDelayMs ?? 5000;
    const maxRetryAfter = retry.maxRetryAfterSeconds ?? 10;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 0;

    for (let attempt = 0; ; attempt++) {
      const backoff = Math.min(maxDelay, initialDelay * 2 ** attempt);
      const controller = new AbortController();
      let timedOut = false;
      const timer = timeoutMs > 0 ? setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs) : undefined;
      const onAbort = () => controller.abort(options.signal?.reason);
      if (options.signal?.aborted) {
        controller.abort(options.signal.reason);
      } else {
        options.signal?.addEventListener("abort", onAbort, { once: true });
      }

      let response: Response;
      try {
        const init: RequestInit = { method: spec.method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
        }
        response = await this.config.httpClient.request(new Request(url, init));
      } catch (cause) {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
        if (options.signal?.aborted) {
          throw new OminityApiError({ status: 0, code: "aborted", title: "Aborted", detail: "The request was aborted.", cause });
        }
        const code = timedOut ? "timeout" : "connection_error";
        if (attempt < maxRetries && (timedOut || isConnectionError(cause) || cause instanceof TypeError)) {
          await sleep(backoff, options.signal);
          continue;
        }
        throw new OminityApiError({
          status: 0,
          code,
          title: timedOut ? "Timeout" : "Connection error",
          detail: timedOut ? `No answer within ${timeoutMs} ms.` : `Could not reach ${url.origin}: ${cause instanceof Error ? cause.message : String(cause)}`,
          cause,
        });
      }

      if (!response.ok) {
        const wait = retryAfterSeconds(response.headers);
        const retryable = RETRY_STATUSES.has(response.status) && attempt < maxRetries
          && (wait === undefined || wait <= maxRetryAfter);
        if (retryable) {
          await response.body?.cancel().catch(() => undefined);
          clearTimeout(timer);
          options.signal?.removeEventListener("abort", onAbort);
          await sleep(wait !== undefined ? wait * 1000 : backoff, options.signal);
          continue;
        }
        const errorBody = await readBody(response).catch(() => undefined);
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
        throw errorFromResponse(response, errorBody);
      }

      try {
        let data: unknown;
        if (spec.responseType === "binary") {
          data = await response.arrayBuffer();
        } else {
          data = await readBody(response);
          if (typeof data === "string" && isJsonLike(response.headers.get("content-type"))) {
            throw new OminityApiError({
              status: response.status,
              code: "invalid_response",
              title: "Invalid response",
              detail: "The answer could not be read as JSON.",
              body: data,
              headers: response.headers,
            });
          }
        }
        const meta = readMeta(response, data, idempotencyKey);
        await this.config.onResponse?.(spec, data, meta);
        return { data, meta, response };
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  /** A JSON answer with `$meta`; `{}` for an empty answer (204). */
  async json<T>(spec: RequestSpec): Promise<WithMeta<T>> {
    const { data, meta } = await this.send(spec);
    return withMeta((data ?? {}) as T, meta);
  }

  /** A HAL collection as a {@link Page} that can follow its `next` links. */
  async page<T>(spec: RequestSpec, embeddedKey?: string): Promise<Page<T>> {
    const { data, meta } = await this.send(spec);
    return Page.fromHal<T>(data, meta, embeddedKey, (href) => this.page<T>({
      method: "GET",
      path: href,
      accept: spec.accept,
      options: spec.options,
    }, embeddedKey));
  }

  /** A binary answer. */
  async binary(spec: RequestSpec): Promise<BinaryResponse> {
    const { data, meta, response } = await this.send({ ...spec, responseType: "binary" });
    const disposition = response.headers.get("content-disposition") ?? "";
    const filename = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition)?.[1];
    return {
      data: data as ArrayBuffer,
      contentType: response.headers.get("content-type") ?? "application/octet-stream",
      filename: filename ? decodeURIComponent(filename) : undefined,
      $meta: meta,
    };
  }
}
