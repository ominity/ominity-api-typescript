/**
 * The one error class of the 2.0 clients.
 */

import { retryAfterSeconds } from "./meta.js";

/** One problem of a `400 invalid_query` answer (unknown filter, sort, include, limit too high). */
export interface QueryProblem {
  parameter: string;
  code: string;
  message: string;
  allowed?: string[] | undefined;
  suggestion?: string | undefined;
}

/** A two-factor method a sign-in can finish with: `authenticator`, `email`, `sms` or `recovery_code`. */
export interface MfaMethodOption {
  method: "authenticator" | "email" | "sms" | "recovery_code" | (string & {});
  /** Where a code goes (`•••• 56`), for `email` and `sms`. */
  hint: string | null;
}

/** The second step a password sign-in needs when the account has two-factor methods (`401 mfa_required`). */
export interface MfaChallenge {
  /** Valid for 10 minutes, for this channel and storefront client; 5 wrong codes end it. */
  mfaToken: string;
  methods: MfaMethodOption[];
}

export type OminityErrorCode =
  | "bad_request"
  | "invalid_query"
  | "unauthenticated"
  | "invalid_api_key"
  | "forbidden"
  | "not_found"
  | "method_not_allowed"
  | "conflict"
  | "validation_failed"
  | "too_many_requests"
  | "server_error"
  | "service_unavailable"
  | "mfa_required"
  | "invalid_client"
  | "invalid_grant"
  | "invalid_request"
  | "unsupported_grant_type"
  | "email_not_verified"
  /** No answer: the connection failed. `status` is 0. */
  | "connection_error"
  /** No answer within `timeoutMs`. `status` is 0. */
  | "timeout"
  /** The caller's `signal` aborted the request. `status` is 0. */
  | "aborted"
  /** A successful status whose body could not be read as JSON. */
  | "invalid_response"
  | (string & {});

export interface OminityApiErrorInit {
  status: number;
  code: OminityErrorCode;
  title: string;
  detail: string;
  fields?: Record<string, string[]> | undefined;
  queryErrors?: QueryProblem[] | undefined;
  documentationUrl?: string | undefined;
  executionId?: string | undefined;
  requestId?: string | undefined;
  retryAfter?: number | undefined;
  mfa?: MfaChallenge | undefined;
  body?: unknown;
  headers?: Headers | undefined;
  cause?: unknown;
}

/**
 * Every failure of a Channel or Admin API call: an error answer of the API (a HAL problem document or an OAuth
 * error), a connection error, a timeout or an abort (`status` 0).
 */
export class OminityApiError extends Error {
  override readonly name = "OminityApiError";
  /** HTTP status; 0 when there was no answer. */
  readonly status: number;
  /** Stable machine code (`validation_failed`, `channel.url_not_allowed`, `invalid_grant`, …). */
  readonly code: OminityErrorCode;
  readonly title: string;
  readonly detail: string;
  /** Messages per field of a 422. */
  readonly fields: Record<string, string[]> | undefined;
  /** Problems per query parameter of a `400 invalid_query`. */
  readonly queryErrors: QueryProblem[] | undefined;
  /** `_links.documentation.href`. */
  readonly documentationUrl: string | undefined;
  /** `X-Execution-Id`: quote it to support. */
  readonly executionId: string | undefined;
  /** `X-Request-Id`. */
  readonly requestId: string | undefined;
  /** Seconds to wait before trying again (429, 503). */
  readonly retryAfter: number | undefined;
  /** Set on `mfa_required`. */
  readonly mfa: MfaChallenge | undefined;
  /** The parsed body (or text) of the answer. */
  readonly body: unknown;
  readonly headers: Headers | undefined;

  constructor(init: OminityApiErrorInit) {
    super(init.detail || init.title || `Request failed with status ${init.status}`, init.cause !== undefined ? { cause: init.cause } : undefined);
    this.status = init.status;
    this.code = init.code;
    this.title = init.title;
    this.detail = init.detail;
    this.fields = init.fields;
    this.queryErrors = init.queryErrors;
    this.documentationUrl = init.documentationUrl;
    this.executionId = init.executionId;
    this.requestId = init.requestId;
    this.retryAfter = init.retryAfter;
    this.mfa = init.mfa;
    this.body = init.body;
    this.headers = init.headers;
  }

