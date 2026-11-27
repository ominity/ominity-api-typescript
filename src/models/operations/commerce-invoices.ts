/*
 * Commerce Invoices operations.
 */

import * as z from "zod/v4";
import { buildPaginated, Paginated } from "../pagination.js";
import { Invoice, Invoice$inboundSchema } from "../commerce/invoice.js";
import { HalLinks$inboundSchema } from "../hal.js";

export type ListInvoicesRequest = {
    /**
     * Include related resources.
     */
    include?: string | undefined;
    /**
     * Filter by fields.
     */
    filter?: Record<string, any> | undefined;
    /**
     * Sort by fields.
     */
    sort?: string | undefined;
    /**
     * Page number.
     */
    page?: number | undefined;
    /**
     * Page limit.
     */
    limit?: number | undefined;
};

export type ListInvoicesResponse = Paginated<Invoice>;

/** @internal */
export const ListInvoicesRequest$outboundSchema: z.ZodType<
    ListInvoicesRequest
> = z.object({
    include: z.string().optional(),
    filter: z.record(z.string(), z.any()).optional(),
    sort: z.string().optional(),
    page: z.number().optional(),
    limit: z.number().optional(),
});

/** @internal */
export const ListInvoicesResponse$inboundSchema: z.ZodType<
    ListInvoicesResponse
> = z.object({
    _embedded: z.object({
        invoices: z.array(Invoice$inboundSchema),
    }),
    count: z.number(),
    _links: HalLinks$inboundSchema.optional(),
}).transform((v) =>
    buildPaginated(
        v._embedded.invoices,
        v.count,
        v._links,
    )
);

export type GetInvoiceRequest = {
    /**
     * Invoice ID.
     */
    id: number;
    /**
     * Include related resources.
     */
    include?: string | undefined;
};

export type GetInvoiceResponse = Invoice;

/** @internal */
export const GetInvoiceRequest$outboundSchema: z.ZodType<
    GetInvoiceRequest
> = z.object({
    id: z.number(),
    include: z.string().optional(),
});

/** @internal */
export const GetInvoiceResponse$inboundSchema: z.ZodType<
    GetInvoiceResponse
> = Invoice$inboundSchema;

/** The billing address printed on an invoice. */
export type InvoiceBillingAddressInput = {
    firstName: string;
    lastName: string;
    street: string;
    number: string;
    additional?: string | null | undefined;
    postalCode: string;
    city: string;
    region?: string | null | undefined;
    /** ISO 3166-1 alpha-2 code; decides the VAT rates. */
    country: string;
};

/** A line of a draft invoice. Totals and VAT are calculated from the lines. */
export type InvoiceLineInput = {
    /** An existing line to keep and change (updates). Lines left out are removed; lines without an id are added. */
    id?: number | null | undefined;
    title: string;
    description?: string | null | undefined;
    /** At least 1. */
    quantity: number;
    /** Unit price excluding VAT. */
    unitAmount: number | string;
    /** Tax group deciding the VAT rate; without one, no VAT is charged on the line. */
    taxGroupId?: number | null | undefined;
};

/** A draft invoice, as the invoice editor creates it. */
export type CreateInvoiceInput = {
    customerId?: number | null | undefined;
    /** Currency code; defaults to the billing country's currency, then the default currency. */
    currency?: string | null | undefined;
    /** Invoice date (`YYYY-MM-DD`); set to the issue date when issued without one. */
    invoicedAt?: string | null | undefined;
    /** Due date, not before the invoice date. */
    dueAt?: string | null | undefined;
    email?: string | null | undefined;
    companyName?: string | null | undefined;
    companyVat?: string | null | undefined;
    taxExempt?: boolean | null | undefined;
    billingAddress: InvoiceBillingAddressInput;
    notes?: string | null | undefined;
    /** At least one line. */
    lines: InvoiceLineInput[];
    /** Issue the invoice right after saving (it gets its number). Needs the `commerce.invoices.issue` scope. */
    issue?: boolean | null | undefined;
    /** Also send the issued invoice to the customer. Needs the `commerce.invoices.send` scope. */
    send?: boolean | null | undefined;
};

/** Changes to a draft invoice. Fields left out keep their value; `lines` replaces the lines. */
export type UpdateInvoiceInput = Omit<Partial<CreateInvoiceInput>, "billingAddress"> & {
    billingAddress?: Partial<InvoiceBillingAddressInput> | undefined;
};

/**
 * Create a draft invoice. Needs an admin API key with the
 * `commerce.invoices.view` and `commerce.invoices.edit` scopes.
 */
export type CreateInvoiceRequest = { data: CreateInvoiceInput };
export type CreateInvoiceResponse = Invoice;
export const CreateInvoiceRequest$outboundSchema: z.ZodType<CreateInvoiceRequest> = z.object({ data: z.record(z.string(), z.unknown()) }) as unknown as z.ZodType<CreateInvoiceRequest>;
export const CreateInvoiceResponse$inboundSchema = Invoice$inboundSchema;

/**
 * Change a draft invoice (an issued invoice is refused). Needs an admin API key
 * with the `commerce.invoices.view` and `commerce.invoices.edit` scopes.
 */
export type UpdateInvoiceRequest = { id: number; data: UpdateInvoiceInput };
export type UpdateInvoiceResponse = Invoice;
export const UpdateInvoiceRequest$outboundSchema: z.ZodType<UpdateInvoiceRequest> = z.object({ id: z.number().int(), data: z.record(z.string(), z.unknown()) }) as unknown as z.ZodType<UpdateInvoiceRequest>;
export const UpdateInvoiceResponse$inboundSchema = Invoice$inboundSchema;

export type DownloadInvoicePdfRequest = { id: number };
export type DownloadInvoicePdfResponse = Uint8Array;
export const DownloadInvoicePdfRequest$outboundSchema: z.ZodType<DownloadInvoicePdfRequest> = z.object({ id: z.number().int() });
export const DownloadInvoicePdfResponse$inboundSchema: z.ZodType<Uint8Array> = z.instanceof(Uint8Array);
