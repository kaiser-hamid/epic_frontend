import { z } from "zod"

import { text, wholeNumber } from "@/lib/form-schemas"
import {
  checkOtherPayment,
  emptyPaymentMethod,
  MAX_TAKA,
  paymentMethodShape,
} from "@/modules/shared/billing/invoices/schemas"

/**
 * Due Collection: the amount taken (whole taka; at most the due, which the server checks), in
 * cash or by Other Payment (with its provider and Trx ID), and the payment remarks.
 * `given_amount` is only for counting the change; it is never sent.
 */
export const dueCollectionSchema = z
  .object({
    amount: wholeNumber(1, MAX_TAKA),
    ...paymentMethodShape,
    given_amount: wholeNumber(0, MAX_TAKA).optional(),
    remarks: text(500),
  })
  .superRefine((values, ctx) => checkOtherPayment(ctx, values))

export type DueCollectionValues = z.infer<typeof dueCollectionSchema>

/** The form for a bill: the whole due offered, nothing handed over yet. */
export function dueCollectionValues(dueAmount: number): DueCollectionValues {
  return {
    amount: Math.floor(dueAmount / 100),
    ...emptyPaymentMethod,
    given_amount: undefined,
    remarks: "",
  }
}
