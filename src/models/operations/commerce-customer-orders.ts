import * as z from "zod/v4";
import { Order, Order$inboundSchema } from "../commerce/order.js";
import { Paginated } from "../pagination.js";
import { ListRequest, ListRequest$outboundSchema, paginatedSchema } from "./helpers.js";

export type ListCustomerOrdersRequest = ListRequest & { customerId: number };
export type ListCustomerOrdersResponse = Paginated<Order>;
export const ListCustomerOrdersRequest$outboundSchema: z.ZodType<ListCustomerOrdersRequest> = ListRequest$outboundSchema.extend({ customerId: z.number().int() });
export const ListCustomerOrdersResponse$inboundSchema = paginatedSchema("orders", Order$inboundSchema);
export type GetCustomerOrderRequest = { customerId: number; id: number; include?: string | undefined };
export type GetCustomerOrderResponse = Order;
export const GetCustomerOrderRequest$outboundSchema: z.ZodType<GetCustomerOrderRequest> = z.object({ customerId: z.number().int(), id: z.number().int(), include: z.string().optional() });
export const GetCustomerOrderResponse$inboundSchema = Order$inboundSchema;
export type CreateCustomerOrderRequest = { customerId: number; data: Record<string, unknown> };
export type CreateCustomerOrderResponse = Order;
export const CreateCustomerOrderRequest$outboundSchema: z.ZodType<CreateCustomerOrderRequest> = z.object({ customerId: z.number().int(), data: z.record(z.string(), z.unknown()) });
export const CreateCustomerOrderResponse$inboundSchema = Order$inboundSchema;
/** Changes to a draft order of the customer: its promotion codes (an empty list removes them). */
export type UpdateCustomerOrderInput = { promotionCodes?: string[] | undefined; [key: string]: unknown };
export type UpdateCustomerOrderRequest = { customerId: number; id: number; data: UpdateCustomerOrderInput };
export type UpdateCustomerOrderResponse = Order;
export const UpdateCustomerOrderRequest$outboundSchema: z.ZodType<UpdateCustomerOrderRequest> = z.object({ customerId: z.number().int(), id: z.number().int(), data: z.record(z.string(), z.unknown()) }) as unknown as z.ZodType<UpdateCustomerOrderRequest>;
export const UpdateCustomerOrderResponse$inboundSchema = Order$inboundSchema;
/** Cancel an order of the customer that is not paid yet. */
export type CancelCustomerOrderRequest = { customerId: number; id: number };
/** The cancelled order. */
export type CancelCustomerOrderResponse = Order;
/** @deprecated Use `CancelCustomerOrderRequest`. */
export type DeleteCustomerOrderRequest = CancelCustomerOrderRequest;
/** @deprecated The API returns the cancelled order; use `CancelCustomerOrderResponse`. */
export type DeleteCustomerOrderResponse = Order;
export const CancelCustomerOrderRequest$outboundSchema: z.ZodType<CancelCustomerOrderRequest> = z.object({ customerId: z.number().int(), id: z.number().int() });
export const CancelCustomerOrderResponse$inboundSchema = Order$inboundSchema;
/** @deprecated Use `CancelCustomerOrderRequest$outboundSchema`. */
export const DeleteCustomerOrderRequest$outboundSchema = CancelCustomerOrderRequest$outboundSchema;
/** @deprecated Use `CancelCustomerOrderResponse$inboundSchema`. */
export const DeleteCustomerOrderResponse$inboundSchema = CancelCustomerOrderResponse$inboundSchema;
