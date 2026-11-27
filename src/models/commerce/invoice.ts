/*
 * Invoice model.
 */

import * as z from "zod/v4";
import { remap as remap$ } from "../../lib/primitives.js";
import * as openEnums from "../../types/enums.js";
import { OpenEnum } from "../../types/enums.js";
import { Address, Address$inboundSchema } from "./address.js";
import { CurrencyAmount, CurrencyAmount$inboundSchema } from "../common/amount.js";
import { HalLinks, HalLinks$inboundSchema } from "../hal.js";

export const InvoiceStatus = {
    Paid: "paid",
    Credited: "credited",
    Open: "open",
    Overdue: "overdue",
    Voided: "voided",
    Draft: "draft",
} as const;
export type InvoiceStatus = OpenEnum<typeof InvoiceStatus>;

/** A line of an invoice, present with `include=lines`. */
export type InvoiceLine = {
    resource: string;
    id: number;
    invoiceId: number;
    title: string;
    description: string | null;
    quantity: number;
    unitPrice: CurrencyAmount;
    discountAmount: CurrencyAmount;
    vatAmount: CurrencyAmount;
    totalAmount: CurrencyAmount;
    /** VAT rate in percent, e.g. `"21.00"`. */
    vatRate: string;
    /** The order line, product, ... the invoice line bills, when known. */
    orderable?: { type: string; id: number } | undefined;
    updatedAt: string;
    createdAt: string;
};

export type Invoice = {
    resource: string;
    id: number;
    customerId: number | null;
    /** `null` until the invoice is issued (drafts have no number). */
    number: string | null;
    status: InvoiceStatus;
    email: string | null;
    companyName: string | null;
    companyVat: string | null;
    billingAddress: Address;
    subtotalAmount: CurrencyAmount;
    discountAmount: CurrencyAmount;
    vatAmount: CurrencyAmount;
    totalAmount: CurrencyAmount;
    amountPaid: CurrencyAmount;
    isTaxExempt: boolean;
    notes: string;
    invoicedAt: string | null;
    dueAt: string | null;
    paidAt: string | null;
    /** Present with `include=lines`. */
    lines?: InvoiceLine[] | undefined;
    updatedAt: string;
    createdAt: string;
    links?: HalLinks;
};

/** @internal */
export const InvoiceLine$inboundSchema: z.ZodType<InvoiceLine> = z.object({
    resource: z.string(),
    id: z.number(),
    invoiceId: z.number(),
    title: z.string(),
    description: z.string().nullable(),
    quantity: z.number(),
    unitPrice: CurrencyAmount$inboundSchema,
    discountAmount: CurrencyAmount$inboundSchema,
    vatAmount: CurrencyAmount$inboundSchema,
    totalAmount: CurrencyAmount$inboundSchema,
    vatRate: z.union([z.string(), z.number()]).transform(String),
    orderable: z.object({ type: z.string(), id: z.number() }).optional(),
    updatedAt: z.string(),
    createdAt: z.string(),
}).loose() as unknown as z.ZodType<InvoiceLine>;

/** @internal */
export const InvoiceStatus$inboundSchema: z.ZodType<InvoiceStatus, unknown> = openEnums
    .inboundSchema(InvoiceStatus);

/** @internal */
export const Invoice$inboundSchema: z.ZodType<Invoice> = z.object({
    resource: z.string(),
    id: z.number(),
    customerId: z.number().nullable(),
    number: z.string().nullable(),
    status: InvoiceStatus$inboundSchema,
    email: z.string().nullable(),
    companyName: z.string().nullable(),
    companyVat: z.string().nullable(),
    billingAddress: Address$inboundSchema,
    subtotalAmount: CurrencyAmount$inboundSchema,
    discountAmount: CurrencyAmount$inboundSchema,
    vatAmount: CurrencyAmount$inboundSchema,
    totalAmount: CurrencyAmount$inboundSchema,
    amountPaid: CurrencyAmount$inboundSchema,
    isTaxExempt: z.boolean(),
    notes: z.string(),
    invoicedAt: z.string().nullable(),
    dueAt: z.string().nullable(),
    paidAt: z.string().nullable(),
    lines: z.array(InvoiceLine$inboundSchema).optional(),
    updatedAt: z.string(),
    createdAt: z.string(),
    _links: HalLinks$inboundSchema.optional(),
}).transform((v) => remap$(v, { _links: "links" }) as Invoice);
