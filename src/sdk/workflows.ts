import { workflowRunsStart } from "../funcs/workflowRuns.js";
import { ClientSDK, RequestOptions } from "../lib/sdks.js";
import * as operations from "../models/operations/index.js";
import { unwrapAsync } from "../types/fp.js";

export class WorkflowRuns extends ClientSDK {
  /**
   * Start a run of a published workflow with an API request trigger
   * (`POST /workflows/{workflow}/runs`). Needs an admin API key with the
   * `automation.workflows.run` scope. Send an `Idempotency-Key` header in
   * `options.headers` to start a run once only.
   */
  async start(request: operations.StartWorkflowRunRequest, options?: RequestOptions): Promise<operations.StartWorkflowRunResponse> {
    return unwrapAsync(workflowRunsStart(this, request, options));
  }
}

export class Workflows extends ClientSDK {
  private _runs?: WorkflowRuns;
  get runs(): WorkflowRuns {
    return (this._runs ??= new WorkflowRuns(this._options));
  }

  protected override _propagateLanguage(language: string | undefined): void {
    this._runs?.setLanguage(language);
  }
}
