/*
 * Commerce Product Group model.
 */

import * as z from "zod/v4";
import { remap as remap$ } from "../../lib/primitives.js";
import { HalLinks, HalLinks$inboundSchema } from "../hal.js";

/** A product in a product group (variant picker), present with `include=products`. */
export type ProductGroupProduct = {
  resource: string;
  label: string | null;
  productId: number;
  /** The product's storefront route. */
  route?: unknown;
  order: number | null;
  /** Image of the option, on groups of type `image`. */
  image?: unknown;
  /** Colour of the option, on groups of type `color`. */
  color?: unknown;
};

export type ProductGroup = {
  resource: string;
  id: number;
  label: string | null;
  /** Display type: `label`, `image` or `color`. */
  type: string | null;
  order: number | null;
  isReviewsGrouped: boolean;
  products?: ProductGroupProduct[] | undefined;
  createdAt: string;
  updatedAt: string;
  links?: HalLinks;
  /** @deprecated The API never returned this field; use `label`. */
  name?: string | undefined;
  /** @deprecated The API never returned this field. */
  slug?: string | undefined;
  /** @deprecated The API never returned this field. */
  description?: string | null | undefined;
  /** @deprecated The API never returned this field. */
  parentId?: number | null | undefined;
  /** @deprecated The API never returned this field. */
  metaTitle?: string | null | undefined;
  /** @deprecated The API never returned this field. */
  metaDescription?: string | null | undefined;
  /** @deprecated The API never returned this field. */
  metaKeywords?: string | null | undefined;
};

const ProductGroupProduct$inboundSchema: z.ZodType<ProductGroupProduct> = z.object({
  resource: z.string(),
  label: z.string().nullable(),
  productId: z.number(),
  route: z.unknown().optional(),
  order: z.number().nullable(),
  image: z.unknown().optional(),
  color: z.unknown().optional(),
}).loose() as unknown as z.ZodType<ProductGroupProduct>;

/** @internal */
export const ProductGroup$inboundSchema: z.ZodType<ProductGroup> = z.object({
  resource: z.string(),
  id: z.number(),
  label: z.string().nullable(),
  type: z.string().nullable(),
  order: z.number().nullable(),
  // Not cast by the API: MySQL returns 0/1.
  isReviewsGrouped: z.union([z.boolean(), z.number()]).transform(Boolean),
  // A collection serializes as an object when its keys are not sequential.
  products: z.union([
    z.array(ProductGroupProduct$inboundSchema),
    z.record(z.string(), ProductGroupProduct$inboundSchema).transform((value) => Object.values(value)),
  ]).optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  _links: HalLinks$inboundSchema.optional(),
}).loose().transform((v) => {
  return remap$(v, {
    "_links": "links",
  }) as ProductGroup;
});
