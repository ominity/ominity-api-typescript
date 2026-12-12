/**
 * PKCE (RFC 7636) and the hosted sign-in URL.
 *
 * Source: route contract §10.2 of channel-api-clients.md: `GET /sign-in/{channel}/authorize` (a web page per channel,
 * not under `/api`), exchanged at `POST auth/token` with `grant_type=authorization_code`. Not built in the platform
 * when this was written.
 */

import { base64UrlEncode, randomBytes, sha256 } from "../kit/runtime.js";

const VERIFIER_CHARSET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~";

/** A code verifier: 43–128 unreserved characters (default 64). */
export function createCodeVerifier(length = 64): string {
  if (!Number.isInteger(length) || length < 43 || length > 128) {
    throw new RangeError("A PKCE code verifier is 43 to 128 characters long.");
  }
  // 66 characters: rejection sampling keeps the distribution even (256 - 256 % 66 = 198).
  let out = "";
  while (out.length < length) {
    for (const byte of randomBytes(length)) {
      if (byte < 198 && out.length < length) {
        out += VERIFIER_CHARSET[byte % VERIFIER_CHARSET.length];
      }
    }
  }
  return out;
}

/** The S256 code challenge of a verifier: base64url(SHA-256(verifier)). */
export async function createCodeChallenge(verifier: string): Promise<string> {
  return base64UrlEncode(await sha256(verifier));
}

export interface PkcePair {
  codeVerifier: string;
  codeChallenge: string;
  codeChallengeMethod: "S256";
}

/** A verifier and its S256 challenge. Keep the verifier (session storage, a cookie) until the code comes back. */
export async function createPkcePair(length = 64): Promise<PkcePair> {
  const codeVerifier = createCodeVerifier(length);
  return { codeVerifier, codeChallenge: await createCodeChallenge(codeVerifier), codeChallengeMethod: "S256" };
}

/** A random `state` value (base64url of 32 random bytes); compare it with the one that comes back. */
export function createState(): string {
  return base64UrlEncode(randomBytes(32));
}

export interface AuthorizeUrlInput {
  /** The installation URL (`https://shop.example.test`). */
  baseUrl: string;
  /** The channel's identifier or id. */
  channel: string | number;
  /** A storefront client of the channel. */
  clientId: string;
  /** An allowed redirect URI of that client. */
  redirectUri: string;
  codeChallenge: string;
  state: string;
  scope?: string | undefined;
  /** Extra parameters (a hint for the screen to open first, for instance). */
  params?: Record<string, string> | undefined;
}

/** The hosted sign-in URL: `{baseUrl}/sign-in/{channel}/authorize?response_type=code&…&code_challenge_method=S256`. */
export function buildAuthorizeUrl(input: AuthorizeUrlInput): string {
  const url = new URL(input.baseUrl);
  url.pathname = `${url.pathname.replace(/\/+$/, "")}/sign-in/${encodeURIComponent(String(input.channel))}/authorize`;
  url.search = "";
  url.hash = "";
  const query = new URLSearchParams({
    response_type: "code",
    client_id: input.clientId,
    redirect_uri: input.redirectUri,
    code_challenge: input.codeChallenge,
    code_challenge_method: "S256",
    state: input.state,
  });
  if (input.scope) {
    query.set("scope", input.scope);
  }
  for (const [key, value] of Object.entries(input.params ?? {})) {
    query.set(key, value);
  }
  url.search = query.toString();
  return url.toString();
}

/** Reads `code` and `state` (or `error`) from the redirect back to the storefront. */
export function parseAuthorizeRedirect(url: string | URL): { code?: string; state?: string; error?: string; errorDescription?: string } {
  const params = new URL(url).searchParams;
  const out: { code?: string; state?: string; error?: string; errorDescription?: string } = {};
  const code = params.get("code");
  const state = params.get("state");
  const error = params.get("error");
  const errorDescription = params.get("error_description");
  if (code !== null) {
    out.code = code;
  }
  if (state !== null) {
    out.state = state;
  }
  if (error !== null) {
    out.error = error;
  }
  if (errorDescription !== null) {
    out.errorDescription = errorDescription;
  }
  return out;
}
