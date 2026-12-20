/**
 * `@ominity/api-typescript` 2.0: types only.
 *
 * Import a client from its subpath:
 *
 * - `@ominity/api-typescript/channel`: `ChannelClient` (storefronts, apps, their servers)
 * - `@ominity/api-typescript/admin`: `AdminClient` (servers)
 * - `@ominity/api-typescript/ingest`: `IngestClient` (servers): usage events and entitlement decisions
 * - `@ominity/api-typescript/module-kit`: for module packages
 * - `@ominity/api-typescript/legacy`: the 1.x `Ominity` client on `/api/v1` (deprecated)
 *
 * The root has no runtime exports, so code written for 1.x (`import { Ominity } from "@ominity/api-typescript"`)
 * fails at compile time instead of silently calling the legacy API.
 */

export type * from "./channel/types/index.js";
export type { AccessTokenInput, ChannelClient, ChannelClientOptions, ChannelContextInput } from "./channel/client.js";
export type { AuthorizeUrlInput, PkcePair } from "./channel/pkce.js";
export type { AdminClient, AdminClientOptions, AdminKeyInfo } from "./admin/client.js";
export type { IngestClient, IngestClientOptions } from "./ingest/client.js";
export type * from "./ingest/types.js";
export type { MfaChallenge, MfaMethodOption, OminityApiError, OminityConfigurationError, OminityErrorCode, QueryProblem } from "./kit/errors.js";
export type { CollectionLinks, Page } from "./kit/page.js";
export type { RateLimitInfo, ResponseContext, ResponseMeta, WithMeta } from "./kit/meta.js";
export type { GetParams, ListParams, QueryParams, QueryValue } from "./kit/query.js";
export type { EmptyResponse, Requester } from "./kit/requester.js";
export type { BinaryResponse, HttpMethod, RequestOptions, RequestSpec, RetryOptions } from "./kit/transport.js";
export type { ChannelModuleContext, ChannelModuleDefinition, ChannelModuleInput, ChannelModules } from "./kit/modules.js";
