/*
 * HAL `resource` names.
 */

import * as z from "zod/v4";

/**
 * Accepts a record's `resource` name and earlier spellings of it, and always
 * returns the current name. Older API versions returned some names without the
 * underscore (`cartitem`, `socialprovider_user`, ...).
 *
 * @internal
 */
export function resourceName<T extends string>(
  name: T,
  ...previousNames: string[]
): z.ZodType<T> {
  return z
    .enum([name, ...previousNames] as [string, ...string[]])
    .transform(() => name) as unknown as z.ZodType<T>;
}
