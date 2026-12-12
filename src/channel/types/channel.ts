/**
 * The key's channel and what it offers; whoami; preview; GraphQL.
 */

import type { HalResource } from "./common.js";

export interface ChannelDomain {
  id: number;
  url: string;
  languageId: number | null;
  currencyId: number | null;
  hreflangLocaleOnly: boolean;
  [key: string]: unknown;
}

export interface Channel extends HalResource {
  id: number;
  name: string;
  identifier: string;
  defaultLanguageId: number | null;
  defaultCountryId: number | null;
  defaultCurrencyId: number | null;
  taxCalculationType: string;
  isMaintenance: boolean;
  domains: ChannelDomain[];
}

export interface Language extends HalResource {
  id: number;
  code: string;
  name: string;
  direction: "ltr" | "rtl" | string;
  flag: string | null;
  isDefault: boolean;
  parentId: number | null;
}

export interface Currency extends HalResource {
  code: string;
  name: string;
  format: string;
  decimals: number;
  prefix: string | null;
  thousandsSeparator: string;
  decimalSeparator: string;
  suffix: string | null;
  isDefault: boolean;
}

export interface Country extends HalResource {
  code: string;
  name: string;
  currency: string | null;
  language: string | null;
}

/** `GET whoami`: the key the request was made with. */
export interface ApiKeyInfo extends HalResource {
  id: number;
  kind: "channel_public" | "channel" | "admin" | string;
  description: string | null;
  channelId: number | null;
  lastUsedAt: string | null;
}

/** `GET preview`: the storefront preview of the request, for a banner. */
export interface PreviewState extends HalResource {
  active: boolean;
  target?: { kind: string; id: number | string; label: string } | undefined;
  at?: string | undefined;
  expiresAt?: string | undefined;
  outdated?: boolean | undefined;
  newerRounds?: number | undefined;
  previewed?: unknown[] | undefined;
  notShown?: unknown[] | undefined;
  shownLive?: unknown[] | undefined;
}

export interface GraphQLRequest {
  query: string;
  variables?: Record<string, unknown> | undefined;
  operationName?: string | undefined;
}

export interface GraphQLError {
  message: string;
  path?: Array<string | number> | undefined;
  locations?: Array<{ line: number; column: number }> | undefined;
  extensions?: Record<string, unknown> | undefined;
}

/** A GraphQL answer; `$meta.queryCost` holds `Ominity-Query-Cost`. */
export interface GraphQLResponse<TData = Record<string, unknown>> {
  data?: TData | null | undefined;
  errors?: GraphQLError[] | undefined;
}

/** `POST tracking/events`. */
export interface TrackingEventInput {
  /** The event name (`page_view`, `add_to_cart`, …). */
  event: string;
  /** When it happened (ISO 8601); now by default. */
  timestamp?: string | undefined;
  /** The page's URL; analytics and ads parameters are removed. */
  url?: string | null | undefined;
  title?: string | null | undefined;
  referrer?: string | null | undefined;
  /** The campaign parameters of the visit (`source`, `medium`, …; at most 10). */
  utm?: Record<string, string | null> | null | undefined;
  /** Anything else about the event (at most 50 keys). */
  metadata?: Record<string, unknown> | null | undefined;
  /** The visitor (a UUID), when the client has no `visitorId`. */
  visitorId?: string | undefined;
}

/** The answer of `POST tracking/events` (202). */
export interface TrackingEventRecorded {
  visitorId: string;
  [key: string]: unknown;
}
