/**
 * The Channel API client (`/api/channel/v1`): storefronts, apps and their servers.
 */

import { OminityConfigurationError } from "../kit/errors.js";
import type { WithMeta } from "../kit/meta.js";
import type { ChannelModuleContext, ChannelModuleInput, ChannelModules } from "../kit/modules.js";
import type { Page } from "../kit/page.js";
import { ListParams } from "../kit/query.js";
import { createRequester, Requester } from "../kit/requester.js";
import { isBrowserRuntime, isPublishableKey } from "../kit/runtime.js";
import { RequestOptions, RequestSpec, RetryOptions, Transport } from "../kit/transport.js";
import { SDK_METADATA } from "../lib/config.js";
import { Fetcher, HTTPClient } from "../lib/http.js";
import { AccountResource } from "./resources/account.js";
import { Auth } from "./resources/auth.js";
import { Cms } from "./resources/cms.js";
import { Commerce } from "./resources/commerce.js";
import type { ChannelInternals } from "./resources/internals.js";
import { Metering } from "./resources/metering.js";
import { Affiliates, Blog, Bookings, Knowledgebase, Partners, Subscriptions } from "./resources/modules.js";
import type { ApiKeyInfo, Channel, Country, Currency, GraphQLRequest, GraphQLResponse, Language, PreviewState, TrackingEventInput, TrackingEventRecorded } from "./types/channel.js";

/** The user's access token: a string, or a function called before every request (to refresh it). */
export type AccessTokenInput = string | null | undefined | (() => string | null | undefined | Promise<string | null | undefined>);

/** Who and where the request is for; sent as headers on every request. */
export interface ChannelContextInput {
  /** The user's access token, sent as `Authorization: Bearer`. */
  accessToken?: AccessTokenInput;
  /** `Accept-Language`: the language to answer in (the best match among the channel's languages). */
  language?: string | undefined;
  /** `Ominity-Currency`: one of the channel's currencies. */
  currency?: string | undefined;
  /** `Ominity-Customer`: the customer the signed-in user acts for. */
  customer?: string | number | undefined;
  /** `Ominity-Cart-Token`: sent on `commerce/carts/…` and `commerce/orders/…` calls. */
  cartToken?: string | undefined;
  /** `Ominity-Preview`: a storefront preview token (drafts of pages and entries). */
  preview?: string | undefined;
  /** `Ominity-Visitor-IP`: the visitor's IP, from a server with the secret key (ignored with a publishable key). */
  visitorIp?: string | undefined;
  /** `Ominity-Visitor-Agent`: the visitor's user agent, from a server with the secret key. */
  visitorAgent?: string | undefined;
  /** `Ominity-Visitor`: the visitor id `tracking.event()` answered (a UUID), kept by the storefront in a cookie. */
  visitorId?: string | undefined;
}

export interface ChannelClientOptions extends ChannelContextInput {
  /** The installation URL (`https://shop.example.test`); the client adds `/api/channel/v1`. */
  baseUrl: string;
  /**
   * The channel's API key, sent as `Ominity-Key`: a publishable key (`pk_…`) anywhere, a secret key on servers only.
   * The client refuses a secret key in a browser page.
   */
  key: string;
  /** The storefront OAuth client of the channel, for `auth.token()` and the sign-in helpers. */
  clientId?: string | undefined;
  /** Called when `commerce.carts.create()` answers a cart token (keep it in a cookie or storage). */
  onCartToken?: ((token: string, cartId: string) => void | Promise<void>) | undefined;
  /** Modules to register (`formsModule()`). */
  modules?: ChannelModuleInput[] | undefined;
  /** A fetch implementation (tests, proxies). */
  fetcher?: Fetcher | undefined;
  /** An HTTP client with hooks; takes precedence over `fetcher`. */
  httpClient?: HTTPClient | undefined;
  /** Per-attempt timeout; 0 (default) for none. */
  timeoutMs?: number | undefined;
  /** Retries of connection errors, 429, 502, 503 and 504 (default 2); `false` for none. */
  retries?: RetryOptions | false | undefined;
  /** Appended to the `User-Agent` (servers only; browsers do not allow the header). */
  userAgent?: string | undefined;
  /**
   * Allows a secret key in a browser-like runtime. Only for tests that run under jsdom or happy-dom; never in a page
   * that real visitors load, where the key would be readable by anyone.
   */
  dangerouslyAllowSecretKeyInBrowser?: boolean | undefined;
}

export class ChannelInfo {
  constructor(private readonly http: Requester) {}

  /** `GET channel`: the key's channel. */
  get(options?: RequestOptions): Promise<WithMeta<Channel>> {
    return this.http.get("channel", undefined, options);
  }

