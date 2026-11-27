import { ClientSDK, RequestOptions } from "../lib/sdks.js";
import { executeOperation } from "../lib/operation.js";
import * as operations from "../models/operations/index.js";

/**
 * Runs a GraphQL query. Needs an API key: user access tokens get a 403.
 */
export const graphqlQuery = (client: ClientSDK, request: operations.GraphQLRequest, options?: RequestOptions) => executeOperation(client, request, { operationID: "graphql.query", method: "POST", path: () => "/graphql", requestSchema: operations.GraphQLRequest$outboundSchema, responseSchema: operations.GraphQLResponse$inboundSchema, body: (v) => v, successStatus: 200 }, options);
