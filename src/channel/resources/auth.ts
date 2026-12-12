/**
 * `auth/…`: signing in, out and up.
 *
 * Built in the platform: `auth/email-codes`, `auth/passkeys/challenge`, `auth/token` (`email_code`, `passkey`,
 * `refresh_token`), `auth/sign-out`. Everything else here follows the route contract §10.1–§10.2 of
 * channel-api-clients.md and was not built when this was written.
 */

import type { WithMeta } from "../../kit/meta.js";
import type { Page } from "../../kit/page.js";
import { path } from "../../kit/query.js";
import type { EmptyResponse } from "../../kit/requester.js";
import type { RequestOptions } from "../../kit/transport.js";
import { buildAuthorizeUrl } from "../pkce.js";
import type {
  EmailCodeSent,
  InvitationInfo,
  PasskeyChallenge,
  SignUpInput,
  SocialAuthorizeInput,
  SocialAuthorizeResponse,
  SocialProvider,
  TokenRequest,
  TokenResponse,
} from "../types/auth.js";
import { ChannelInternals, requireClientId } from "./internals.js";

function tokenBody(c: ChannelInternals, request: TokenRequest): Record<string, unknown> {
  const body: Record<string, unknown> = {
    grant_type: request.grantType,
    client_id: requireClientId(c, request.clientId),
  };
  if (request.scope !== undefined) {
    body["scope"] = request.scope;
  }
  switch (request.grantType) {
    case "email_code":
      body["email"] = request.email;
      body["code"] = request.code;
      break;
    case "passkey":
      body["challenge_id"] = request.challengeId;
      body["credential"] = typeof request.credential === "string" ? request.credential : JSON.stringify(request.credential);
      break;
    case "refresh_token":
      body["refresh_token"] = request.refreshToken;
      break;
    case "password":
      body["username"] = request.email;
      body["email"] = request.email;
      body["password"] = request.password;
      break;
    case "mfa":
      body["mfa_token"] = request.mfaToken;
      body["method"] = request.method;
      body["code"] = request.code;
      break;
    case "authorization_code":
      body["code"] = request.code;
      body["redirect_uri"] = request.redirectUri;
      body["code_verifier"] = request.codeVerifier;
      break;
  }
  return body;
}

