import { z } from "zod"

import { id } from "@/lib/form-schemas"
import type { Invoice } from "@/modules/shared/billing/invoices/types"

/** The longest reason the backend takes. */
const REASON_MAX = 500

/**
 * Referral Change: the referring doctor (or self referral) and the optional second doctor, as
 * on the bill form (same field paths, so the bill form's referral fields are reused), and a
 * required reason.
 */
export const referralChangeSchema = z
  .object({
    referral: z.object({
      is_self_referral: z.boolean(),
      doctor_id: id("Select a doctor.").optional(),
      second_doctor_id: id("Select a doctor.").optional(),
    }),
    reason: z
      .string()
      .trim()
      .min(1, "Give a reason.")
      .max(REASON_MAX, `At most ${REASON_MAX} characters.`),
  })
  .superRefine(({ referral }, ctx) => {
    if (!referral.is_self_referral && referral.doctor_id === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["referral", "doctor_id"],
        message: "Select the referring doctor, or press Self.",
      })
    }
    if (
      referral.second_doctor_id !== undefined &&
      referral.second_doctor_id === referral.doctor_id
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["referral", "second_doctor_id"],
        message: "Must differ from the referring doctor.",
      })
    }
  })

export type ReferralChangeValues = z.infer<typeof referralChangeSchema>

/** The form as the bill's referral stands now; the reason always starts empty. */
export function referralChangeValues(invoice: Invoice): ReferralChangeValues {
  const referral = invoice.referral
  return {
    referral: {
      is_self_referral: referral?.is_self_referral ?? false,
      doctor_id: referral?.doctor?.id,
      second_doctor_id: referral?.second_doctor?.id,
    },
    reason: "",
  }
}

/** True when the form names the same referral the bill has. */
export function referralUnchanged(
  invoice: Invoice,
  values: ReferralChangeValues
): boolean {
  const saved = referralChangeValues(invoice).referral
  const next = values.referral
  return (
    saved.is_self_referral === next.is_self_referral &&
    (next.is_self_referral ? undefined : next.doctor_id) ===
      (saved.is_self_referral ? undefined : saved.doctor_id) &&
    (next.is_self_referral ? undefined : next.second_doctor_id) ===
      (saved.is_self_referral ? undefined : saved.second_doctor_id)
  )
}
