import { ClientSDK, RequestOptions } from "../../lib/sdks.js";
import { encodeSimpleQuery, encodeDeepObjectQuery } from "../../lib/encodings.js";
import * as M from "../../lib/matchers.js";
import { extractSecurity, resolveGlobalSecurity } from "../../lib/security.js";
import { pathToFunc } from "../../lib/url.js";
import * as operations from "../../models/operations/index.js";
import { OminityError } from "../../models/errors/ominity-error.js";
import {
    ConnectionError,
    InvalidRequestError,
    RequestAbortedError,
    RequestTimeoutError,
    UnexpectedClientError,
} from "../../models/errors/http-client-errors.js";
import { SDKValidationError } from "../../models/errors/sdk-validation-error.js";
import { Result } from "../../types/fp.js";
import * as errors from "../../models/errors/index.js";

/**
 * List countries.
 */
export async function countriesList(
    client: ClientSDK,
    request?: operations.ListCountriesRequest | undefined,
    options?: RequestOptions,
): Promise<
    Result<
        operations.ListCountriesResponse,
        | OminityError
        | SDKValidationError
        | UnexpectedClientError
        | InvalidRequestError
        | RequestAbortedError
        | RequestTimeoutError
        | ConnectionError
    >
> {
    const input: operations.ListCountriesRequest =
        request ?? {};

    const securitySettings = client._options.security;
    const securityInput = await extractSecurity(securitySettings);
    const security = resolveGlobalSecurity(securityInput);

    const query = encodeDeepObjectQuery({
        "filter": input.filter,
    });
    const simpleQuery = encodeSimpleQuery({
        "include": input.include,
        "sort": input.sort,
        "page": input.page,
        "limit": input.limit,
    });

    const finalQuery = new URLSearchParams(query);
    new URLSearchParams(simpleQuery || "").forEach((value, key) => {
        finalQuery.append(key, value);
    });

    const context = {
        operationID: "listCountries",
        oAuth2Scopes: [],
        securitySource: client._options.security,
        baseURL: client._baseURL,
        retryConfig: options?.retries || client._options.retryConfig || { strategy: "none" },
        resolvedSecurity: security,
        options: options,
    };

    const requestRes = client._createRequest(
        context,
        {
            security: security,
            method: "GET",
            path: pathToFunc("/countries")(),
            headers: new Headers(options?.headers),
            query: finalQuery.toString(),
            body: null,
            timeoutMs: options?.timeoutMs || client._options.timeoutMs || -1,
        },
        options,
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
        HttpMeta: { Response: response, Request: req },
    };

    const [result] = await M.match<
        operations.ListCountriesResponse,
        | OminityError
        | SDKValidationError
        | UnexpectedClientError
        | InvalidRequestError
        | RequestAbortedError
        | RequestTimeoutError
        | ConnectionError
    >(
        M.json(
            200,
            operations.ListCountriesResponse$inboundSchema,
        ),
        M.jsonErr("4XX", errors.ErrorResponse$inboundSchema),
        M.fail(
            ["400", "401", "403", "404", "4XX", "500", "5XX"],
        ),
    )(response, req, { extraFields: responseFields });
    if (!result.ok) {
        return result;
    }

    return result;
}
