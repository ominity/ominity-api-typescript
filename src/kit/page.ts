/**
 * Page-based lists with an async iterator over every item.
 */

import type { ResponseMeta } from "./meta.js";

export interface HalLink {
  href: string;
  type?: string | undefined;
  [key: string]: unknown;
}

/** `_links` of a collection; `previous`/`next` are null at the ends of a paginated list. */
export interface CollectionLinks {
  self?: HalLink | undefined;
  first?: HalLink | null | undefined;
  last?: HalLink | null | undefined;
  previous?: HalLink | null | undefined;
  next?: HalLink | null | undefined;
  [key: string]: HalLink | null | undefined;
}

/**
 * One page of a list. `for await (const item of page)` walks this page and every page after it.
 */
export class Page<T> implements AsyncIterable<T> {
  constructor(
    /** The items of this page. */
    readonly items: T[],
    /** The number of items across all pages (`count`). */
    readonly count: number,
    readonly links: CollectionLinks,
    readonly meta: ResponseMeta,
    private readonly fetchPage: (href: string) => Promise<Page<T>>,
  ) {}

  /** Reads a HAL collection (`_embedded.{key}`, `count`, `_links`). */
  static fromHal<T>(
    body: unknown,
    meta: ResponseMeta,
    embeddedKey: string | undefined,
    fetchPage: (href: string) => Promise<Page<T>>,
  ): Page<T> {
    const doc = (body ?? {}) as { _embedded?: Record<string, unknown>; count?: unknown; _links?: CollectionLinks };
    const embedded = doc._embedded ?? {};
    let items: unknown = embeddedKey !== undefined ? embedded[embeddedKey] : undefined;
    if (!Array.isArray(items)) {
      items = Object.values(embedded).find((value) => Array.isArray(value)) ?? [];
    }
    const list = items as T[];
    const count = typeof doc.count === "number" ? doc.count : list.length;
    return new Page<T>(list, count, doc._links ?? {}, meta, fetchPage);
  }

  /** The current page number, read from the `self` link (1 when absent). */
  get page(): number {
    const href = this.links.self?.href;
    if (!href) {
      return 1;
    }
    const value = Number(new URL(href).searchParams.get("page") ?? "1");
    return Number.isFinite(value) && value > 0 ? value : 1;
  }

  hasNextPage(): boolean {
    return typeof this.links.next?.href === "string";
  }

  /** The next page, or null on the last one. */
  async nextPage(): Promise<Page<T> | null> {
    const href = this.links.next?.href;
    return typeof href === "string" ? this.fetchPage(href) : null;
  }

  /** This page and every page after it. */
  async *pages(): AsyncGenerator<Page<T>> {
    yield this;
    let current = await this.nextPage();
    while (current) {
      yield current;
      current = await current.nextPage();
    }
  }

  async *[Symbol.asyncIterator](): AsyncGenerator<T> {
    for await (const page of this.pages()) {
      yield* page.items;
    }
  }

  /** Every item of this page and the pages after it, in one array. Mind long lists. */
  async all(): Promise<T[]> {
    const out: T[] = [];
    for await (const item of this) {
      out.push(item);
    }
    return out;
  }
}
