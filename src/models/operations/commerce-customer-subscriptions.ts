import * as z from "zod/v4";
import { Product, Product$inboundSchema } from "../commerce/product.js";
import { Subscription, Subscription$inboundSchema } from "../commerce/subscription.js";
import { SubscriptionChange, SubscriptionChange$inboundSchema, SubscriptionTransition, SubscriptionTransition$inboundSchema } from "../commerce/subscription-change.js";
import { Paginated } from "../pagination.js";
import { ListRequest, ListRequest$outboundSchema, paginatedSchema } from "./helpers.js";

export type ListCustomerSubscriptionsRequest = ListRequest & { customerId: number };
export type ListCustomerSubscriptionsResponse = Paginated<Subscription>;
export const ListCustomerSubscriptionsRequest$outboundSchema: z.ZodType<ListCustomerSubscriptionsRequest> = ListRequest$outboundSchema.extend({ customerId: z.number().int() });
export const ListCustomerSubscriptionsResponse$inboundSchema = paginatedSchema("subscriptions", Subscription$inboundSchema);

export type GetCustomerSubscriptionRequest = { customerId: number; id: number; include?: string | undefined };
export type GetCustomerSubscriptionResponse = Subscription;
export const GetCustomerSubscriptionRequest$outboundSchema: z.ZodType<GetCustomerSubscriptionRequest> = z.object({ customerId: z.number().int(), id: z.number().int(), include: z.string().optional() });
export const GetCustomerSubscriptionResponse$inboundSchema = Subscription$inboundSchema;

/** An amount in a currency, e.g. `{ value: "29.00", currency: "EUR" }`. */
export type SubscriptionAmountInput = { value: string | number; currency: string };

/**
 * A subscription granted without an order (migrated, or given by an
 * administrator). Nothing is billed until `dueAt`.
 */
export type CreateCustomerSubscriptionInput = {
    productId: number;
    intervalId: number;
    recurringAmount: SubscriptionAmountInput;
    /** Whether `recurringAmount` includes tax. */
    recurringAmountType: "inclusive" | "exclusive";
    /** The first billing's amount when it differs; same currency as `recurringAmount`. */
    firstAmount?: SubscriptionAmountInput | null | undefined;
    /** `active` (default) or `pending`. */
    status?: "active" | "pending" | undefined;
    /** First billing date (`YYYY-MM-DD`). */
    dueAt: string;
    autoRenew?: boolean | undefined;
    isPausable?: boolean | undefined;
    maxIntervals?: number | null | undefined;
    /** Record the time before `dueAt` as a trial of this many days (1-365). */
    trialDays?: number | null | undefined;
    /** Internal note for administrators. */
    note?: string | null | undefined;
    /** Why the subscription is created without an order; recorded in the audit log. */
    reason: string;
};

/**
 * Create a subscription for the customer. Needs an admin API key with the
 * `subscriptions.edit` scope; customers subscribe by ordering instead.
 */
export type CreateCustomerSubscriptionRequest = { customerId: number; data: CreateCustomerSubscriptionInput };
export type CreateCustomerSubscriptionResponse = Subscription;
export const CreateCustomerSubscriptionRequest$outboundSchema: z.ZodType<CreateCustomerSubscriptionRequest> = z.object({ customerId: z.number().int(), data: z.record(z.string(), z.unknown()) }) as unknown as z.ZodType<CreateCustomerSubscriptionRequest>;
export const CreateCustomerSubscriptionResponse$inboundSchema = Subscription$inboundSchema;

export type UpdateCustomerSubscriptionRequest = { customerId: number; id: number; data: { paused?: boolean | undefined } };
export type UpdateCustomerSubscriptionResponse = Subscription;
export const UpdateCustomerSubscriptionRequest$outboundSchema: z.ZodType<UpdateCustomerSubscriptionRequest> = z.object({ customerId: z.number().int(), id: z.number().int(), data: z.object({ paused: z.boolean().optional() }) });
export const UpdateCustomerSubscriptionResponse$inboundSchema = Subscription$inboundSchema;

