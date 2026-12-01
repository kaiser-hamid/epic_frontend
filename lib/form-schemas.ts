import { z } from "zod"

/** Zod building blocks shared by the registration forms (bill entry, Add donor, case details). */

export const text = (max: number) =>
  z.string().trim().max(max, `At most ${max} characters.`)

/** Optional select: "" means not chosen. */
export const optionalEnum = <T extends Record<string, string>>(values: T) =>
  z.union([z.enum(values), z.literal("")])

/** "" or `YYYY-MM-DD` (native date input). "Not in the future" is checked by the backend. */
export const plainDate = z
  .string()
  .regex(/^$|^\d{4}-\d{2}-\d{2}$/, "Enter a valid date.")

/**
 * A Bangladeshi mobile number: `01`, an operator digit 3–9, then 8 digits (`01712345678`).
 * Mirrors the backend `BangladeshiMobile` rule, used for every phone number.
 */
export const MOBILE_NUMBER = /^01[3-9]\d{8}$/

export const MOBILE_NUMBER_MESSAGE =
  "Enter an 11-digit mobile number starting with 013 to 019."

/** Optional mobile number (the inputs keep digits only); "" when not given. */
export const phone = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || MOBILE_NUMBER.test(value),
    MOBILE_NUMBER_MESSAGE
  )

export const wholeNumber = (min: number, max: number) =>
  z
    .number({ error: "Enter a number." })
    .int("Enter a whole number.")
    .min(min, `At least ${min}.`)
    .max(max, `At most ${max}.`)

export const id = (message: string) =>
  z.number({ error: message }).int(message).positive(message)

/** Adds an issue on every repeated value after its first row, so the duplicate row is highlighted. */
export function flagDuplicates(
  ctx: z.RefinementCtx,
  rows: readonly Record<string, unknown>[],
  arrayPath: (string | number)[],
  key: string,
  message: string
) {
  const seen = new Set<unknown>()
  rows.forEach((row, index) => {
    const value = row[key]
    if (value === undefined) {
      return
    }
    if (seen.has(value)) {
      ctx.addIssue({
        code: "custom",
        path: [...arrayPath, index, key],
        message,
      })
    }
    seen.add(value)
  })
}
