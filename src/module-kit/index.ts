/**
 * `@ominity/api-typescript/module-kit`: the stable surface for module packages (`@ominity/api-module-forms`, …).
 * Modules import from here only, never from deep paths: everything else may change in a minor release.
 *
 * ```ts
 * import { type ChannelModuleDefinition, path } from "@ominity/api-typescript/module-kit";
 *
 * export function bookingsModule(): ChannelModuleDefinition<"bookings", Bookings> {
 *   return { name: "bookings", init: (context) => new Bookings(context.http) };
 * }
 *
 * declare module "@ominity/api-typescript/module-kit" {
 *   interface ChannelModules { bookings: Bookings }
 * }
 * ```
 */

export type { ChannelModuleContext, ChannelModuleDefinition, ChannelModuleInput, ChannelModules } from "../kit/modules.js";
export type { EmptyResponse, Requester } from "../kit/requester.js";
export type { BinaryResponse, HttpMethod, RequestOptions, RequestSpec } from "../kit/transport.js";
export { Page } from "../kit/page.js";
export type { CollectionLinks, HalLink } from "../kit/page.js";
export { OminityApiError } from "../kit/errors.js";
export type { MfaChallenge, MfaMethodOption, OminityErrorCode, QueryProblem } from "../kit/errors.js";
export type { RateLimitInfo, ResponseContext, ResponseMeta, WithMeta } from "../kit/meta.js";
export { encodeQuery, getQuery, listQuery, path } from "../kit/query.js";
export type { GetParams, ListParams, QueryParams, QueryValue } from "../kit/query.js";
export type { HalResource, Id, Links, Money, PostalAddress, RouteRef, RouteRefs } from "../channel/types/common.js";
export { SDK_VERSION } from "../lib/config.js";

/** The module kit's own version: a module checks it if it needs a newer kit. Bumped with additions only. */
export const MODULE_KIT_VERSION = 1;
