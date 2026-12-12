/**
 * Shapes shared by Channel API resources.
 *
 * Resources are typed from their `channelFields()` (the fields the Channel API shows). Bodies are returned as the API
 * sends them, HAL keys included; the index signature keeps fields added later reachable without a release.
 */

import type { ResponseContext } from "../../kit/meta.js";
import type { HalLink } from "../../kit/page.js";

export type { HalLink } from "../../kit/page.js";

export type Id = number | string;

/** `_links` of a resource. */
export type Links = Record<string, HalLink | null | undefined>;

/** Common keys of every HAL resource. */
export interface HalResource {
  /** The resource name (`product`, `cart`, `blog_post`, …). */
  resource?: string | undefined;
  _links?: Links | undefined;
  _embedded?: Record<string, unknown> | undefined;
  _context?: ResponseContext | undefined;
  [key: string]: unknown;
}

/** An amount in a currency (`{ value: "12.10", currency: "EUR" }`). */
export interface Money {
  value: string;
  currency: string;
}

/** A postal address of a cart, order, customer or invoice. */
export interface PostalAddress {
  firstName?: string | null | undefined;
  lastName?: string | null | undefined;
  street: string;
  number?: string | null | undefined;
  additional?: string | null | undefined;
  postalCode: string;
  city: string;
  region?: string | null | undefined;
  /** ISO 3166-1 alpha-2. */
  country: string;
}

/** A route of a page, product, category or post in one language: storefronts build their URLs from it. */
export interface RouteRef {
  /** `page`, `product`, `category`, `blog_post`, … */
  name: string;
  locale: string;
  /** `id` and `slug` (the home page's slug is `/`), and what else the record's URL needs. */
  parameters: { id?: number | string; slug?: string; [key: string]: unknown };
}

/** The `routes` of a record: its route per language code. */
export type RouteRefs = Record<string, RouteRef>;

export interface Tag extends HalResource {
  id: number;
  label: string;
  color?: string | null;
}
