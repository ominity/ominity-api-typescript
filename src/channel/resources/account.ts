/**
 * `account/…`: the signed-in user (a key of the channel plus the user's token).
 *
 * Built: account, customers, passkeys, contact preferences. Routes marked "route contract §10.3" follow
 * channel-api-clients.md §10.3 and were not built when this was written.
 */

import type { WithMeta } from "../../kit/meta.js";
import type { Page } from "../../kit/page.js";
import { ListParams, path } from "../../kit/query.js";
import type { EmptyResponse } from "../../kit/requester.js";
import type { RequestOptions } from "../../kit/transport.js";
import type {
  Account,
  ContactPreferences,
  Customer,
  MfaMethod,
  MfaSetup,
  Passkey,
  PasskeyRegistrationChallenge,
  RecoveryCodes,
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

/** Source: route contract §10.3. */
export class AccountMfaMethods {
  constructor(private readonly c: ChannelInternals) {}

  /** `GET account/mfa-methods`. */
  list(options?: RequestOptions): Promise<Page<MfaMethod>> {
    return this.c.http.list("account/mfa-methods", "mfa_methods", undefined, undefined, options);
  }

  /** `POST account/mfa-methods/{method}`: the setup (TOTP secret, QR code). */
  enable(method: string, input: Record<string, unknown> = {}, options?: RequestOptions): Promise<WithMeta<MfaSetup>> {
    return this.c.http.post(path`account/mfa-methods/${method}`, input, options);
  }

  /** `POST account/mfa-methods/{method}/confirm` with a code. */
  confirm(method: string, input: { code: string }, options?: RequestOptions): Promise<WithMeta<MfaMethod>> {
    return this.c.http.post(path`account/mfa-methods/${method}/confirm`, input, options);
  }

  /** `DELETE account/mfa-methods/{method}`. */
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

  /** `POST account/customers`: a self-service customer the user owns. Source: route contract §10.3. */
  createCustomer(input: Record<string, unknown>, options?: RequestOptions): Promise<WithMeta<Customer>> {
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

  /** `PATCH account/password`: revokes the user's other tokens. Source: route contract §10.3. */
  changePassword(input: { currentPassword: string; password: string }, options?: RequestOptions): Promise<EmptyResponse> {
    return this.c.http.patch("account/password", input, options);
  }

  /** `POST account/phone/verification`: texts a code to the account's phone. Source: route contract §10.3. */
  sendPhoneVerification(options?: RequestOptions): Promise<EmptyResponse> {
    return this.c.http.post("account/phone/verification", undefined, options);
  }

  /** `POST account/phone/verify` with the texted code. Source: route contract §10.3. */
  verifyPhone(input: { code: string }, options?: RequestOptions): Promise<WithMeta<Account>> {
    return this.c.http.post("account/phone/verify", input, options);
  }

  /** `GET account/recovery-codes`: how many are left. Source: route contract §10.3. */
  recoveryCodes(options?: RequestOptions): Promise<WithMeta<RecoveryCodes>> {
    return this.c.http.get("account/recovery-codes", undefined, options);
  }

  /** `POST account/recovery-codes`: new codes, shown once. Source: route contract §10.3. */
  regenerateRecoveryCodes(options?: RequestOptions): Promise<WithMeta<RecoveryCodes>> {
    return this.c.http.post("account/recovery-codes", undefined, options);
  }

  /** `GET account/sign-ins`: recent sign-ins. Source: route contract §10.3. */
  signIns(params?: ListParams, options?: RequestOptions): Promise<Page<SignInActivity>> {
    return this.c.http.list("account/sign-ins", "sign_ins", params, undefined, options);
  }

  /** `POST account/invitations/{token}/accept`: joins the customer. Source: route contract §10.3. */
  acceptInvitation(token: string, options?: RequestOptions): Promise<WithMeta<Customer>> {
    return this.c.http.post(path`account/invitations/${token}/accept`, undefined, options);
  }
}
