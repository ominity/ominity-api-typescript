/*
 * Route model.
 */

import * as z from "zod/v4";

export type RouteParameters = Record<string, string | number | boolean | null>;

export type Route = {
  resource: string;
  name: string;
  locale: string | null;
  parameters: RouteParameters;
};

/** @internal */
export const RouteParameters$inboundSchema: z.ZodType<RouteParameters> = z.union([
  z.record(
    z.string(),
    z.union([z.string(), z.number(), z.boolean(), z.null()]),
  ),
  // A route without parameters serializes as an empty JSON array.
  z.array(z.unknown()).length(0).transform(() => ({})),
]) as unknown as z.ZodType<RouteParameters>;

/** @internal */
export const Route$inboundSchema: z.ZodType<Route> = z.object({
  resource: z.string(),
  name: z.string(),
  locale: z.string().nullable().optional().transform((v) => v ?? null),
  parameters: RouteParameters$inboundSchema,
});
