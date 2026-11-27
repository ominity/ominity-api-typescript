import * as z from "zod/v4";
import { remap as remap$ } from "../../lib/primitives.js";
import { CurrencyAmount, CurrencyAmount$inboundSchema } from "../common/amount.js";
import { HalLinks, HalLinks$inboundSchema } from "../hal.js";

export type ShippingMethodContext = {
  subtotalAmount: CurrencyAmount;
  taxAmount: CurrencyAmount;
  totalAmount: CurrencyAmount;
  taxRate: number;
};

export type ShippingMethod = {
  resource: "shipping_method";
  /** UUID. */
  id: string;
  zoneId: string;
  classId: string | null;
  deliveryTimeId: string | null;
  name: string;
  description: string | null;
  isEnabled: boolean;
  context?: ShippingMethodContext | undefined;
  updatedAt: string;
  createdAt: string;
  links?: HalLinks | undefined;
};

/** @internal */
export const ShippingMethodContext$inboundSchema: z.ZodType<ShippingMethodContext> = z.object({
  subtotalAmount: CurrencyAmount$inboundSchema,
  taxAmount: CurrencyAmount$inboundSchema,
  totalAmount: CurrencyAmount$inboundSchema,
  taxRate: z.number(),
});

/** @internal */
export const ShippingMethod$inboundSchema: z.ZodType<ShippingMethod> = z.object({
  resource: z.literal("shipping_method"),
  id: z.string(),
  zoneId: z.string(),
  classId: z.string().nullable(),
  deliveryTimeId: z.string().nullable(),
  name: z.string(),
  description: z.string().nullable(),
  isEnabled: z.boolean(),
  context: ShippingMethodContext$inboundSchema.optional(),
  updatedAt: z.string(),
  createdAt: z.string(),
  _links: HalLinks$inboundSchema.optional(),
}).loose().transform((value) => remap$(value, { _links: "links" }) as ShippingMethod);

/** @internal */
export const ShippingMethod$outboundSchema = ShippingMethod$inboundSchema;
