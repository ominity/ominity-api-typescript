/**
 * The small request API every resource class (and every module, through the module kit) calls.
 */

import type { WithMeta } from "./meta.js";
import type { Page } from "./page.js";
import { ListParams, listQuery, QueryParams } from "./query.js";
import type { BinaryResponse, RequestOptions, RequestSpec, Transport } from "./transport.js";

/** An empty answer (204) with its metadata. */
export type EmptyResponse = WithMeta<Record<string, never>>;

export interface Requester {
  /** `GET` a resource. */
  get<T>(path: string, query?: QueryParams, options?: RequestOptions): Promise<WithMeta<T>>;
  /** `GET` a HAL collection as a {@link Page}. */
  list<T>(path: string, embeddedKey: string | undefined, params?: ListParams, extraQuery?: QueryParams, options?: RequestOptions): Promise<Page<T>>;
  post<T>(path: string, body?: unknown, options?: RequestOptions, query?: QueryParams): Promise<WithMeta<T>>;
  put<T>(path: string, body?: unknown, options?: RequestOptions): Promise<WithMeta<T>>;
  patch<T>(path: string, body?: unknown, options?: RequestOptions): Promise<WithMeta<T>>;
  delete<T = Record<string, never>>(path: string, options?: RequestOptions, body?: unknown): Promise<WithMeta<T>>;
  /** `GET` a binary answer (a PDF). */
  binary(path: string, accept: string, query?: QueryParams, options?: RequestOptions): Promise<BinaryResponse>;
  /** Any request, for endpoints the client does not wrap yet. */
  request<T>(spec: RequestSpec): Promise<WithMeta<T>>;
}

export function createRequester(transport: Transport): Requester {
  return {
    get: (path, query, options) => transport.json({ method: "GET", path, query, options }),
    list: (path, embeddedKey, params, extraQuery, options) => transport.page(
      { method: "GET", path, query: { ...listQuery(params), ...(extraQuery ?? {}) }, options },
      embeddedKey,
    ),
    post: (path, body, options, query) => transport.json({ method: "POST", path, body, options, query }),
    put: (path, body, options) => transport.json({ method: "PUT", path, body, options }),
    patch: (path, body, options) => transport.json({ method: "PATCH", path, body, options }),
    delete: (path, options, body) => transport.json({ method: "DELETE", path, body, options }),
    binary: (path, accept, query, options) => transport.binary({ method: "GET", path, accept, query, options }),
    request: (spec) => transport.json(spec),
  };
}
