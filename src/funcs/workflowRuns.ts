import { ClientSDK, RequestOptions } from "../lib/sdks.js";
import { executeOperation } from "../lib/operation.js";
import * as operations from "../models/operations/index.js";

/**
 * Starts a run of a published workflow with an API request trigger. Needs an
 * admin API key with the `automation.workflows.run` scope.
 */
export const workflowRunsStart = (client: ClientSDK, request: operations.StartWorkflowRunRequest, options?: RequestOptions) => executeOperation(client, request, { operationID: "workflows.runs.start", method: "POST", path: (v) => `/workflows/${encodeURIComponent(v.workflow)}/runs`, requestSchema: operations.StartWorkflowRunRequest$outboundSchema, responseSchema: operations.StartWorkflowRunResponse$inboundSchema, body: (v) => ({ input: v.input ?? {} }), successStatus: [200, 201, 202] }, options);
