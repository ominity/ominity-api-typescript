/**
 * Pages, menus, layouts, content entries and routes.
 */

import type { HalResource, RouteRef } from "./common.js";

export interface PageResource extends HalResource {
  id: number;
  name: string;
  slug: string;
  meta: Record<string, unknown> | null;
  routes: RouteRef[];
  layoutId: number | null;
  /** Published components (`include=content`). */
  content?: unknown[] | undefined;
  publishedAt: string | null;
  updatedAt: string;
}

export interface Menu extends HalResource {
  id: number;
  name: string;
  identifier: string;
  /** The item tree in the visitor's language (`include=rendered`). */
  rendered?: unknown[] | undefined;
  updatedAt: string;
}

export interface Layout extends HalResource {
  id: number;
  name: string;
  updatedAt: string;
}

/** A content entry: every field of its type by slug. */
export type ContentEntry<TFields extends Record<string, unknown> = Record<string, unknown>> = HalResource & TFields & {
  id: string;
  route?: RouteRef | null | undefined;
  updatedAt: string;
};

/**
 * A storefront route (`GET cms/routes`).
 *
 * Source: route contract §10.5 (not built in the platform when this was written).
 */
export interface CmsRoute extends HalResource {
  path: string;
  locale?: string | undefined;
  name?: string | undefined;
  parameters?: Record<string, unknown> | undefined;
}

/**
 * A path resolved to its route and page or entry (`GET cms/routes/resolve?path=`), with alternates per language.
 *
 * Source: route contract §10.5 (not built in the platform when this was written).
 */
export interface ResolvedRoute extends HalResource {
  route: CmsRoute;
  alternates?: Array<{ locale: string; path: string }> | undefined;
}
