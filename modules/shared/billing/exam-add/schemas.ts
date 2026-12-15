import { z } from "zod"

import { flagDuplicates, text, wholeNumber } from "@/lib/form-schemas"
import {
  checkOtherPayment,
  emptyPaymentMethod,
  MAX_TAKA,
  paymentMethodShape,
  testLinesSchema,
} from "@/modules/shared/billing/invoices/schemas"

/**
 * Exam Add form for `POST /api/billing/invoices/{id}/items`. The test lines work as on the bill
 * form (picking a test on the last row adds the next; Add Vacuette puts the needles and tubes on).
 * Payment is in cash or by Other Payment (with its provider and Trx ID, and something paid); the
 * paid taka go as paisa; an empty reason is not sent.
 */
export const examAddSchema = z
  .object({
    items: testLinesSchema,
    ...paymentMethodShape,
    paid_amount: wholeNumber(0, MAX_TAKA),
    /** Taka handed over, only to show the change; never sent. */
    given_amount: wholeNumber(0, MAX_TAKA).optional(),
    reason: text(500),
  })
  .superRefine((values, ctx) => {
    flagDuplicates(
      ctx,
      values.items,
      ["items"],
      "test_item_id",
      "This test is already listed."
    )
    checkOtherPayment(ctx, values, values.paid_amount)
  })

export type ExamAddValues = z.infer<typeof examAddSchema>

export const emptyExamAddValues: ExamAddValues = {
  items: [{}],
  ...emptyPaymentMethod,
  paid_amount: undefined as unknown as number,
  reason: "",
}
