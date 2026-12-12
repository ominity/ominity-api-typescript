/**
 * The Admin API client (`/api/admin/v1`): server-to-server, with an admin key as the bearer.
 *
 * The Admin API has `GET whoami` only so far; this client grows with its endpoints. Use `request()` / `list()` for
 * endpoints it does not wrap yet.
 */

import { OminityConfigurationError } from "../kit/errors.js";
import type { WithMeta } from "../kit/meta.js";
import type { Page } from "../kit/page.js";
import type { ListParams } from "../kit/query.js";
import { createRequester, Requester } from "../kit/requester.js";
import { isBrowserRuntime } from "../kit/runtime.js";
import { RequestOptions, RequestSpec, RetryOptions, Transport } from "../kit/transport.js";
import { SDK_METADATA } from "../lib/config.js";
import { Fetcher, HTTPClient } from "../lib/http.js";
import type { HalResource } from "../channel/types/common.js";

/** `GET whoami` on the Admin API: the admin key, with its scopes. */
export interface AdminKeyInfo extends HalResource {
  id: number;
  kind: "admin" | string;
  description: string | null;
  channelId: number | null;
  scopes: string[];
  lastUsedAt: string | null;
  updatedAt: string;
  createdAt: string;
}

export interface AdminClientOptions {
  /** The installation URL (`https://shop.example.test`); the client adds `/api/admin/v1`. */
  baseUrl: string;
  /** An admin API key (Settings → API keys), sent as `Authorization: Bearer`. A string or a provider. */
  key: string | (() => string | Promise<string>);
  /** `Accept-Language` for translated answers. */
  language?: string | undefined;
  fetcher?: Fetcher | undefined;
  httpClient?: HTTPClient | undefined;
  timeoutMs?: number | undefined;
  retries?: RetryOptions | false | undefined;
  userAgent?: string | undefined;
  /** Allows the client in a browser-like runtime (jsdom tests only): an admin key must never reach a browser. */
  dangerouslyAllowInBrowser?: boolean | undefined;
}

export class AdminClient {
  /** The request API, for endpoints this client does not wrap yet. */
  readonly http: Requester;

  constructor(private readonly options: AdminClientOptions) {
    if (!options || !options.key) {
      throw new OminityConfigurationError("key is required: an admin API key.");
    }
    if (isBrowserRuntime() && !options.dangerouslyAllowInBrowser) {
      throw new OminityConfigurationError("The Admin API client must not run in a browser: an admin key would be readable by anyone. Call the Admin API from your server.");
    }
    const transport = new Transport({
      baseUrl: options.baseUrl,
      prefix: "/api/admin/v1",
      httpClient: options.httpClient ?? new HTTPClient(options.fetcher ? { fetcher: options.fetcher } : {}),
      timeoutMs: options.timeoutMs,
      retries: options.retries,
      userAgent: isBrowserRuntime() ? undefined : `${SDK_METADATA.userAgent}${options.userAgent ? ` ${options.userAgent}` : ""}`,
      headers: async (_spec, _url, headers) => {
        const key = typeof this.options.key === "function" ? await this.options.key() : this.options.key;
        headers.set("Authorization", `Bearer ${key}`);
        if (this.options.language) {
          headers.set("Accept-Language", this.options.language);
        }
      },
    });
    this.http = createRequester(transport);
  }

  /** `GET whoami`: the admin key and its scopes. */
  whoami(options?: RequestOptions): Promise<WithMeta<AdminKeyInfo>> {
    return this.http.get("whoami", undefined, options);
  }

  /** Any request, for endpoints this client does not wrap yet. */
  request<T>(spec: RequestSpec): Promise<WithMeta<T>> {
    return this.http.request(spec);
  }

  /** `GET` a list, for endpoints this client does not wrap yet. */
  list<T>(path: string, params?: ListParams, options?: RequestOptions): Promise<Page<T>> {
    return this.http.list(path, undefined, params, undefined, options);
  }
}
