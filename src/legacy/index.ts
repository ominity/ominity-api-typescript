/**
 * `@ominity/api-typescript/legacy`: the 1.x `Ominity` client on the legacy API (`/api/v1`), unchanged.
 *
 * @deprecated The legacy API is frozen and will be switched off at its sunset date. Use `ChannelClient` from
 * `@ominity/api-typescript/channel` (storefronts, apps) or `AdminClient` from `@ominity/api-typescript/admin`.
 * See UPGRADE-2.0.md.
 */

export * from "../lib/config.js";
export * as files from "../lib/files.js";
export { HTTPClient } from "../lib/http.js";
export type { Fetcher, HTTPClientOptions } from "../lib/http.js";
export type { RequestOptions } from "../lib/sdks.js";
export * from "../core.js";
export * from "../funcs/index.js";
export * from "../sdk/modules.js";
export * from "../sdk/sdk.js";
export * from "../sdk/media-library.js";
export * from "../sdk/translations.js";
export * from "../sdk/graphql.js";
export * from "../sdk/workflows.js";
export * from "../sdk/tracking/index.js";