  /** `GET channel/languages`. */
  languages(options?: RequestOptions): Promise<Page<Language>> {
    return this.http.list("channel/languages", "languages", undefined, undefined, options);
  }

  /** `GET channel/currencies`. */
  currencies(options?: RequestOptions): Promise<Page<Currency>> {
    return this.http.list("channel/currencies", "currencies", undefined, undefined, options);
  }

  /** `GET channel/countries`. */
  countries(options?: RequestOptions): Promise<Page<Country>> {
    return this.http.list("channel/countries", "countries", undefined, undefined, options);
  }
}

/** Visitor events of the storefront, for the statistics and the visitor timeline. */
export class Tracking {
  constructor(private readonly http: Requester) {}

  /**
   * `POST tracking/events` (202): records an event and answers the visitor id. Keep it (a cookie) and send it with
   * every event: the client's `visitorId` (the `Ominity-Visitor` header) or `visitorId` in the event; without one a
   * new visitor is made. `timestamp` defaults to now. 60 events per minute per visitor, 600 per visitor IP.
   */
  event(event: TrackingEventInput, options?: RequestOptions): Promise<WithMeta<TrackingEventRecorded>> {
    return this.http.post("tracking/events", { ...event, timestamp: event.timestamp ?? new Date().toISOString() }, options);
  }
}

export class GraphQL {
  constructor(private readonly http: Requester) {}

  /** `POST graphql`: one operation; `$meta.queryCost` is its cost. GraphQL errors come back in `errors`. */
  query<TData = Record<string, unknown>>(request: GraphQLRequest, options?: RequestOptions): Promise<WithMeta<GraphQLResponse<TData>>> {
    return this.http.request({ method: "POST", path: "graphql", body: request, accept: "application/json", options });
  }
}

const CART_PATH = /^(commerce\/(carts|orders)(\/|$))/;

/**
 * The Channel API client.
 *
 * ```ts
 * const ominity = new ChannelClient({ baseUrl: "https://shop.example.test", key: "pk_…" });
 * const products = await ominity.commerce.products.list({ include: "offers" });
 * ```
 */
export class ChannelClient {
  readonly commerce: Commerce;
  readonly cms: Cms;
  readonly auth: Auth;
  readonly account: AccountResource;
  readonly channel: ChannelInfo;
  readonly graphql: GraphQL;
  readonly tracking: Tracking;
  readonly blog: Blog;
  readonly knowledgebase: Knowledgebase;
  readonly bookings: Bookings;
  readonly subscriptions: Subscriptions;
  /** Usage, forecasts, spending limits, entitlements, grants and prepaid credit (`extensions/metering`). */
  readonly metering: Metering;
  readonly affiliates: Affiliates;
  readonly partners: Partners;
  /** Registered modules (`client.use(formsModule())` → `client.modules.forms`). */
  readonly modules: ChannelModules = {} as ChannelModules;
  /** The request API, for endpoints this client does not wrap yet. */
  readonly http: Requester;

  private readonly options: ChannelClientOptions;
  private readonly context: ChannelContextInput;
  private readonly moduleInputs: ChannelModuleInput[] = [];

  constructor(options: ChannelClientOptions) {
    if (!options || typeof options.key !== "string" || options.key === "") {
      throw new OminityConfigurationError("key is required: the channel's publishable (pk_…) or secret API key.");
    }
    if (!isPublishableKey(options.key) && isBrowserRuntime() && !options.dangerouslyAllowSecretKeyInBrowser) {
      throw new OminityConfigurationError(
        "A secret Channel API key must not be used in a browser: anyone could read it. Use the channel's publishable key (pk_…) in the browser and keep the secret key on your server.",
      );
    }
    this.options = options;
    this.context = {
      accessToken: options.accessToken,
      language: options.language,
      currency: options.currency,
      customer: options.customer,
      cartToken: options.cartToken,
      preview: options.preview,
      visitorIp: options.visitorIp,
      visitorAgent: options.visitorAgent,
      visitorId: options.visitorId,
    };

    const transport: Transport = new Transport({
      baseUrl: options.baseUrl,
      prefix: "/api/channel/v1",
      httpClient: options.httpClient ?? new HTTPClient(options.fetcher ? { fetcher: options.fetcher } : {}),
      timeoutMs: options.timeoutMs,
      retries: options.retries,
      userAgent: isBrowserRuntime() ? undefined : `${SDK_METADATA.userAgent}${options.userAgent ? ` ${options.userAgent}` : ""}`,
      headers: (spec, url, headers): Promise<void> => this.applyHeaders(spec, url, headers, transport),
    });
    this.http = createRequester(transport);

    const internals: ChannelInternals = {
      http: this.http,
      baseUrl: options.baseUrl,
      clientId: options.clientId,
      rememberCartToken: async (token, cartId) => {
        this.context.cartToken = token;
        await this.options.onCartToken?.(token, cartId);
      },
    };
    this.commerce = new Commerce(internals);
    this.cms = new Cms(internals);
    this.auth = new Auth(internals);
    this.account = new AccountResource(internals);
    this.channel = new ChannelInfo(this.http);
    this.graphql = new GraphQL(this.http);
    this.tracking = new Tracking(this.http);
    this.blog = new Blog(internals);
    this.knowledgebase = new Knowledgebase(internals);
    this.bookings = new Bookings(internals);
    this.subscriptions = new Subscriptions(internals);
    this.metering = new Metering(internals);
    this.affiliates = new Affiliates(internals);
    this.partners = new Partners(internals);

    for (const mod of options.modules ?? []) {
      this.use(mod);
    }
  }

