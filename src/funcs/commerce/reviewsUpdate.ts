/*
 * Update review function.
 */

import { ClientSDK, RequestOptions } from "../../lib/sdks.js";
import * as operations from "../../models/operations/index.js";
import * as M from "../../lib/matchers.js";
import {
    encodeJSON,
} from "../../lib/encodings.js";
import { pathToFunc } from "../../lib/url.js";
import { extractSecurity, resolveGlobalSecurity } from "../../lib/security.js";
import { OminityError } from "../../models/errors/ominity-error.js";
import { ConnectionError, InvalidRequestError, UnexpectedClientError, RequestAbortedError, RequestTimeoutError } from "../../models/errors/http-client-errors.js";
import { Result } from "../../types/fp.js";
import * as errors from "../../models/errors/index.js";

export function reviewsUpdate(
    client: ClientSDK,
    request: operations.UpdateReviewRequest,
    options?: RequestOptions,
): Promise<
    Result<
        operations.UpdateReviewResponse,
        | OminityError
        | ConnectionError
        | InvalidRequestError
        | UnexpectedClientError
        | RequestAbortedError
        | RequestTimeoutError
    >
> {
    return $do(client, request, options);
}

async function $do(
    client: ClientSDK,
    request: operations.UpdateReviewRequest,
    options?: RequestOptions,
): Promise<
    Result<
        operations.UpdateReviewResponse,
        | OminityError
        | ConnectionError
        | InvalidRequestError
        | UnexpectedClientError
        | RequestAbortedError
        | RequestTimeoutError
    >
> {
    const path = pathToFunc("/commerce/reviews/{id}")({
        id: request.id,
    });

    const headers = new Headers({
        "Content-Type": "application/json",
        Accept: "application/hal+json",
    });

    const securityInput = await extractSecurity(client._options.security);
    const security = resolveGlobalSecurity(securityInput);

    const context = {
        operationID: "updateReview",
        oAuth2Scopes: [],
        securitySource: client._options.security,
        baseURL: client._baseURL,
        retryConfig: options?.retries || client._options.retryConfig || { strategy: "none" },
        resolvedSecurity: security,
        options: options,
    };

    const body = encodeJSON("body", request.data, { explode: true });

    const requestRes = client._createRequest(
        context,
        {
            security: security,
            method: "PATCH",
            path: path,
            headers: headers,
            body: body,
            timeoutMs: options?.timeoutMs || client._options.timeoutMs || -1,
        },
        options
    );
    if (!requestRes.ok) {
        return requestRes;
    }
    const req = requestRes.value;

    const doResult = await client._do(req, {
        context,
        errorCodes: ["400", "401", "403", "404", "4XX", "500", "5XX"],
        retryConfig: options?.retries || client._options.retryConfig || { strategy: "none" },
        retryCodes: options?.retryCodes || ["429", "500", "502", "503", "504"],
    });
    if (!doResult.ok) {
        return doResult;
    }
    const response = doResult.value;

    const responseFields = {
        ContentType: response.headers.get("content-type") ?? "application/octet-stream",
        StatusCode: response.status,
        RawResponse: response,
        Headers: {},
    };

    const [result] = await M.match<
        operations.UpdateReviewResponse,
        | OminityError
        | ConnectionError
        | InvalidRequestError
        | UnexpectedClientError
        | RequestAbortedError
        | RequestTimeoutError
    >(
        M.json(200, operations.UpdateReviewResponse$inboundSchema),
        M.jsonErr("4XX", errors.ErrorResponse$inboundSchema),
        M.fail([400, 401, 403, 404, "4XX", 500, "5XX"])
    )(response, req, { extraFields: responseFields });
    if (!result.ok) {
        return result;
    }

    return result;
}