export type DeleteCustomerSubscriptionRequest = { customerId: number; id: number };
export type DeleteCustomerSubscriptionResponse = void;
export const DeleteCustomerSubscriptionRequest$outboundSchema: z.ZodType<DeleteCustomerSubscriptionRequest> = z.object({ customerId: z.number().int(), id: z.number().int() });
export const DeleteCustomerSubscriptionResponse$inboundSchema: z.ZodType<void> = z.void();

export type RenewCustomerSubscriptionRequest = { customerId: number; id: number; include?: string | undefined };
export type RenewCustomerSubscriptionResponse = Subscription;
export const RenewCustomerSubscriptionRequest$outboundSchema: z.ZodType<RenewCustomerSubscriptionRequest> = GetCustomerSubscriptionRequest$outboundSchema;
export const RenewCustomerSubscriptionResponse$inboundSchema = Subscription$inboundSchema;

/** @deprecated Use `ListCustomerSubscriptionTransitionsRequest` (`GET .../transitions`). */
export type ListCustomerSubscriptionTransitionProductsRequest = ListRequest & { customerId: number; subscriptionId: number };
export type ListCustomerSubscriptionTransitionProductsResponse = Paginated<Product>;
export const ListCustomerSubscriptionTransitionProductsRequest$outboundSchema: z.ZodType<ListCustomerSubscriptionTransitionProductsRequest> = ListRequest$outboundSchema.extend({ customerId: z.number().int(), subscriptionId: z.number().int() });
export const ListCustomerSubscriptionTransitionProductsResponse$inboundSchema = paginatedSchema("products", Product$inboundSchema);

/** @deprecated Use `QuoteCustomerSubscriptionChangeRequest` (`POST .../changes/quote`). */
export type GetCustomerSubscriptionTransitionProductRequest = { customerId: number; subscriptionId: number; productId: number; include?: string | undefined };
export type GetCustomerSubscriptionTransitionProductResponse = Product;
export const GetCustomerSubscriptionTransitionProductRequest$outboundSchema: z.ZodType<GetCustomerSubscriptionTransitionProductRequest> = z.object({ customerId: z.number().int(), subscriptionId: z.number().int(), productId: z.number().int(), include: z.string().optional() });
export const GetCustomerSubscriptionTransitionProductResponse$inboundSchema = Product$inboundSchema;

export type ListCustomerSubscriptionTransitionsRequest = { customerId: number; subscriptionId: number };
export type ListCustomerSubscriptionTransitionsResponse = { count: number; items: SubscriptionTransition[] };
export const ListCustomerSubscriptionTransitionsRequest$outboundSchema: z.ZodType<ListCustomerSubscriptionTransitionsRequest> = z.object({ customerId: z.number().int(), subscriptionId: z.number().int() });
export const ListCustomerSubscriptionTransitionsResponse$inboundSchema: z.ZodType<ListCustomerSubscriptionTransitionsResponse> = z.object({
  count: z.number().int(),
  _embedded: z.object({ transitions: z.array(SubscriptionTransition$inboundSchema) }),
}).transform((value) => ({ count: value.count, items: value._embedded.transitions }));

export type QuoteCustomerSubscriptionChangeRequest = { customerId: number; subscriptionId: number; data: { toOfferId: number; timing?: "immediate" | "period_end" | undefined } };
export type QuoteCustomerSubscriptionChangeResponse = SubscriptionChange;
export const QuoteCustomerSubscriptionChangeRequest$outboundSchema: z.ZodType<QuoteCustomerSubscriptionChangeRequest> = z.object({ customerId: z.number().int(), subscriptionId: z.number().int(), data: z.object({ toOfferId: z.number().int(), timing: z.enum(["immediate", "period_end"]).optional() }) });
export const QuoteCustomerSubscriptionChangeResponse$inboundSchema = SubscriptionChange$inboundSchema;

