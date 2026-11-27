/*
 * Workflow run operation types.
 */

import * as z from "zod/v4";

export type StartWorkflowRunRequest = {
  /** The workflow's UUID or key. */
  workflow: string;
  /** The run's input, matching the workflow's request trigger inputs. */
  input?: Record<string, unknown> | undefined;
};

/** The answer when the workflow does not answer the request itself. */
export type WorkflowRunStarted = {
  /** `false` when the trigger's filters skipped the run. */
  started: boolean;
  /** The run's UUID, `null` when not started. */
  id: string | null;
  status?: string | undefined;
};

/**
 * `WorkflowRunStarted`, or the body the workflow answers with (a "respond to
 * request" step), which can be any JSON value.
 */
export type StartWorkflowRunResponse = WorkflowRunStarted | unknown;

/** @internal */
export const StartWorkflowRunRequest$outboundSchema: z.ZodType<StartWorkflowRunRequest> = z.object({
  workflow: z.string().min(1),
  input: z.record(z.string(), z.unknown()).optional(),
});

/** @internal */
export const StartWorkflowRunResponse$inboundSchema: z.ZodType<StartWorkflowRunResponse> = z.unknown();
