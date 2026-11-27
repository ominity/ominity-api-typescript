/*
 * GraphQL operation types.
 */

import * as z from "zod/v4";

export type GraphQLErrorLocation = { line: number; column: number };

/** An error of a GraphQL result (a field that failed, a validation problem). */
export type GraphQLError = {
  message: string;
  locations?: GraphQLErrorLocation[] | undefined;
  path?: Array<string | number> | undefined;
  extensions?: Record<string, unknown> | undefined;
};

export type GraphQLRequest<TVariables extends Record<string, unknown> = Record<string, unknown>> = {
  /** The GraphQL document. */
  query: string;
  /** Variables for the document. */
  variables?: TVariables | undefined;
  /** The operation to run when the document has several. */
  operationName?: string | undefined;
};

/**
 * A GraphQL result. As GraphQL does, a query that partly fails still
 * resolves: check `errors` next to `data`.
 */
export type GraphQLResponse<TData = Record<string, unknown>> = {
  data?: TData | null | undefined;
  errors?: GraphQLError[] | undefined;
  extensions?: Record<string, unknown> | undefined;
};

/** @internal */
export const GraphQLRequest$outboundSchema: z.ZodType<GraphQLRequest> = z.object({
  query: z.string().min(1),
  variables: z.record(z.string(), z.unknown()).optional(),
  operationName: z.string().optional(),
});

/** @internal */
export const GraphQLResponse$inboundSchema: z.ZodType<GraphQLResponse> = z.object({
  data: z.record(z.string(), z.unknown()).nullable().optional(),
  errors: z.array(z.object({
    message: z.string(),
    locations: z.array(z.object({ line: z.number(), column: z.number() })).optional(),
    path: z.array(z.union([z.string(), z.number()])).optional(),
    extensions: z.record(z.string(), z.unknown()).optional(),
  }).loose()).optional(),
  extensions: z.record(z.string(), z.unknown()).optional(),
}).loose() as unknown as z.ZodType<GraphQLResponse>;
