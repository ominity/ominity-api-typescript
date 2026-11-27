/*
 * Commerce Amount model.
 */

import * as z from "zod/v4";

export type CurrencyAmount = {
  value?: string | undefined;
  amount?: string | undefined;
  currency: string;
};

/** @internal */
export const CurrencyAmount$inboundSchema: z.ZodType<CurrencyAmount> = z.object({
  // Some amounts come from uncast columns and arrive as numbers; the SDK always returns strings.
  value: z.union([z.string(), z.number()]).transform(String).optional(),
  amount: z.union([z.string(), z.number()]).transform(String).optional(),
  currency: z.string(),
}) as unknown as z.ZodType<CurrencyAmount>;

/** @internal */
export const CurrencyAmount$outboundSchema: z.ZodType<CurrencyAmount> = z.object({
  value: z.string().optional(),
  amount: z.string().optional(),
  currency: z.string(),
});
