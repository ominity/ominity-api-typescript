import * as z from "zod/v4";
import { ShippingClass, ShippingClass$inboundSchema } from "../commerce/shipping-class.js";
import { Paginated } from "../pagination.js";
import { ListRequest, ListRequest$outboundSchema, paginatedSchema } from "./helpers.js";

export type ListShippingClassesRequest = ListRequest;
export type ListShippingClassesResponse = Paginated<ShippingClass>;
export const ListShippingClassesRequest$outboundSchema: z.ZodType<ListShippingClassesRequest> = ListRequest$outboundSchema;
export const ListShippingClassesResponse$inboundSchema = paginatedSchema("shipping_classes", ShippingClass$inboundSchema);
export type GetShippingClassRequest = { id: string };
export type GetShippingClassResponse = ShippingClass;
export const GetShippingClassRequest$outboundSchema: z.ZodType<GetShippingClassRequest> = z.object({ id: z.union([z.string(), z.number().int()]).transform(String) }) as unknown as z.ZodType<GetShippingClassRequest>;
export const GetShippingClassResponse$inboundSchema = ShippingClass$inboundSchema;
