/*
 * Verifying a user's phone number with a texted code. Set the number with `users.update({ id, body: { phone } })`.
 */

import * as z from "zod/v4";
import { User } from "../identity/users/user.js";

export type SendPhoneVerificationRequest = {
  /** User ID. */
  id: number | string;
  /** The visitor's IP address, for rate limiting. */
  ipAddress?: string | null | undefined;
};

export type SendPhoneVerificationResponse = {
  /** When the code stops working (10 minutes after sending). */
  expiresAt: string;
};

export type VerifyPhoneRequest = {
  /** User ID. */
  id: number | string;
  /** The 6-digit code from the text. */
  code: string;
};

/** The user, with `phoneVerifiedAt` set. */
export type VerifyPhoneResponse = User;

/** @internal */
export const SendPhoneVerificationRequest$outboundSchema: z.ZodType<SendPhoneVerificationRequest> = z.object({
  id: z.union([z.string(), z.number()]),
  ipAddress: z.string().nullable().optional(),
});

/** @internal */
export const SendPhoneVerificationResponse$inboundSchema: z.ZodType<SendPhoneVerificationResponse> = z.object({
  expiresAt: z.string(),
}).loose();

/** @internal */
export const VerifyPhoneRequest$outboundSchema: z.ZodType<VerifyPhoneRequest> = z.object({
  id: z.union([z.string(), z.number()]),
  code: z.string(),
});
