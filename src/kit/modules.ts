/**
 * Module registration on the ChannelClient.
 */

import type { Requester } from "./requester.js";

/**
 * The modules registered on a ChannelClient, by name. A module package adds itself:
 *
 * ```ts
 * declare module "@ominity/api-typescript/module-kit" {
 *   interface ChannelModules { forms: FormsModule }
 * }
 * ```
 */
export interface ChannelModules {}

/** What a module gets from the client: the request API with the client's credentials and context. */
export interface ChannelModuleContext {
  /** Requests relative to `/api/channel/v1/` (a module's paths start with `extensions/` and its alias: `extensions/forms/12`). */
  readonly http: Requester;
  /** The installation URL. */
  readonly baseUrl: string;
}

export interface ChannelModuleDefinition<Name extends string = string, Mod = unknown> {
  /** The key under `client.modules`; by convention the module's alias. */
  name: Name;
  init(context: ChannelModuleContext): Mod;
}

export type ChannelModuleInput =
  | ChannelModuleDefinition<string, unknown>
  | (() => ChannelModuleDefinition<string, unknown>);
