/*
 * Get CMS content entry.
 */

import { ClientSDK, RequestOptions } from "../../lib/sdks.js";

import * as M from "../../lib/matchers.js";
import { safeParse } from "../../lib/schemas.js";
import { extractSecurity, resolveGlobalSecurity } from "../../lib/security.js";
import * as errors from "../../models/errors/index.js";
import { ResponseValidationError } from "../../models/errors/response-validation-error.js";
import { SDKValidationError } from "../../models/errors/sdk-validation-error.js";
import {
    ConnectionError,
    InvalidRequestError,
    RequestAbortedError,
    RequestTimeoutError,
    UnexpectedClientError,
} from "../../models/errors/http-client-errors.js";
import { ContentEntry } from "../../models/cms/content-entry.js";
import * as operations from "../../models/operations/index.js";
import { APICall, APIPromise } from "../../types/async.js";
import { OK, Result } from "../../types/fp.js";

export function contentGet<TEntry extends ContentEntry = ContentEntry>(
    client: ClientSDK,
    request: operations.GetContentRequest,
    options?: RequestOptions,
): APIPromise<
    Result<
        operations.GetContentResponse<TEntry>,
        | errors.ErrorResponse
        | errors.OminityDefaultError
        | ResponseValidationError
        | ConnectionError
        | RequestAbortedError
        | RequestTimeoutError
        | InvalidRequestError
        | UnexpectedClientError
        | SDKValidationError
    >
> {
    return new APIPromise($do(
        client,
        request,
        options,
    )) as APIPromise<
        Result<
            operations.GetContentResponse<TEntry>,
            | errors.ErrorResponse
            | errors.OminityDefaultError
            | ResponseValidationError
            | ConnectionError
            | RequestAbortedError
            | RequestTimeoutError
            | InvalidRequestError
            | UnexpectedClientError
            | SDKValidationError
        >
    >;
}

async function $do(
    client: ClientSDK,
    request: operations.GetContentRequest,
    options?: RequestOptions,
): Promise<
    [
        Result<
            operations.GetContentResponse,
            | errors.ErrorResponse
            | errors.OminityDefaultError
            | ResponseValidationError
            | ConnectionError
            | RequestAbortedError
            | RequestTimeoutError
            | InvalidRequestError
            | UnexpectedClientError
            | SDKValidationError
        >,
        APICall,
    ]
> {
    const parsed = safeParse(
        request,
        (value) => operations.GetContentRequest$outboundSchema.parse(value),
        "Input validation failed",
    );
    if (!parsed.ok) {
        return [parsed, { status: "invalid" }];
    }
    const payload = parsed.value;
    const body = null;

    const safeSlug = encodeURIComponent(payload.slug);
    const safeId = encodeURIComponent(payload.id);
    const path = `/cms/content/${safeSlug}/${safeId}`;

    const headers = new Headers();

    const securityInput = await extractSecurity(client._options.security);
    const requestSecurity = resolveGlobalSecurity(securityInput);

    const context = {
        options: client._options,
        baseURL: options?.serverURL ?? client._baseURL ?? "",
        operationID: "cms.content.get",
        oAuth2Scopes: null,
        resolvedSecurity: requestSecurity,
        securitySource: client._options.security,
        retryConfig: options?.retries
            || client._options.retryConfig
            || { strategy: "none" },
        retryCodes: options?.retryCodes || ["429", "5XX"],
    };

    const requestRes = client._createRequest(context, {
        security: requestSecurity,
        method: "GET",
        baseURL: options?.serverURL,
        path,
        headers,
        body,
        userAgent: client._options.userAgent,
        timeoutMs: options?.timeoutMs || client._options.timeoutMs || -1,
    }, options);
    if (!requestRes.ok) {
        return [requestRes, { status: "invalid" }];
    }
    const req = requestRes.value;

    const doResult = await client._do(req, {
        context,
        errorCodes: ["4XX", "5XX"],
        retryConfig: context.retryConfig,
        retryCodes: context.retryCodes,
    });
    if (!doResult.ok) {
        return [doResult, { status: "request-error", request: req }];
    }
    const response = doResult.value;

    const responseFields = {
        HttpMeta: { Response: response, Request: req },
    };

    const [result] = await M.match<
        operations.GetContentResponse,
        | errors.ErrorResponse
        | errors.OminityDefaultError
        | ResponseValidationError
        | ConnectionError
        | RequestAbortedError
        | RequestTimeoutError
        | InvalidRequestError
        | UnexpectedClientError
        | SDKValidationError
    >(
        M.json(200, operations.GetContentResponse$inboundSchema, { ctype: "application/hal+json" }),
        M.jsonErr("4XX", errors.ErrorResponse$inboundSchema, {
            ctype: "application/json",
        }),
        M.jsonErr("4XX", errors.ErrorResponse$inboundSchema),
        M.fail("4XX"),
        M.fail("5XX"),
    )(response, req, { extraFields: responseFields });
    if (!result.ok) {
        return [result, { status: "complete", request: req, response }];
    }

    return [OK(result.value), { status: "complete", request: req, response }];
}
