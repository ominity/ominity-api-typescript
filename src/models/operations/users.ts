/*
 * Users operations.
 */

import * as z from "zod/v4";
import {
  OAuth2IssuedToken,
  OAuth2IssuedToken$inboundSchema,
} from "../identity/oauth2.js";
import { User, UsersListResponse } from "../identity/users/user.js";

export type UsersListParams = {
  page?: number | undefined;
  limit?: number | undefined;
  include?: string | string[] | undefined;
  filter?: Record<string, unknown> | string | undefined;
  sort?: string | string[] | undefined;
};

export type ListUsersRequest = UsersListParams;
export type ListUsersResponse = UsersListResponse;

export type GetUserRequest = {
  id: number | string;
};

export type GetUserResponse = User;

export type UserCreateInput = {
  firstName?: string | undefined;
  lastName?: string | undefined;
  email?: string | undefined;
  avatar?: string | null | undefined;
  language?: string | null | undefined;
  password?: string | undefined;
  /**
   * Verify the email with an emailed sign-up code before the account can sign in with its password (default `true`).
   * Pass `false` for accounts created on someone's behalf.
   */
  verifyEmail?: boolean | undefined;
  /** Where the code email's button links to (with `#email=…&code=…`); one of the channel's domains. */
  redirectUrl?: string | null | undefined;
  /** The visitor's IP address, for rate limiting. */
  ipAddress?: string | null | undefined;
  /** The visitor's user agent. */
  userAgent?: string | null | undefined;
};

export type UserUpdateInput = {
  firstName?: string | undefined;
  lastName?: string | undefined;
  email?: string | undefined;
  /**
   * Phone number in international format, e.g. "+32470123456"; null removes it. A changed number is unverified until
   * the user confirms a texted code (`users.phone.sendVerification()` / `users.phone.verify()`).
   */
  phone?: string | null | undefined;
  avatar?: string | null | undefined;
  language?: string | null | undefined;
  password?: string | undefined;
};

export type CreateUserRequest = UserCreateInput;
export type CreateUserResponse = User;

export type UpdateUserRequest = {
  id: number | string;
  body: UserUpdateInput;
};

export type UpdateUserResponse = User;

export type IssueUserAccessTokenRequest = {
  id: number | string;
};

export type IssueUserAccessTokenResponse = OAuth2IssuedToken;

/** @internal */
export const UsersListParams$outboundSchema: z.ZodType<UsersListParams> = z
  .object({
    page: z.number().int().optional(),
    limit: z.number().int().optional(),
    include: z.union([z.string(), z.array(z.string())]).optional(),
    filter: z.union([z.string(), z.record(z.string(), z.any())]).optional(),
    sort: z.union([z.string(), z.array(z.string())]).optional(),
  })
  .loose();

/** @internal */
export const GetUserRequest$outboundSchema: z.ZodType<GetUserRequest> = z
  .object({
    id: z.union([z.string(), z.number()]),
  })
  .loose();

/** @internal */
export const CreateUserRequest$outboundSchema: z.ZodType<CreateUserRequest> = z
  .object({
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    email: z.string().optional(),
    avatar: z.string().nullable().optional(),
    language: z.string().nullable().optional(),
    password: z.string().optional(),
    verifyEmail: z.boolean().optional(),
    redirectUrl: z.string().nullable().optional(),
    ipAddress: z.string().nullable().optional(),
    userAgent: z.string().nullable().optional(),
  })
  .loose()
  .transform((v) => v as CreateUserRequest);

/** @internal */
export const UpdateUserRequest$outboundSchema: z.ZodType<UpdateUserRequest> = z
  .object({
    id: z.union([z.string(), z.number()]),
    body: z.object({
      firstName: z.string().optional(),
      lastName: z.string().optional(),
      email: z.string().optional(),
      phone: z.string().nullable().optional(),
      avatar: z.string().nullable().optional(),
      language: z.string().nullable().optional(),
      password: z.string().optional(),
    }).loose(),
  }).transform((v) => v as UpdateUserRequest);

/** @internal */
export const IssueUserAccessTokenRequest$outboundSchema: z.ZodType<
  IssueUserAccessTokenRequest
> = z.object({
  id: z.union([z.string(), z.number()]),
}).loose();

/** @internal */
export const IssueUserAccessTokenResponse$inboundSchema: z.ZodType<
  IssueUserAccessTokenResponse
> = OAuth2IssuedToken$inboundSchema;
