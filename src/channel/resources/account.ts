/**
 * `account/…`: the signed-in user (a key of the channel plus the user's token). Setting up, confirming and removing
 * two-factor methods and new recovery codes need a sign-in of the last 10 minutes (else 422
 * `account.reauthentication_required`).
 */

import type { WithMeta } from "../../kit/meta.js";
import type { Page } from "../../kit/page.js";
import { ListParams, path } from "../../kit/query.js";
import type { EmptyResponse } from "../../kit/requester.js";
import type { RequestOptions } from "../../kit/transport.js";
import type {
  Account,
  ContactPreferences,
  CreateCustomerInput,
  Customer,
  CustomerUser,
  MfaMethod,
  Passkey,
  PasskeyRegistrationChallenge,
  PhoneVerificationSent,
  PhoneVerified,
  RecoveryCode,
  RecoveryCodeList,
  SignInActivity,
  UpdateAccountInput,
} from "../types/account.js";
import type { Id } from "../types/common.js";
import type { ChannelInternals } from "./internals.js";

export class AccountPasskeys {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET account/passkeys`. */
  list(options?: RequestOptions): Promise<Page<Passkey>> {
    return this.c.http.list("account/passkeys", "user_passkeys", undefined, undefined, options);
  }

  /** `POST account/passkeys/challenge`: registration options (needs a sign-in of the last 10 minutes). */
  challenge(input: { origin: string }, options?: RequestOptions): Promise<WithMeta<PasskeyRegistrationChallenge>> {
    return this.c.http.post("account/passkeys/challenge", input, options);
  }

  /** `POST account/passkeys`: the answer of `navigator.credentials.create()`. */
  create(input: { challengeId: string; credential: string | Record<string, unknown>; name?: string }, options?: RequestOptions): Promise<WithMeta<Passkey>> {
    return this.c.http.post("account/passkeys", input, options);
  }

  /** `PATCH account/passkeys/{passkey}`. */
  rename(passkey: Id, name: string, options?: RequestOptions): Promise<WithMeta<Passkey>> {
    return this.c.http.patch(path`account/passkeys/${passkey}`, { name }, options);
  }

  /** `DELETE account/passkeys/{passkey}`. */
  delete(passkey: Id, options?: RequestOptions): Promise<EmptyResponse> {
    return this.c.http.delete(path`account/passkeys/${passkey}`, options);
  }
}

export class AccountMfaMethods {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET account/mfa-methods`: the methods the account has and the ones it can add. */
  list(options?: RequestOptions): Promise<Page<MfaMethod>> {
    return this.c.http.list("account/mfa-methods", "user_mfa_methods", undefined, undefined, options);
  }

  /**
   * `POST account/mfa-methods/{method}` (201): starts adding `authenticator` (`details` has the QR code and secret),
   * `email` or `sms` (a code is sent; `sms` takes the number). The method is used once {@link confirm}ed.
   */
  enable(method: string, input: { phone?: string | undefined } = {}, options?: RequestOptions): Promise<WithMeta<MfaMethod>> {
    return this.c.http.post(path`account/mfa-methods/${method}`, input, options);
  }

  /** `POST account/mfa-methods/{method}/confirm`: turns the method on with a code from it. */
  confirm(method: string, input: { code: string }, options?: RequestOptions): Promise<WithMeta<MfaMethod>> {
    return this.c.http.post(path`account/mfa-methods/${method}/confirm`, input, options);
  }

  /** `DELETE account/mfa-methods/{method}` (204). */
  disable(method: string, options?: RequestOptions): Promise<EmptyResponse> {
    return this.c.http.delete(path`account/mfa-methods/${method}`, options);
  }
}

export class AccountResource {
  readonly passkeys: AccountPasskeys;
  readonly mfaMethods: AccountMfaMethods;

  constructor(private readonly c: ChannelInternals) {
    this.passkeys = new AccountPasskeys(c);
    this.mfaMethods = new AccountMfaMethods(c);
  }

  /** `GET account`. */
  get(options?: RequestOptions): Promise<WithMeta<Account>> {
    return this.c.http.get("account", undefined, options);
  }

  /** `PATCH account`: name, language, phone (E.164). */
  update(input: UpdateAccountInput, options?: RequestOptions): Promise<WithMeta<Account>> {
    return this.c.http.patch("account", input, options);
  }

  /** `GET account/customers`: the customers the user owns or belongs to. */
  customers(params?: ListParams, options?: RequestOptions): Promise<Page<Customer>> {
    return this.c.http.list("account/customers", "customers", params, undefined, options);
  }

  /** `POST account/customers` (201): a self-service customer the user owns, when the channel allows it. */
  createCustomer(input: CreateCustomerInput = {}, options?: RequestOptions): Promise<WithMeta<Customer>> {
    return this.c.http.post("account/customers", input, options);
  }

  /** `GET account/contact-preferences`. */
  contactPreferences(options?: RequestOptions): Promise<WithMeta<ContactPreferences>> {
    return this.c.http.get("account/contact-preferences", undefined, options);
  }

  /** `PUT account/contact-preferences`: `{ topicKey: ["email", …] }`. */
  updateContactPreferences(topics: Record<string, string[]>, options?: RequestOptions): Promise<WithMeta<ContactPreferences>> {
    return this.c.http.put("account/contact-preferences", { topics }, options);
  }

  /**
   * `PATCH account/password` (204): signs the account out everywhere except this token. `currentPassword` is required
   * when the account has a password (wrong ones count: 5 in 15 minutes); without one a recent sign-in is needed.
   */
  changePassword(input: { currentPassword?: string | undefined; password: string }, options?: RequestOptions): Promise<EmptyResponse> {
    return this.c.http.patch("account/password", input, options);
  }

  /** `POST account/phone/verification` (202): texts a code to the account's phone (set it with {@link update}). */
  sendPhoneVerification(options?: RequestOptions): Promise<WithMeta<PhoneVerificationSent>> {
    return this.c.http.post("account/phone/verification", undefined, options);
  }

  /** `POST account/phone/verify` with the texted code. */
  verifyPhone(input: { code: string }, options?: RequestOptions): Promise<WithMeta<PhoneVerified>> {
    return this.c.http.post("account/phone/verify", input, options);
  }

  /** `GET account/recovery-codes`: the codes, masked; used ones have `usedAt`. */
  recoveryCodes(options?: RequestOptions): Promise<Page<RecoveryCode>> {
    return this.c.http.list("account/recovery-codes", "user_recovery_codes", undefined, undefined, options);
  }

  /**
   * `POST account/recovery-codes` (201): replaces the codes; the answer (`_embedded.user_recovery_codes`) is the only
   * time they are shown in full.
   */
  regenerateRecoveryCodes(options?: RequestOptions): Promise<WithMeta<RecoveryCodeList>> {
    return this.c.http.post("account/recovery-codes", undefined, options);
  }

  /** `GET account/sign-ins`: the account's sign-ins, newest first. */
  signIns(params?: ListParams, options?: RequestOptions): Promise<Page<SignInActivity>> {
    return this.c.http.list("account/sign-ins", "user_logins", params, undefined, options);
  }

  /**
   * `POST account/invitations/{token}/accept`: joins the customer of an invitation sent to the user's address (403
   * for another address, 409 when it is no longer open). Answers the membership.
   */
  acceptInvitation(token: string, options?: RequestOptions): Promise<WithMeta<CustomerUser>> {
    return this.c.http.post(path`account/invitations/${token}/accept`, undefined, options);
  }
}
