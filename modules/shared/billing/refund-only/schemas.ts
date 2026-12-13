import { z } from "zod"

import { text } from "@/lib/form-schemas"

/**
 * Refund Only: the whole refund due is paid back (not editable), so the form holds only the
 * optional reason.
 */
export const refundSchema = z.object({
  reason: text(500),
})

export type RefundValues = z.infer<typeof refundSchema>

export const refundValues: RefundValues = { reason: "" }
