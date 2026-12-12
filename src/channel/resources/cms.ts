/**
 * `cms/…`: pages, menus, layouts, content entries and page routes.
 */

import type { WithMeta } from "../../kit/meta.js";
import type { Page } from "../../kit/page.js";
import { GetParams, getQuery, ListParams, path } from "../../kit/query.js";
import type { RequestOptions } from "../../kit/transport.js";
import type { CmsRoute, ContentEntry, Layout, Menu, PageResource, ResolvedRoute } from "../types/cms.js";
import type { Id } from "../types/common.js";
import type { ChannelInternals } from "./internals.js";

export class Pages {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET cms/pages`: published pages (`filter[slug]=` to find one by slug). */
  list(params?: ListParams, options?: RequestOptions): Promise<Page<PageResource>> {
    return this.c.http.list("cms/pages", "pages", params, undefined, options);
  }

  /** `GET cms/pages/{page}` (`include=content` for the published components). */
  get(page: Id, params?: GetParams, options?: RequestOptions): Promise<WithMeta<PageResource>> {
    return this.c.http.get(path`cms/pages/${page}`, getQuery(params), options);
  }
}

export class Menus {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET cms/menus`. */
  list(params?: ListParams, options?: RequestOptions): Promise<Page<Menu>> {
    return this.c.http.list("cms/menus", "menus", params, undefined, options);
  }

  /** `GET cms/menus/{menu}` (`include=rendered` for the item tree). */
  get(menu: Id, params?: GetParams, options?: RequestOptions): Promise<WithMeta<Menu>> {
    return this.c.http.get(path`cms/menus/${menu}`, getQuery(params), options);
  }
}

export class Layouts {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET cms/layouts/{layout}`. */
  get(layout: Id, params?: GetParams, options?: RequestOptions): Promise<WithMeta<Layout>> {
    return this.c.http.get(path`cms/layouts/${layout}`, getQuery(params), options);
  }
}

export class ContentEntries {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET cms/content/{contentType}`. */
  list<TFields extends Record<string, unknown> = Record<string, unknown>>(
    contentType: string,
    params?: ListParams,
    options?: RequestOptions,
  ): Promise<Page<ContentEntry<TFields>>> {
    return this.c.http.list(path`cms/content/${contentType}`, "entries", params, undefined, options);
  }

  /** `GET cms/content/{contentType}/{entry}`. */
  get<TFields extends Record<string, unknown> = Record<string, unknown>>(
    contentType: string,
    entry: string,
    params?: GetParams,
    options?: RequestOptions,
  ): Promise<WithMeta<ContentEntry<TFields>>> {
    return this.c.http.get(path`cms/content/${contentType}/${entry}`, getQuery(params), options);
  }
}

/** Page routes (`GET cms/routes`, `GET cms/routes/resolve?path=`). */
export class Routes {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET cms/routes`: the route of every published page, with `alternates` per language (sitemaps, static params). */
  list(params?: ListParams, options?: RequestOptions): Promise<Page<CmsRoute>> {
    return this.c.http.list("cms/routes", "routes", params, undefined, options);
  }

  /**
   * `GET cms/routes/resolve?path=`: the page a path leads to (without the domain or a language prefix; `/` is the home
   * page), as a route with `alternates` and `_embedded.page`. 404 when no visible page has the path.
   */
  resolve(routePath: string, params?: { include?: string | undefined }, options?: RequestOptions): Promise<WithMeta<ResolvedRoute>> {
    return this.c.http.get("cms/routes/resolve", { path: routePath, include: params?.include }, options);
  }
}

export class Cms {
  readonly pages: Pages;
  readonly menus: Menus;
  readonly layouts: Layouts;
  readonly content: ContentEntries;
  readonly routes: Routes;

  constructor(c: ChannelInternals) {
    this.pages = new Pages(c);
    this.menus = new Menus(c);
    this.layouts = new Layouts(c);
    this.content = new ContentEntries(c);
    this.routes = new Routes(c);
  }
}