/**
 * Confirms a quote. `promotionCodes` apply to the order of an immediate upgrade; a code that is not valid or does not
 * apply refuses the confirmation (`order.promotion_code_invalid` / `order.promotion_code_not_applicable`).
 */
export type ConfirmCustomerSubscriptionChangeRequest = { customerId: number; subscriptionId: number; data: { quoteId: string; promotionCodes?: string[] | undefined } };
export type ConfirmCustomerSubscriptionChangeResponse = SubscriptionChange;
export const ConfirmCustomerSubscriptionChangeRequest$outboundSchema: z.ZodType<ConfirmCustomerSubscriptionChangeRequest> = z.object({ customerId: z.number().int(), subscriptionId: z.number().int(), data: z.object({ quoteId: z.string(), promotionCodes: z.array(z.string()).optional() }) });
export const ConfirmCustomerSubscriptionChangeResponse$inboundSchema = SubscriptionChange$inboundSchema;

/**
 * Sets the promotion codes of a quoted immediate upgrade: they are checked and priced on the order the upgrade gets,
 * and the quote shows the discount (`quote.discount`, `quote.due`); confirming applies them. An empty list removes them.
 * A code that is not valid or does not apply is refused (`order.promotion_code_invalid` /
 * `order.promotion_code_not_applicable`, under `promotionCodes`).
 */
export type UpdateCustomerSubscriptionChangeRequest = { customerId: number; subscriptionId: number; changeId: string; data: { promotionCodes: string[] } };
export type UpdateCustomerSubscriptionChangeResponse = SubscriptionChange;
export const UpdateCustomerSubscriptionChangeRequest$outboundSchema: z.ZodType<UpdateCustomerSubscriptionChangeRequest> = z.object({ customerId: z.number().int(), subscriptionId: z.number().int(), changeId: z.string(), data: z.object({ promotionCodes: z.array(z.string()) }) });
export const UpdateCustomerSubscriptionChangeResponse$inboundSchema = SubscriptionChange$inboundSchema;

export type CancelCustomerSubscriptionChangeRequest = { customerId: number; subscriptionId: number; changeId: string };
export type CancelCustomerSubscriptionChangeResponse = void;
export const CancelCustomerSubscriptionChangeRequest$outboundSchema: z.ZodType<CancelCustomerSubscriptionChangeRequest> = z.object({ customerId: z.number().int(), subscriptionId: z.number().int(), changeId: z.string() });
export const CancelCustomerSubscriptionChangeResponse$inboundSchema: z.ZodType<void> = z.void();

/** Without `quoteId` the cancellation is quoted; with the `id` of that quote it is confirmed. */
export type CancelCustomerSubscriptionRequest = { customerId: number; subscriptionId: number; data?: { quoteId?: string | undefined; timing?: "immediate" | "period_end" | undefined } | undefined };
export type CancelCustomerSubscriptionResponse = SubscriptionChange;
export const CancelCustomerSubscriptionRequest$outboundSchema: z.ZodType<CancelCustomerSubscriptionRequest> = z.object({ customerId: z.number().int(), subscriptionId: z.number().int(), data: z.object({ quoteId: z.string().optional(), timing: z.enum(["immediate", "period_end"]).optional() }).optional() });
export const CancelCustomerSubscriptionResponse$inboundSchema = SubscriptionChange$inboundSchema;

export type RevokeCustomerSubscriptionCancellationRequest = { customerId: number; subscriptionId: number };
export type RevokeCustomerSubscriptionCancellationResponse = void;
export const RevokeCustomerSubscriptionCancellationRequest$outboundSchema: z.ZodType<RevokeCustomerSubscriptionCancellationRequest> = z.object({ customerId: z.number().int(), subscriptionId: z.number().int() });
export const RevokeCustomerSubscriptionCancellationResponse$inboundSchema: z.ZodType<void> = z.void();