  private async applyHeaders(spec: RequestSpec, url: URL, headers: Headers, transport: Transport): Promise<void> {
    const ctx = this.context;
    headers.set("Ominity-Key", this.options.key);
    const token = typeof ctx.accessToken === "function" ? await ctx.accessToken() : ctx.accessToken;
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    if (ctx.language) {
      headers.set("Accept-Language", ctx.language);
    }
    if (ctx.currency) {
      headers.set("Ominity-Currency", ctx.currency);
    }
    if (ctx.customer !== undefined && ctx.customer !== null && ctx.customer !== "") {
      headers.set("Ominity-Customer", String(ctx.customer));
    }
    if (ctx.preview) {
      headers.set("Ominity-Preview", ctx.preview);
    }
    if (ctx.visitorId) {
      headers.set("Ominity-Visitor", ctx.visitorId);
    }
    if (!isPublishableKey(this.options.key)) {
      if (ctx.visitorIp) {
        headers.set("Ominity-Visitor-IP", ctx.visitorIp);
      }
      if (ctx.visitorAgent) {
        headers.set("Ominity-Visitor-Agent", ctx.visitorAgent);
      }
    }
    const relative = url.pathname.startsWith(transport.apiBase.pathname)
      ? url.pathname.slice(transport.apiBase.pathname.length)
      : spec.path;
    if (ctx.cartToken && CART_PATH.test(relative)) {
      headers.set("Ominity-Cart-Token", ctx.cartToken);
    }
  }

  /** Registers a module; `client.modules[name]` is its API. */
  use(mod: ChannelModuleInput): this {
    const definition = typeof mod === "function" ? mod() : mod;
    const context: ChannelModuleContext = { http: this.http, baseUrl: this.options.baseUrl };
    (this.modules as Record<string, unknown>)[definition.name] = definition.init(context);
    this.moduleInputs.push(mod);
    return this;
  }

  /**
   * A client with the same key and settings and a different context (another user's token, customer, currency).
   * On a server that serves many visitors, derive one per request instead of changing a shared client.
   */
  withContext(context: ChannelContextInput): ChannelClient {
    return new ChannelClient({
      ...this.options,
      ...this.context,
      ...context,
      modules: [...this.moduleInputs],
    });
  }

  /** Sets the user's access token (or a provider) for later requests; null signs out locally. */
  setAccessToken(token: AccessTokenInput): void {
    this.context.accessToken = token;
  }

  setLanguage(language: string | undefined): void {
    this.context.language = language;
  }

  setCurrency(currency: string | undefined): void {
    this.context.currency = currency;
  }

  setCustomer(customer: string | number | undefined): void {
    this.context.customer = customer;
  }

  setCartToken(cartToken: string | undefined): void {
    this.context.cartToken = cartToken;
  }

  setPreview(preview: string | undefined): void {
    this.context.preview = preview;
  }

  /** Sets the tracking visitor id (`Ominity-Visitor`) for later requests. */
  setVisitorId(visitorId: string | undefined): void {
    this.context.visitorId = visitorId;
  }

  /** The cart token in use (from the options or the last `commerce.carts.create()`). */
  get cartToken(): string | undefined {
    return this.context.cartToken;
  }

  /** `GET whoami`: the key the client uses. */
  whoami(options?: RequestOptions): Promise<WithMeta<ApiKeyInfo>> {
    return this.http.get("whoami", undefined, options);
  }

  /** `GET preview`: the storefront preview of the request, for a banner. */
  preview(options?: RequestOptions): Promise<WithMeta<PreviewState>> {
    return this.http.get("preview", undefined, options);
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
