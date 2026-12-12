/**
 * What resource classes get from the ChannelClient.
 */

import type { Requester } from "../../kit/requester.js";

export interface ChannelInternals {
  readonly http: Requester;
  /** The installation URL. */
  readonly baseUrl: string;
  /** The default storefront client for `auth.token`. */
  readonly clientId: string | undefined;
  /** Keeps a cart token from `POST commerce/carts`. */
  rememberCartToken(token: string, cartId: string): Promise<void>;
}

/** A storefront client id from the call or the client; throws when neither has one. */
export function requireClientId(internals: ChannelInternals, clientId: string | undefined): string {
  const id = clientId ?? internals.clientId;
  if (!id) {
    throw new TypeError("clientId is required: pass it to this call or set `clientId` on the ChannelClient (a storefront client of the channel).");
  }
  return id;
}
