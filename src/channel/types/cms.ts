/**
 * Pages, menus, layouts, content entries and routes.
 */

import type { HalResource, RouteRef, RouteRefs } from "./common.js";

export interface PageResource extends HalResource {
  id: number;
  name: string;
  slug: string;
  meta: Record<string, unknown> | null;
  routes: RouteRefs;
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
 * A page's route (`GET cms/routes`): in the request's language, with the page's route in each of the channel's
 * languages (`alternates`, by language code). Pages only for now; products, categories and entries keep the
 * storefront's own URL patterns (their resources carry `routes`).
 */
export interface CmsRoute extends HalResource, RouteRef {
  resource?: "route" | undefined;
  alternates: RouteRefs;
}

/**
 * A path resolved to its page (`GET cms/routes/resolve?path=`). `locale` is the language whose slug matched, which may
 * differ from the request's: redirect to `alternates[<request language>]`. The page is embedded as
 * `GET cms/pages/{page}` answers it (`include: "content"` adds its components).
 */
export interface ResolvedRoute extends CmsRoute {
  _embedded: { page: PageResource; [key: string]: unknown };
}
