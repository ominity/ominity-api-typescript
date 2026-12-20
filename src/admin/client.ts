/**
 * The Admin API client (`/api/admin/v1`): server-to-server, with an admin key as the bearer.
 *
 * Every record type an admin key may read is a list and a single row (`records("commerce/products")`), and `graphql()`
 * reads several at once. `orders`, `invoices`, `creditNotes` and `metering` also write; more record types follow with the Admin
 * API's next phases, and `request()` reaches anything not wrapped yet.
 */

import { OminityConfigurationError } from "../kit/errors.js";
import type { WithMeta } from "../kit/meta.js";
import type { Page } from "../kit/page.js";
import { getQuery, type GetParams, type ListParams } from "../kit/query.js";
import { createRequester, Requester } from "../kit/requester.js";
import { isBrowserRuntime } from "../kit/runtime.js";
import { RequestOptions, RequestSpec, RetryOptions, Transport } from "../kit/transport.js";
import { SDK_METADATA } from "../lib/config.js";
import { Fetcher, HTTPClient } from "../lib/http.js";
import type { HalResource } from "../channel/types/common.js";
import type { GraphQLRequest, GraphQLResponse } from "../channel/types/channel.js";
import { adminCreditNotes, adminCustomers, adminInvoices, adminOrders, type AdminCreditNotes, type AdminCustomers, type AdminInvoices, type AdminOrders } from "./commerce.js";
import { adminMetering, type AdminMetering } from "./metering.js";

/** A row of the Admin API: every field of the record type, camelCase. */
export type AdminRecord = HalResource & Record<string, unknown>;

/** The reads of one record type (`GET {path}` and `GET {path}/{id}`); filters, sorts and includes per type. */
export interface AdminRecords<T = AdminRecord> {
  /** A page of rows: `filter`, `sort`, `include`, `search`, `limit` (at most 250) and `page`. */
  list(params?: ListParams, options?: RequestOptions): Promise<Page<T>>;
  /** One row by id. */
  get(id: number | string, params?: GetParams, options?: RequestOptions): Promise<WithMeta<T>>;
}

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

  /** Orders: reads, and drafting, changing, confirming and cancelling them (`commerce.orders.*` scopes). */
  get orders(): AdminOrders {
    return adminOrders(this.http, this.records("commerce/orders"));
  }

  /** Invoices: reads, drafts, issuing, payments, crediting and the PDF (`commerce.invoices.*` scopes). */
  get invoices(): AdminInvoices {
    return adminInvoices(this.http, this.records("commerce/invoices"));
  }

  /** Credit notes: reads, drafts, issuing, sending and the PDF (the invoice scopes). */
  get creditNotes(): AdminCreditNotes {
    return adminCreditNotes(this.http, this.records("commerce/credit-notes"));
  }

  /** Customers: reads, and their prepaid credit and its ledger (`commerce.customers.view`). */
  get customers(): AdminCustomers {
    return adminCustomers(this.http, this.records("commerce/customers"));
  }

  /**
   * Metering (`extensions/metering`): usage and forecasts, meters, sources, subjects, events, billing periods,
   * features, grants, thresholds, spending limits, top-ups and automatic top-ups.
   */
  get metering(): AdminMetering {
    return adminMetering(this.http, (path) => this.records(path));
  }

  /** `GET whoami`: the admin key and its scopes. */
  whoami(options?: RequestOptions): Promise<WithMeta<AdminKeyInfo>> {
    return this.http.get("whoami", undefined, options);
  }

  /**
   * The reads of a record type, by its path (`commerce/products`, `commerce/orders`, `extensions/bookings/events`; the Admin API
   * reference lists them). The key needs the type's scope, or none for reference data.
   */
  records<T = AdminRecord>(path: string): AdminRecords<T> {
    const base = path.replace(/^\/+|\/+$/g, "");
    return {
      list: (params, options) => this.http.list<T>(base, undefined, params, undefined, options),
      get: (id, params, options) => this.http.get<T>(`${base}/${encodeURIComponent(String(id))}`, getQuery(params), options),
    };
  }

  /** `POST graphql`: reads over the same record types, only those the key's scopes allow. Errors come back in `errors`. */
  graphql<TData = Record<string, unknown>>(request: GraphQLRequest, options?: RequestOptions): Promise<WithMeta<GraphQLResponse<TData>>> {
    return this.http.request({ method: "POST", path: "graphql", body: request, accept: "application/json", options });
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
