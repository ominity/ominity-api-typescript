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
  /** When the channel allows passwords. */
  | (TokenBase & { grantType: "password"; email: string; password: string })
  /** `method` is one of the challenge's methods; `recovery_code` takes a recovery code. */
  | (TokenBase & { grantType: "mfa"; mfaToken: string; method: string; code: string })
  /** The code of the hosted sign-in or a social provider, with PKCE (S256). */
  | (TokenBase & { grantType: "authorization_code"; code: string; redirectUri: string; codeVerifier: string });

export interface SignUpInput {
  email: string;
  /** At least 8 characters. Required when the channel signs in with passwords; ignored when it doesn't. */
  password?: string | undefined;
  firstName?: string | undefined;
  lastName?: string | undefined;
  /** One of the channel's languages; the request's language by default. */
  language?: string | undefined;
  /** International format; stored in E.164. */
  phone?: string | undefined;
  /** Consent topics ticked on the form (keys or ids). */
  marketingTopics?: Array<string | number> | undefined;
  /** The consent wording the visitor saw. */
  consentText?: string | undefined;
  /** Where the link in the code email leads; on one of the channel's domains. */
  redirectUrl?: string | undefined;
}

/**
 * The answer of `POST auth/sign-up` (always 202, also for an address that already has an account). It never signs
 * in: with `emailVerification` the address got a code (sign in with it through `grant_type=email_code`, or confirm it
 * with `auth/email-verification/confirm`); without, sign in with the password.
 */
export interface SignUpResult {
  emailVerification: boolean;
  [key: string]: unknown;
}

/** `POST auth/password-reset/confirm`: the link's `token` with its `uid` (or the `email`). */
export type ConfirmPasswordResetInput =
  | { token: string; uid: string; email?: undefined; password: string }
  | { token: string; email: string; uid?: undefined; password: string };

/** A social sign-in provider (installation-wide). Pass `provider` to `socialProviders.authorize()`. */
export interface SocialProvider extends HalResource {
  id: number;
  /** The provider key (`google`, `facebook`, …). */
  provider: string;
  name: string;
  icon: string | null;
}

export interface SocialAuthorizeInput {
  /** One of the storefront client's redirect URIs (exact match). */
  redirectUri: string;
  /** BASE64URL(SHA256(code verifier)). */
  codeChallenge: string;
  /** Returned unchanged with the code. */
  state?: string | undefined;
  scope?: string | undefined;
  codeChallengeMethod?: "S256" | undefined;
  clientId?: string | undefined;
}

/** Where to send the visitor. */
export interface SocialAuthorizeResponse {
  url: string;
  [key: string]: unknown;
}

/** What a customer invitation is for (`GET auth/invitations/{token}`); nothing else about the customer. */
export interface InvitationInfo extends HalResource {
  resource: "customer_user_invitation";
  status: "pending" | "accepted" | "revoked" | "expired" | (string & {});
  expiresAt: string | null;
  makesOwner: boolean;
  _embedded: {
    customer: { name: string | null };
    invitedBy: { name: string } | null;
    role: { key: string; name: string; description: string } | null;
    [key: string]: unknown;
  };
}
