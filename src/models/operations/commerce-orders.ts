/*
 * Commerce Orders operations.
 */

import * as z from "zod/v4";
import { buildPaginated, Paginated } from "../pagination.js";
import { Order, Order$inboundSchema } from "../commerce/order.js";
import { HalLinks$inboundSchema } from "../hal.js";

export type ListOrdersRequest = {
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

export type ListOrdersResponse = Paginated<Order>;

/** @internal */
export const ListOrdersRequest$outboundSchema: z.ZodType<
    ListOrdersRequest
> = z.object({
    include: z.string().optional(),
    filter: z.record(z.string(), z.any()).optional(),
    sort: z.string().optional(),
    page: z.number().optional(),
    limit: z.number().optional(),
});

/** @internal */
export const ListOrdersResponse$inboundSchema: z.ZodType<
    ListOrdersResponse
> = z.object({
    _embedded: z.object({
        orders: z.array(Order$inboundSchema),
    }),
    count: z.number(),
    _links: HalLinks$inboundSchema.optional(),
}).transform((v) =>
    buildPaginated(
        v._embedded.orders,
        v.count,
        v._links,
    )
);

export type GetOrderRequest = {
    /**
     * Order ID.
     */
    id: string;
    /**
     * Include related resources.
     */
    include?: string | undefined;
};

export type GetOrderResponse = Order;

/** @internal */
export const GetOrderRequest$outboundSchema: z.ZodType<
    GetOrderRequest
> = z.object({
    id: z.string(),
    include: z.string().optional(),
});

/** @internal */
export const GetOrderResponse$inboundSchema: z.ZodType<
    GetOrderResponse
> = Order$inboundSchema;

export type CreateOrderRequest = Record<string, any>;
export type CreateOrderResponse = Order;

/** @internal */
export const CreateOrderRequest$outboundSchema: z.ZodType<CreateOrderRequest> = z.record(z.string(), z.any());
/** @internal */
export const CreateOrderResponse$inboundSchema: z.ZodType<CreateOrderResponse> = Order$inboundSchema;

/** An order address; fields left out keep their value. */
export type UpdateOrderAddressInput = {
    firstName?: string | null | undefined;
    lastName?: string | null | undefined;
    street?: string | null | undefined;
    number?: string | null | undefined;
    additional?: string | null | undefined;
    postalCode?: string | null | undefined;
    city?: string | null | undefined;
    region?: string | null | undefined;
    /** ISO 3166-1 alpha-2 code. */
    country?: string | null | undefined;
};

/**
 * Changes to an order, as the admin order page makes them. Fields left out keep
 * their value. A change of address country, postal code or tax exemption prices
 * the order again; addresses and tax details are locked once the order is
 * shipped, completed or closed (422 `order.details_locked`).
 */
export type UpdateOrderInput = {
    email?: string | null | undefined;
    companyName?: string | null | undefined;
    companyVat?: string | null | undefined;
    isTaxExempt?: boolean | undefined;
    channelId?: number | undefined;
    languageId?: number | null | undefined;
    billingAddress?: UpdateOrderAddressInput | undefined;
    shippingAddress?: UpdateOrderAddressInput | undefined;
    /** New status; its automations (customer emails, ...) run unless `silent`. */
    status?: string | undefined;
    /** Change the status without running its automations. */
    silent?: boolean | undefined;
};

/**
 * Update an order. Needs an admin API key with the `commerce.orders.view` and
 * `commerce.orders.edit` scopes.
 */
export type UpdateOrderRequest = {
    id: string;
    data: UpdateOrderInput | Record<string, any>;
};
export type UpdateOrderResponse = Order;

/** @internal */
export const UpdateOrderRequest$outboundSchema: z.ZodType<UpdateOrderRequest> = z.object({
    id: z.string(),
    data: z.record(z.string(), z.any()),
});
/** @internal */
export const UpdateOrderResponse$inboundSchema: z.ZodType<UpdateOrderResponse> = Order$inboundSchema;
