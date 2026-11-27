/*
 * Pagination helpers.
 */

import { HalLinks } from "./hal.js";

export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 20;

export type PaginationParams = {
  page?: number | undefined;
  limit?: number | undefined;
};

export type Paginated<T> = {
  items: T[];
  count: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
  links?: HalLinks;
};

export function buildPaginated<T>(
  items: T[],
  count: number,
  links?: HalLinks,
): Paginated<T> {
  const nextLink = links?.["next"];
  const previousLink = links?.["previous"];
  const isPaginated = links !== undefined
    && ["first", "last", "next", "previous"].some((rel) => rel in links);

  // Lists returned whole (no `limit` sent to an endpoint that is unpaginated
  // by default) have only a `self` link: they are one page.
  if (!isPaginated && items.length >= count) {
    const base: Paginated<T> = {
      items,
      count,
      page: DEFAULT_PAGE,
      limit: Math.max(items.length, 1),
      totalPages: 1,
      hasNext: false,
      hasPrevious: false,
    };
    return links ? { ...base, links } : base;
  }

  const { page, limit } = parsePaginationFromLinks(links);
  const resolvedPage = page ?? pageFromLinks(links) ?? DEFAULT_PAGE;
  // Page sizes differ per endpoint (20, 25, 250, ...) and the links only carry
  // `limit` when the request sent one: a page followed by another is full.
  const resolvedLimit = limit
    ?? (nextLink ? Math.max(items.length, 1) : undefined)
    ?? DEFAULT_LIMIT;
  const lastPage = pageOfLink(links, "last");
  const totalPages = lastPage
    ?? Math.ceil(count / Math.max(resolvedLimit, 1));

  const hasNext = typeof nextLink !== "undefined"
    ? nextLink !== null
    : resolvedPage < totalPages;

  const hasPrevious = typeof previousLink !== "undefined"
    ? previousLink !== null
    : resolvedPage > DEFAULT_PAGE;

  const base: Paginated<T> = {
    items,
    count,
    page: resolvedPage,
    limit: resolvedLimit,
    totalPages,
    hasNext,
    hasPrevious,
  };

  if (links) {
    return { ...base, links };
  }

  return base;
}

export function applyPaginationParams<T>(
  response: Paginated<T>,
  params?: PaginationParams,
): Paginated<T> {
  if (!params?.page && !params?.limit) {
    return response;
  }

  const page = params?.page ?? response.page;
  const limit = params?.limit ?? response.limit;
  const links = response.links;
  const hasPaginationLinks = links !== undefined
    && ["first", "last", "next", "previous"].some((rel) => rel in links);

  // The API's `next`, `previous` and `last` links are the source of truth.
  if (hasPaginationLinks) {
    const lastPage = pageOfLink(links, "last");
    return {
      ...response,
      page,
      limit,
      totalPages: lastPage ?? Math.ceil(response.count / Math.max(limit, 1)),
    };
  }

  const totalPages = Math.ceil(response.count / Math.max(limit, 1));
  const hasPrevious = page > DEFAULT_PAGE;
  const hasNext = page < totalPages;

  return {
    ...response,
    page,
    limit,
    totalPages,
    hasNext,
    hasPrevious,
  };
}

function parsePaginationFromLinks(links?: HalLinks): {
  page?: number;
  limit?: number;
} {
  const candidates = [
    getLinkHref(links, "self"),
    getLinkHref(links, "first"),
    getLinkHref(links, "next"),
    getLinkHref(links, "last"),
  ];

  for (const href of candidates) {
    if (!href) continue;
    const parsed = parsePageLimitFromHref(href);
    if (parsed.page || parsed.limit) {
      return parsed;
    }
  }

  return {};
}

/** The current page, from the `next` or `previous` link. */
function pageFromLinks(links?: HalLinks): number | undefined {
  const next = pageOfLink(links, "next");
  if (next !== undefined) {
    return Math.max(next - 1, DEFAULT_PAGE);
  }
  const previous = pageOfLink(links, "previous");
  if (previous !== undefined) {
    return previous + 1;
  }
  return undefined;
}

function pageOfLink(links: HalLinks | undefined, rel: string): number | undefined {
  const href = getLinkHref(links, rel);
  if (!href) return undefined;
  const { page } = parsePageLimitFromHref(href);
  return page !== undefined && page >= 1 ? page : undefined;
}

function parsePageLimitFromHref(href: string): {
  page?: number;
  limit?: number;
} {
  const queryIndex = href.indexOf("?");
  if (queryIndex === -1) {
    return {};
  }

  const query = href.slice(queryIndex + 1).split("#")[0];
  const searchParams = new URLSearchParams(query);
  const pageRaw = searchParams.get("page");
  const limitRaw = searchParams.get("limit");

  const page = pageRaw ? Number(pageRaw) : undefined;
  const limit = limitRaw ? Number(limitRaw) : undefined;

  const out: { page?: number; limit?: number } = {};
  if (Number.isFinite(page)) {
    out.page = page as number;
  }
  if (Number.isFinite(limit)) {
    out.limit = limit as number;
  }

  return out;
}

function getLinkHref(
  links: HalLinks | undefined,
  rel: string,
): string | undefined {
  if (!links) return;
  const link = links[rel];
  if (!link || typeof link !== "object") return;
  if (!("href" in link)) return;
  return typeof link.href === "string" ? link.href : undefined;
}
