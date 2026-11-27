/*
 * SDK error response model.
 */

import * as z from "zod/v4";
import { remap as remap$ } from "../../lib/primitives.js";
import * as types from "../../types/primitives.js";
import { OminityError } from "./ominity-error.js";
import {
  ErrorResponseLinks,
  ErrorResponseLinks$inboundSchema,
  ErrorResponseLinks$Outbound,
} from "./error-response-links.js";

/**
 * One problem with a list request's `filter`, `sort`, `include`, `limit` or
 * `page` parameter, as returned in `errors` on a 400 response.
 */
export type ErrorResponseQueryError = {
  /** The parameter, e.g. `filter[total]` or `sort`. */
  parameter: string;
  /**
   * Stable reason: `unknown_filter`, `unknown_sort`, `unknown_include`,
   * `unknown_relation`, `operator_not_allowed`, `invalid_value`, `forbidden`,
   * `limit_exceeded` or `invalid_structure`.
   */
  code: string;
  /** Human-readable description of the problem. */
  message: string;
  /** The names that are allowed instead, when the API lists them. */
  allowed?: string[] | undefined;
  /** The closest allowed name ("did you mean"), e.g. `totalAmount`. */
  suggestion?: string | undefined;
};

/**
 * An error response object.
 */
export type ErrorResponseData = {
  /**
   * The status code of the error message. This is always the same code as the
   * status code of the HTTP message itself.
   */
  status: number;
  /**
   * The HTTP reason phrase of the error.
   */
  title: string;
  /**
   * A detailed human-readable description of the error that occurred.
   */
  detail: string;
  /**
   * Stable, machine-readable reason of a refusal, e.g. `subscription.next_period_locked`.
   */
  code?: string | undefined;
  /**
   * Optional validation errors keyed by field name.
   */
  fields?: Record<string, string[]> | undefined;
  /**
   * Every problem with the query parameters of a list request (400 responses).
   */
  queryErrors?: ErrorResponseQueryError[] | undefined;
  /**
   * Seconds to wait before trying again, on a 429 (the `Retry-After` header says the same).
   */
  retryAfter?: number | undefined;
  links: ErrorResponseLinks;
};

/**
 * An error response object.
 */
export class ErrorResponse extends OminityError {
  status: number;
  title: string;
  detail: string;
  code?: string | undefined;
  fields?: Record<string, string[]> | undefined;
  /** Every problem with the query parameters of a list request (400 responses). */
  queryErrors?: ErrorResponseQueryError[] | undefined;
  retryAfter?: number | undefined;
  links: ErrorResponseLinks;

  /** The original data that was passed to this error instance. */
  data$: ErrorResponseData;

  constructor(
    err: ErrorResponseData,
    httpMeta: { response: Response; request: Request; body: string },
  ) {
    const message = "message" in err && typeof err.message === "string"
      ? err.message
      : `API error occurred: ${JSON.stringify(err)}`;
    super(message, httpMeta);
    this.data$ = err;
    this.status = err.status;
    this.title = err.title;
    this.detail = err.detail;
    if (err.code != null) this.code = err.code;
    if (err.fields != null) this.fields = err.fields;
    if (err.queryErrors != null) this.queryErrors = err.queryErrors;
    if (err.retryAfter != null) this.retryAfter = err.retryAfter;
    this.links = err.links;

    this.name = "ErrorResponse";
  }
}

const DEFAULT_ERROR_LINKS: ErrorResponseLinks = {
  documentation: {
    href: "https://docs.ominity.com/overview/handling-errors",
    type: "text/html",
  },
};

const ErrorResponseFieldsSchema = z.record(z.string(), z.array(z.string()));

const ErrorResponseQueryErrorSchema: z.ZodType<ErrorResponseQueryError> = z.object({
  parameter: z.string(),
  code: z.string(),
  message: z.string(),
  allowed: z.array(z.string()).optional(),
  suggestion: z.string().optional(),
}).loose() as unknown as z.ZodType<ErrorResponseQueryError>;

/** @internal */
export const ErrorResponse$inboundSchema: z.ZodType<
  ErrorResponse,
  unknown
> = z.object({
  // Filled from the HTTP response when a body leaves them out (GraphQL and workflow run errors).
  status: types.number().optional(),
  title: types.string().optional(),
  detail: types.string().optional(),
  code: z.optional(z.string()),
  fields: z.optional(ErrorResponseFieldsSchema),
  // 422: messages per field. 400 on lists: query parameter problems. GraphQL: `[{message}]`.
  errors: z.optional(z.union([
    ErrorResponseFieldsSchema,
    z.array(ErrorResponseQueryErrorSchema),
    z.array(z.object({ message: z.string() }).loose()),
  ])),
  retryAfter: z.optional(types.number()),
  // A few endpoints (workflow runs, GraphQL) answer errors without links.
  _links: z.lazy(() => ErrorResponseLinks$inboundSchema).optional().transform((links) => links ?? DEFAULT_ERROR_LINKS),
  request$: z.custom<Request>(x => x instanceof Request),
  response$: z.custom<Response>(x => x instanceof Response),
  body$: z.string(),
}).transform((v) => {
  const { errors, ...rest } = v;
  let fields = rest.fields;
  let queryErrors: ErrorResponseQueryError[] | undefined;
  let messages: string[] = [];
  if (Array.isArray(errors)) {
    if (errors.every((e) => "parameter" in e && "code" in e)) {
      queryErrors = errors as ErrorResponseQueryError[];
    } else {
      messages = errors.map((e) => e.message);
    }
  } else if (errors != null) {
    fields ??= errors;
  }

  const status = rest.status ?? v.response$.status;
  const remapped = remap$({
    ...rest,
    status,
    title: rest.title ?? (v.response$.statusText || `Error ${status}`),
    detail: rest.detail ?? (messages.length > 0 ? messages.join(" ") : "An error occurred."),
    ...(fields != null ? { fields } : {}),
    ...(queryErrors != null ? { queryErrors } : {}),
  }, {
    "_links": "links",
  }) as ErrorResponseData;

  return new ErrorResponse(remapped, {
    request: v.request$,
    response: v.response$,
    body: v.body$,
  });
});

/** @internal */
export type ErrorResponse$Outbound = {
  status: number;
  title: string;
  detail: string;
  code?: string | undefined;
  fields?: Record<string, string[]> | undefined;
  errors?: Record<string, string[]> | ErrorResponseQueryError[] | undefined;
  retryAfter?: number | undefined;
  _links: ErrorResponseLinks$Outbound;
};

/** @internal */
export const ErrorResponse$outboundSchema: z.ZodType<
  ErrorResponse$Outbound,
  ErrorResponse
> = z.custom<ErrorResponse>(v => v instanceof ErrorResponse)
  .transform((v): ErrorResponse$Outbound => {
    const data = v.data$;
    return {
      status: data.status,
      title: data.title,
      detail: data.detail,
      code: data.code,
      fields: data.fields,
      errors: data.queryErrors ?? data.fields,
      retryAfter: data.retryAfter,
      _links: data.links,
    };
  });