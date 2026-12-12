import { z } from "zod"

import { text, wholeNumber } from "@/lib/form-schemas"
import { MAX_TAKA } from "@/modules/shared/billing/invoices/schemas"

/**
 * Due Collection: the cash taken (whole taka; at most the due, which the server checks) and the
 * payment remarks. `given_amount` is only for counting the change; it is never sent.
 */
export const dueCollectionSchema = z.object({
  amount: wholeNumber(1, MAX_TAKA),
  given_amount: wholeNumber(0, MAX_TAKA).optional(),
  remarks: text(500),
})

export type DueCollectionValues = z.infer<typeof dueCollectionSchema>

/** The form for a bill: the whole due offered, nothing handed over yet. */
export function dueCollectionValues(dueAmount: number): DueCollectionValues {
  return {
    amount: Math.floor(dueAmount / 100),
    given_amount: undefined,
    remarks: "",
  }
}
