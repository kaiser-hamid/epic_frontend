import { z } from "zod"

import { text, wholeNumber } from "@/lib/form-schemas"
import { MAX_TAKA } from "@/modules/shared/billing/invoices/schemas"

/**
 * Refund Only: the cash paid back (whole taka; at most the refund due, which the server checks)
 * and the required reason.
 */
export const refundSchema = z.object({
  amount: wholeNumber(1, MAX_TAKA),
  reason: text(500).min(3, "Enter a reason (at least 3 characters)."),
})

export type RefundValues = z.infer<typeof refundSchema>

/** The form for a bill: the whole refund due offered. */
export function refundValues(refundDueAmount: number): RefundValues {
  return { amount: Math.floor(refundDueAmount / 100), reason: "" }
}
