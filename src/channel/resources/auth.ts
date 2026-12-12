/**
 * `auth/…`: signing in, out and up (`SignInController`, `SignUpController`, `SocialProvidersController`,
 * `InvitationsController` of the platform).
 */

import type { WithMeta } from "../../kit/meta.js";
import type { Page } from "../../kit/page.js";
import { path } from "../../kit/query.js";
import type { EmptyResponse } from "../../kit/requester.js";
import type { RequestOptions } from "../../kit/transport.js";
import { buildAuthorizeUrl } from "../pkce.js";
import type {
  ConfirmPasswordResetInput,
  EmailCodeSent,
  InvitationInfo,
  PasskeyChallenge,
  SignUpInput,
  SignUpResult,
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

  /** `GET auth/social-providers`: the enabled providers (installation-wide). */
  list(options?: RequestOptions): Promise<Page<SocialProvider>> {
    return this.c.http.list("auth/social-providers", "socialProviders", undefined, undefined, options);
  }

  /**
   * `POST auth/social-providers/{provider}/authorize` (`provider` is the key of the list, `google`): the provider URL
   * to send the visitor to. The provider returns to Ominity, which redirects to `redirectUri` with `code` and `state`
   * (or `error`: `access_denied`, `account_exists`, `sign_up_disabled`) for {@link Auth.exchangeAuthorizationCode}.
   */
  authorize(provider: string, input: SocialAuthorizeInput, options?: RequestOptions): Promise<WithMeta<SocialAuthorizeResponse>> {
    return this.c.http.post(path`auth/social-providers/${provider}/authorize`, {
      clientId: requireClientId(this.c, input.clientId),
      redirectUri: input.redirectUri,
      codeChallenge: input.codeChallenge,
      codeChallengeMethod: input.codeChallengeMethod ?? "S256",
      state: input.state,
      scope: input.scope,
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

  /** `POST auth/token` with any grant. The token endpoint keeps OAuth 2's snake_case names (RFC 6749). */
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
   * Signs in with a password (when the channel allows passwords). An account with two-factor methods fails with
   * `code === "mfa_required"` and `error.mfa` (`mfaToken`, `methods` with hints); finish with {@link completeMfa}.
   * An address that still has to be confirmed fails with `email_not_verified` (only after the right password).
   */
  signInWithPassword(input: { email: string; password: string; clientId?: string; scope?: string }, options?: RequestOptions): Promise<WithMeta<TokenResponse>> {
    return this.token({ grantType: "password", ...input }, options);
  }

  /**
   * `POST auth/mfa/send` (202): sends the code of an `email` or `sms` method for an `mfaToken`, with the storefront
   * client the sign-in started with. At most 5 codes per account in 15 minutes.
   */
  sendMfaCode(input: { mfaToken: string; method: string; clientId?: string | undefined }, options?: RequestOptions): Promise<EmptyResponse> {
    return this.c.http.post("auth/mfa/send", {
      clientId: requireClientId(this.c, input.clientId),
      mfaToken: input.mfaToken,
      method: input.method,
    }, options);
  }

  /** The second step of a password sign-in: a code of `method`, or a recovery code with `method: "recovery_code"`. */
  completeMfa(input: { mfaToken: string; method: string; code: string; clientId?: string; scope?: string }, options?: RequestOptions): Promise<WithMeta<TokenResponse>> {
    return this.token({ grantType: "mfa", ...input }, options);
  }

  /** Exchanges the code of the hosted sign-in or a social provider (PKCE). */
  exchangeAuthorizationCode(
    input: { code: string; redirectUri: string; codeVerifier: string; clientId?: string },
    options?: RequestOptions,
  ): Promise<WithMeta<TokenResponse>> {
    return this.token({ grantType: "authorization_code", ...input }, options);
  }

  /**
   * The hosted sign-in URL of a channel (`/sign-in/{channel}/authorize`, `channel` is its numeric id) on this
   * installation. Create the challenge with `createPkcePair()` and the state with `createState()`; `ui_locales` in
   * `params` picks the page's language.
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

  /**
   * `POST auth/sign-up`: always 202 `{ emailVerification }`, also for an address that has an account (it gets a
   * sign-in code instead). Never answers tokens. 403 `sign_up.disabled` when the channel takes no new accounts.
   */
  signUp(input: SignUpInput, options?: RequestOptions): Promise<WithMeta<SignUpResult>> {
    return this.c.http.post("auth/sign-up", input, options);
  }

  /** `POST auth/email-verification` (202): emails the verification code again (to an account awaiting it). */
  resendEmailVerification(input: { email: string; redirectUrl?: string }, options?: RequestOptions): Promise<EmptyResponse> {
    return this.c.http.post("auth/email-verification", input, options);
  }

  /**
   * `POST auth/email-verification/confirm` (204) with the emailed code. Signing in with the code
   * ({@link signInWithEmailCode}) confirms the address too.
   */
  confirmEmailVerification(input: { email: string; code: string }, options?: RequestOptions): Promise<EmptyResponse> {
    return this.c.http.post("auth/email-verification/confirm", input, options);
  }

  /**
   * `POST auth/password-reset` (202): emails a link to `redirectUrl` (one of the channel's domains) with `token` and
   * `uid` added. 403 when the channel signs in without passwords.
   */
  requestPasswordReset(input: { email: string; redirectUrl: string }, options?: RequestOptions): Promise<EmptyResponse> {
    return this.c.http.post("auth/password-reset", input, options);
  }

  /**
   * `POST auth/password-reset/confirm` (204): the link's `token` and `uid` (or the `email`) with the new password.
   * Signs the account out everywhere and confirms its address.
   */
  confirmPasswordReset(input: ConfirmPasswordResetInput, options?: RequestOptions): Promise<EmptyResponse> {
    return this.c.http.post("auth/password-reset/confirm", input, options);
  }

  /** `GET auth/invitations/{token}`: what a customer invitation of this channel is for, and whether it is open. */
  invitation(token: string, options?: RequestOptions): Promise<WithMeta<InvitationInfo>> {
    return this.c.http.get(path`auth/invitations/${token}`, undefined, options);
  }
}
