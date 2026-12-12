/**
 * Runtime helpers shared by the 2.0 clients.
 */

/**
 * Whether the code runs in a browser page: both `window` and `document` exist. Web workers, Node, Deno, Bun and
 * edge runtimes are not browser pages.
 */
export function isBrowserRuntime(): boolean {
  const scope = globalThis as { window?: unknown; document?: unknown };
  return typeof scope.window !== "undefined" && typeof scope.document !== "undefined";
}

/** Whether a Channel API key is a publishable key (`pk_…`), the only kind allowed in a browser. */
export function isPublishableKey(key: string): boolean {
  return key.startsWith("pk_");
}

function cryptoApi(): Crypto {
  const api = (globalThis as { crypto?: Crypto }).crypto;
  if (!api || typeof api.getRandomValues !== "function") {
    throw new Error("Web Crypto (globalThis.crypto) is required: use Node 20 or newer, or a modern browser.");
  }
  return api;
}

/** Random bytes from Web Crypto. */
export function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  cryptoApi().getRandomValues(bytes);
  return bytes;
}

/** A random UUID (v4), for idempotency keys. */
export function randomUuid(): string {
  const api = cryptoApi();
  if (typeof api.randomUUID === "function") {
    return api.randomUUID();
  }
  const bytes = randomBytes(16);
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Base64url without padding (RFC 4648 §5). */
export function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** SHA-256 of a UTF-8 string through Web Crypto. */
export async function sha256(input: string): Promise<Uint8Array> {
  const digest = await cryptoApi().subtle.digest("SHA-256", new TextEncoder().encode(input));
  return new Uint8Array(digest);
}
