/*
 * User phone number SDK: verify the number with a texted code. Set the number with `users.update()` (`phone`).
 */

import { ClientSDK, RequestOptions } from "../../lib/sdks.js";
import { unwrapAsync } from "../../types/fp.js";
import * as operations from "../../models/operations/index.js";
import { usersSendPhoneVerification } from "../../funcs/users/usersSendPhoneVerification.js";
import { usersVerifyPhone } from "../../funcs/users/usersVerifyPhone.js";

export class UserPhone extends ClientSDK {
  /**
   * Text a 6-digit code to the user's phone number, valid for 10 minutes. Answers 422 when the user has no number, it is
   * already verified, texts can't be sent, or a code was sent too recently. Pass the visitor's `ipAddress`.
   */
  async sendVerification(
    request: operations.SendPhoneVerificationRequest,
    options?: RequestOptions,
  ): Promise<operations.SendPhoneVerificationResponse> {
    return unwrapAsync(usersSendPhoneVerification(
      this,
      request,
      options,
    ));
  }

  /** Confirm the texted code; returns the user with `phoneVerifiedAt` set. A wrong or expired code answers 422. */
  async verify(
    request: operations.VerifyPhoneRequest,
    options?: RequestOptions,
  ): Promise<operations.VerifyPhoneResponse> {
    return unwrapAsync(usersVerifyPhone(
      this,
      request,
      options,
    ));
  }
}
