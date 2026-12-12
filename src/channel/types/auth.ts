/**
 * Signing in, signing up and tokens.
 */

import type { HalResource } from "./common.js";

/** The OAuth token answer of `POST auth/token`. */
export interface TokenResponse {
  token_type: "Bearer" | string;
  expires_in: number;
  access_token: string;
  refresh_token?: string | undefined;
  [key: string]: unknown;
}

export interface EmailCodeSent {
  expiresAt: string;
  resendAvailableAt: string;
  [key: string]: unknown;
}

export interface PasskeyChallenge {
  hasPasskeys: boolean;
  challengeId?: string | undefined;
  expiresAt?: string | undefined;
  /** `PublicKeyCredentialRequestOptions` as JSON, for `navigator.credentials.get()`. */
  publicKey?: Record<string, unknown> | undefined;
  [key: string]: unknown;
}

interface TokenBase {
  /** A storefront client of the key's channel; defaults to the client's `clientId`. */
  clientId?: string | undefined;
  scope?: string | undefined;
}

export type TokenRequest =
  | (TokenBase & { grantType: "email_code"; email: string; code: string })
  | (TokenBase & {
    grantType: "passkey";
    challengeId: string;
    /** `PublicKeyCredential.toJSON()` (an object or its JSON string). */
    credential: string | Record<string, unknown>;
  })
  | (TokenBase & { grantType: "refresh_token"; refreshToken: string })
  /** Source: route contract §10.1. */
  | (TokenBase & { grantType: "password"; email: string; password: string })
  /** Source: route contract §10.1: `code` is a code of `method` or a recovery code. */
  | (TokenBase & { grantType: "mfa"; mfaToken: string; method: string; code: string })
  /** Source: route contract §10.1/§10.2: the code of the hosted sign-in or a social provider, with PKCE. */
  | (TokenBase & { grantType: "authorization_code"; code: string; redirectUri: string; codeVerifier: string });

/** Source: route contract §10.1. */
export interface SignUpInput {
  email: string;
  /** Optional when the channel signs in without passwords. */
  password?: string | undefined;
  firstName?: string | undefined;
  lastName?: string | undefined;
  language?: string | undefined;
  /** E.164. */
  phone?: string | undefined;
  marketingConsent?: boolean | undefined;
  [key: string]: unknown;
}

/** Source: route contract §10.1. */
export interface SocialProvider extends HalResource {
  id: string;
  name: string;
  icon?: string | null | undefined;
}

/** Source: route contract §10.1. */
export interface SocialAuthorizeInput {
  /** An allowed redirect URI of the storefront client. */
  redirectUri: string;
  codeChallenge: string;
  state: string;
  codeChallengeMethod?: "S256" | undefined;
  clientId?: string | undefined;
}

/** Source: route contract §10.1: where to send the visitor. */
export interface SocialAuthorizeResponse extends HalResource {
  url: string;
}

/** Source: route contract §10.1: what a customer invitation is for. */
export interface InvitationInfo extends HalResource {
  customer?: { name: string; [key: string]: unknown } | undefined;
  inviter?: { name: string; [key: string]: unknown } | undefined;
  role?: { name: string; [key: string]: unknown } | null | undefined;
}
