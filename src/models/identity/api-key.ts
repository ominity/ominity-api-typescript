/*
 * API key model: what `GET /me` returns for a request authenticated with only an API key.
 */

import * as z from "zod/v4";
import { remap as remap$ } from "../../lib/primitives.js";
import { HalLinks, HalLinks$inboundSchema } from "../hal.js";

export type ApiKey = {
  resource: "api_key";
  id: number;
  /** `channel`: the Channel API of its channel. `admin`: the Admin API, limited to `scopes`. */
  kind: "channel" | "admin";
  description: string | null;
  /** The channel of a channel key; `null` for an admin key. */
  channelId: number | null;
  /** The admin permission keys an admin key may use (`*` and `commerce.*` wildcards); empty for a channel key. */
  scopes: Array<string>;
  lastUsedAt: string | null;
  createdAt: string;
  updatedAt: string;
  links?: HalLinks;
};

/** @internal */
export const ApiKey$inboundSchema: z.ZodType<ApiKey> = z.object({
  resource: z.literal("api_key"),
  id: z.number().int(),
  kind: z.enum(["channel", "admin"]),
  description: z.string().nullable(),
  channelId: z.number().int().nullable(),
  scopes: z.array(z.string()),
  lastUsedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  _links: HalLinks$inboundSchema.optional(),
})
  .loose()
  .transform((v) => remap$(v, { _links: "links" }) as ApiKey);
