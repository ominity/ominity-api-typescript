/*
 * CMS Menu model.
 */

import * as z from "zod/v4";
import { remap as remap$ } from "../../lib/primitives.js";
import { HalLinks, HalLinks$inboundSchema } from "../hal.js";

export type Menu = {
    resource: string;
    id: number;
    name: string;
    identifier: string | null;
    /** The rendered item tree, with `include=rendered`. */
    rendered?: unknown;
    /** @deprecated The API does not return this field; use `identifier`. */
    slug?: string | undefined;
    createdAt: string;
    updatedAt: string;
    links?: HalLinks;
};

/** @internal */
export const Menu$inboundSchema: z.ZodType<Menu> = z.object({
    resource: z.string(),
    id: z.number(),
    name: z.string(),
    identifier: z.string().nullable().optional().transform((v) => v ?? null),
    rendered: z.unknown().optional(),
    createdAt: z.string(),
    updatedAt: z.string(),
    _links: HalLinks$inboundSchema.optional(),
}).loose().transform((v) => {
    return remap$(v, {
        "_links": "links",
    }) as Menu;
});