export class SocialProviders {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET auth/social-providers`: enabled providers of the channel. Source: route contract §10.1. */
  list(options?: RequestOptions): Promise<Page<SocialProvider>> {
    return this.c.http.list("auth/social-providers", "social_providers", undefined, undefined, options);
  }

  /**
   * `POST auth/social-providers/{provider}/authorize`: the provider URL to send the visitor to. The provider returns
   * to Ominity, which redirects to `redirectUri` with a code for {@link Auth.exchangeAuthorizationCode}.
   * Source: route contract §10.1.
   */
  authorize(provider: string, input: SocialAuthorizeInput, options?: RequestOptions): Promise<WithMeta<SocialAuthorizeResponse>> {
    return this.c.http.post(path`auth/social-providers/${provider}/authorize`, {
      client_id: input.clientId ?? this.c.clientId,
      redirect_uri: input.redirectUri,
      code_challenge: input.codeChallenge,
      code_challenge_method: input.codeChallengeMethod ?? "S256",
      state: input.state,
    }, options);
  }
}

/**
 * Sign-in helpers. Tokens are answered, never kept: store them where your app keeps them (C2) and give the client
 * the access token through `accessToken` (a string or a provider that refreshes).
 */
export class Auth {
  readonly socialProviders: SocialProviders;

  constructor(private readonly c: ChannelInternals) {
    this.socialProviders = new SocialProviders(c);
  }

  /** `POST auth/email-codes`: emails a sign-in code (and a link to `redirectUrl` on one of the channel's domains). */
  sendEmailCode(input: { email: string; redirectUrl?: string }, options?: RequestOptions): Promise<WithMeta<EmailCodeSent>> {
    return this.c.http.post("auth/email-codes", input, options);
  }

  /** `POST auth/passkeys/challenge`: a WebAuthn challenge for `origin` (one of the channel's origins). */
  passkeyChallenge(input: { origin: string; email?: string }, options?: RequestOptions): Promise<WithMeta<PasskeyChallenge>> {
    return this.c.http.post("auth/passkeys/challenge", input, options);
  }

  /** `POST auth/token` with any grant. */
  async token(request: TokenRequest, options?: RequestOptions): Promise<WithMeta<TokenResponse>> {
    return this.c.http.post("auth/token", tokenBody(this.c, request), options);
  }

  /** Signs in with the code of {@link sendEmailCode}. */
  signInWithEmailCode(input: { email: string; code: string; clientId?: string; scope?: string }, options?: RequestOptions): Promise<WithMeta<TokenResponse>> {
    return this.token({ grantType: "email_code", ...input }, options);
  }

  /** Signs in with the answer of `navigator.credentials.get()` to {@link passkeyChallenge}. */
  signInWithPasskey(
    input: { challengeId: string; credential: string | Record<string, unknown>; clientId?: string; scope?: string },
    options?: RequestOptions,
  ): Promise<WithMeta<TokenResponse>> {
    return this.token({ grantType: "passkey", ...input }, options);
  }

  /** New tokens for a refresh token (refresh tokens rotate: the old one stops working). */
  refreshToken(input: { refreshToken: string; clientId?: string; scope?: string }, options?: RequestOptions): Promise<WithMeta<TokenResponse>> {
    return this.token({ grantType: "refresh_token", ...input }, options);
  }

  /**
   * Signs in with a password. An account with MFA fails with `code === "mfa_required"` and `error.mfa`
   * (`mfaToken`, `methods`); finish with {@link completeMfa}. Source: route contract §10.1.
   */
  signInWithPassword(input: { email: string; password: string; clientId?: string; scope?: string }, options?: RequestOptions): Promise<WithMeta<TokenResponse>> {
    return this.token({ grantType: "password", ...input }, options);
  }

  /** `POST auth/mfa/send`: sends the code of an MFA method (sms, email). Source: route contract §10.1. */
  sendMfaCode(input: { mfaToken: string; method: string }, options?: RequestOptions): Promise<EmptyResponse> {
    return this.c.http.post("auth/mfa/send", { mfa_token: input.mfaToken, method: input.method }, options);
  }

  /** The second step of a password sign-in (a code of `method` or a recovery code). Source: route contract §10.1. */
  completeMfa(input: { mfaToken: string; method: string; code: string; clientId?: string; scope?: string }, options?: RequestOptions): Promise<WithMeta<TokenResponse>> {
    return this.token({ grantType: "mfa", ...input }, options);
  }

  /** Exchanges the code of the hosted sign-in or a social provider (PKCE). Source: route contract §10.1–§10.2. */
  exchangeAuthorizationCode(
    input: { code: string; redirectUri: string; codeVerifier: string; clientId?: string },
    options?: RequestOptions,
  ): Promise<WithMeta<TokenResponse>> {
    return this.token({ grantType: "authorization_code", ...input }, options);
  }

  /**
   * The hosted sign-in URL of a channel (`/sign-in/{channel}/authorize`) on this installation. Create the challenge
   * with `createPkcePair()` and the state with `createState()`. Source: route contract §10.2.
   */
  authorizeUrl(input: { channel: string | number; redirectUri: string; codeChallenge: string; state: string; scope?: string; clientId?: string; params?: Record<string, string> }): string {
    return buildAuthorizeUrl({
      baseUrl: this.c.baseUrl,
      channel: input.channel,
      clientId: requireClientId(this.c, input.clientId),
      redirectUri: input.redirectUri,
      codeChallenge: input.codeChallenge,
      state: input.state,
      scope: input.scope,
      params: input.params,
    });
  }

  /** `POST auth/sign-out`: revokes the access token and its refresh token. */
  signOut(options?: RequestOptions): Promise<EmptyResponse> {
    return this.c.http.post("auth/sign-out", undefined, options);
  }

  /** `POST auth/sign-up`. Source: route contract §10.1. */
  signUp(input: SignUpInput, options?: RequestOptions): Promise<WithMeta<Record<string, unknown>>> {
    return this.c.http.post("auth/sign-up", input, options);
  }

  /** `POST auth/email-verification`: sends the verification email again. Source: route contract §10.1. */
  resendEmailVerification(input: { email: string; redirectUrl?: string }, options?: RequestOptions): Promise<EmptyResponse> {
    return this.c.http.post("auth/email-verification", input, options);
  }

  /** `POST auth/email-verification/confirm` with the token of the email. Source: route contract §10.1. */
  confirmEmailVerification(input: { token: string; email?: string }, options?: RequestOptions): Promise<WithMeta<Record<string, unknown>>> {
    return this.c.http.post("auth/email-verification/confirm", input, options);
  }

  /** `POST auth/password-reset`: emails a link to one of the channel's domains. Source: route contract §10.1. */
  requestPasswordReset(input: { email: string; redirectUrl?: string }, options?: RequestOptions): Promise<EmptyResponse> {
    return this.c.http.post("auth/password-reset", input, options);
  }

  /** `POST auth/password-reset/confirm`: token + new password. Source: route contract §10.1. */
  confirmPasswordReset(input: { token: string; email?: string; password: string }, options?: RequestOptions): Promise<EmptyResponse> {
    return this.c.http.post("auth/password-reset/confirm", input, options);
  }

  /** `GET auth/invitations/{token}`: what a customer invitation is for. Source: route contract §10.1. */
  invitation(token: string, options?: RequestOptions): Promise<WithMeta<InvitationInfo>> {
    return this.c.http.get(path`auth/invitations/${token}`, undefined, options);
  }
}
