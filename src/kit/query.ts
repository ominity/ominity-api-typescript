/**
 * Query and path encoding of the 2.0 clients.
 */

export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly QueryValue[]
  | { readonly [key: string]: QueryValue };

export type QueryParams = Record<string, QueryValue>;

/**
 * Parameters of a page-based list (25 per page by default, at most 100).
 *
 * - `filter` becomes `filter[field]=value` and `filter[field][operator]=value`; arrays are joined with commas
 *   (`filter[id]=1,8,9`).
 * - `search` is a shortcut for `filter[search]`.
 */
export interface ListParams {
  page?: number | undefined;
  limit?: number | undefined;
  /** `-createdAt` for descending; several as an array or a comma list. */
  sort?: string | readonly string[] | undefined;
  include?: string | readonly string[] | undefined;
  filter?: Record<string, QueryValue> | undefined;
  search?: string | undefined;
  /** IANA time zone for date filters. */
  timezone?: string | undefined;
  /** Overrides the client's language for this list (`?language=`). */
  language?: string | undefined;
}

/** Parameters of a single read. */
export interface GetParams {
  include?: string | readonly string[] | undefined;
  language?: string | undefined;
}

function scalar(value: QueryValue): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (Array.isArray(value)) {
    const parts = value.map((v) => scalar(v)).filter((v): v is string => v !== undefined);
    return parts.join(",");
  }
  if (typeof value === "object") {
    return undefined;
  }
  return String(value);
}

function append(search: URLSearchParams, key: string, value: QueryValue): void {
  if (value === undefined || value === null) {
    return;
  }
  if (typeof value === "object" && !Array.isArray(value)) {
    for (const [child, childValue] of Object.entries(value as Record<string, QueryValue>)) {
      append(search, `${key}[${child}]`, childValue);
    }
    return;
  }
  const encoded = scalar(value);
  if (encoded !== undefined) {
    search.append(key, encoded);
  }
}

/** Encodes nested parameters with brackets (`filter[status][in]=a,b`); arrays become comma lists. */
export function encodeQuery(params: QueryParams | undefined): string {
  if (!params) {
    return "";
  }
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    append(search, key, value);
  }
  return search.toString();
}

/** Turns {@link ListParams} into query parameters. */
export function listQuery(params: ListParams | undefined): QueryParams {
  if (!params) {
    return {};
  }
  const filter: Record<string, QueryValue> = { ...(params.filter ?? {}) };
  if (params.search !== undefined) {
    filter["search"] = params.search;
  }
  return {
    page: params.page,
    limit: params.limit,
    sort: params.sort,
    include: params.include,
    filter: Object.keys(filter).length > 0 ? filter : undefined,
    timezone: params.timezone,
    language: params.language,
  };
}

/** Turns {@link GetParams} into query parameters. */
export function getQuery(params: GetParams | undefined): QueryParams {
  return params ? { include: params.include, language: params.language } : {};
}

/**
 * Builds a path with every interpolated value URL-encoded as one segment:
 * `path\`commerce/products/${id}\``.
 */
export function path(strings: TemplateStringsArray, ...values: Array<string | number>): string {
  let out = strings[0] ?? "";
  values.forEach((value, index) => {
    out += encodeURIComponent(String(value)) + (strings[index + 1] ?? "");
  });
  return out;
}
