/*
 * CMS Page model.
 */

import * as z from "zod/v4";
import { remap as remap$ } from "../../lib/primitives.js";
import { Tag, Tag$inboundSchema } from "../common/tag.js";
import { Route, Route$inboundSchema } from "../commerce/route.js";
import { HalLinks, HalLinks$inboundSchema } from "../hal.js";

export type PageMeta = {
    title: string | null;
    description: string | null;
    keywords: string | null;
    /** JSON-LD. */
    schema?: unknown;
    og: {
        title: string | null;
        description: string | null;
        image?: unknown;
    };
};

export type Page = {
    resource: string;
    id: number;
    name: string;
    /** `draft`, `scheduled` or `published`. */
    status: string | null;
    /** The slug in the request's content language. */
    slug: string | null;
    meta: PageMeta | null;
    /** The page's route per language code. */
    routes: Record<string, Route>;
    layoutId: number | null;
    isCached: boolean;
    /** The rendered page content, with `include=content`. */
    content?: unknown;
    publishedAt: string | null;
    createdAt: string;
    updatedAt: string;
    /** Embedded with `include=tags`. */
    tags?: Tag[] | undefined;
    links?: HalLinks;
    /** @deprecated The API does not return this field; use `meta.title` or `name`. */
    title?: string | undefined;
    /** @deprecated The API does not return this field; use `meta.description`. */
    description?: string | undefined;
    /** @deprecated The API does not return this field. */
    type?: string | undefined;
    /** @deprecated The API does not return this field; use `status`. */
    published?: boolean | undefined;
};

const nullableString = z.string().nullable().optional().transform((v) => v ?? null);

const PageMeta$inboundSchema = z.object({
    title: nullableString,
    description: nullableString,
    keywords: nullableString,
    schema: z.unknown().optional(),
    og: z.object({
        title: nullableString,
        description: nullableString,
        image: z.unknown().optional(),
    }).loose().optional().transform((v) => v ?? { title: null, description: null }),
}).loose();

/** @internal */
export const Page$inboundSchema: z.ZodType<Page> = z.object({
    resource: z.string(),
    id: z.number(),
    name: z.string(),
    status: nullableString,
    slug: nullableString,
    meta: PageMeta$inboundSchema.nullable().optional().transform((v) => v ?? null),
    // Without languages the routes serialize as an empty JSON array.
    routes: z.union([
        z.record(z.string(), Route$inboundSchema),
        z.array(z.unknown()).length(0).transform(() => ({})),
    ]).optional().transform((v) => v ?? {}),
    layoutId: z.number().nullable().optional().transform((v) => v ?? null),
    isCached: z.boolean().optional().transform((v) => v ?? false),
    content: z.unknown().optional(),
    publishedAt: nullableString,
    createdAt: z.string(),
    updatedAt: z.string(),
    _embedded: z.object({ tags: z.array(Tag$inboundSchema).optional() }).loose().optional(),
    _links: HalLinks$inboundSchema.optional(),
}).loose().transform((v) => {
    const { _embedded, ...rest } = v;
    const page = remap$(rest, {
        "_links": "links",
    }) as Page;
    if (_embedded?.tags) {
        page.tags = _embedded.tags;
    }
    return page;
}) as unknown as z.ZodType<Page>;
