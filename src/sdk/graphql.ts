import { graphqlQuery } from "../funcs/graphql.js";
import { ClientSDK, RequestOptions } from "../lib/sdks.js";
import * as operations from "../models/operations/index.js";
import { unwrapAsync } from "../types/fp.js";

export class GraphQL extends ClientSDK {
  /**
   * Run a GraphQL query (`POST /graphql`). Needs an API key; user access
   * tokens get a 403. Field errors come back in `errors` next to `data`;
   * a document that cannot run throws an `ErrorResponse`.
   */
  async query<TData = Record<string, unknown>, TVariables extends Record<string, unknown> = Record<string, unknown>>(
    request: operations.GraphQLRequest<TVariables>,
    options?: RequestOptions,
  ): Promise<operations.GraphQLResponse<TData>> {
    return unwrapAsync(graphqlQuery(this, request, options)) as Promise<operations.GraphQLResponse<TData>>;
  }
}