  /** Whether this is a validation error (422). */
  get isValidationError(): boolean {
    return this.status === 422;
  }

  /** Whether there was no answer at all (connection error, timeout or abort). */
  get isNetworkError(): boolean {
    return this.status === 0;
  }
}

/** Thrown at construction for a configuration that must never run (a secret key in a browser, no base URL). */
export class OminityConfigurationError extends Error {
  override readonly name = "OminityConfigurationError";
}

const DEFAULT_CODES: Record<number, string> = {
  400: "bad_request",
  401: "unauthenticated",
  403: "forbidden",
  404: "not_found",
  405: "method_not_allowed",
  409: "conflict",
  422: "validation_failed",
  429: "too_many_requests",
  500: "server_error",
  503: "service_unavailable",
};

const DEFAULT_TITLES: Record<number, string> = {
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  405: "Method Not Allowed",
  409: "Conflict",
  422: "Unprocessable Entity",
  429: "Too Many Requests",
  500: "Internal Server Error",
  503: "Service Unavailable",
};

function str(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

function num(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return undefined;
}

function mfaMethodOption(value: unknown): MfaMethodOption {
  if (value != null && typeof value === "object") {
    const option = value as Record<string, unknown>;
    return { method: String(option["method"] ?? ""), hint: str(option["hint"]) ?? null };
  }
  return { method: String(value), hint: null };
}

/**
 * Turns an error answer into an {@link OminityApiError}. Reads HAL problem documents
 * (`status`, `code`, `title`, `detail`, `errors`, `retryAfter`, `_links.documentation`) and OAuth errors of
 * `auth/token` (`error`, `error_description`, `message`).
 */
export function errorFromResponse(response: Response, body: unknown): OminityApiError {
  const doc = body != null && typeof body === "object" && !Array.isArray(body)
    ? body as Record<string, unknown>
    : {};
  const status = response.status;
  const code = str(doc["code"]) ?? str(doc["error"]) ?? DEFAULT_CODES[status] ?? (status >= 500 ? "server_error" : "bad_request");
  const title = str(doc["title"]) ?? DEFAULT_TITLES[status] ?? (response.statusText || `HTTP ${status}`);
  const detail = str(doc["detail"]) ?? str(doc["error_description"]) ?? str(doc["message"])
    ?? (typeof body === "string" && body.length > 0 && body.length < 500 ? body : title);

  const errors = doc["errors"];
  let fields: Record<string, string[]> | undefined;
  let queryErrors: QueryProblem[] | undefined;
  if (Array.isArray(errors)) {
    queryErrors = errors.filter((e): e is QueryProblem => e != null && typeof e === "object");
  } else if (errors != null && typeof errors === "object") {
    fields = {};
    for (const [field, messages] of Object.entries(errors as Record<string, unknown>)) {
      fields[field] = Array.isArray(messages) ? messages.map(String) : [String(messages)];
    }
  }

  const links = doc["_links"] as { documentation?: { href?: unknown } } | undefined;

  let mfa: MfaChallenge | undefined;
  if (code === "mfa_required") {
    const token = str(doc["mfa_token"]) ?? str(doc["mfaToken"]);
    const methods = doc["mfa_methods"] ?? doc["mfaMethods"] ?? doc["methods"];
    if (token) {
      mfa = { mfaToken: token, methods: Array.isArray(methods) ? methods.map(mfaMethodOption) : [] };
    }
  }

  return new OminityApiError({
    status,
    code,
    title,
    detail,
    fields,
    queryErrors,
    documentationUrl: str(links?.documentation?.href),
    executionId: response.headers.get("x-execution-id") ?? str(doc["executionId"]),
    requestId: response.headers.get("x-request-id") ?? undefined,
    retryAfter: num(doc["retryAfter"]) ?? retryAfterSeconds(response.headers),
    mfa,
    body,
    headers: response.headers,
  });
}
