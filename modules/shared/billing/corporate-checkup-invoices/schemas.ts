import { z } from "zod"

import {
  checkReferral,
  deliveryAt,
  prescriptionPhotosSchema,
  referralSchema,
} from "@/modules/shared/billing/invoices/schemas"

/**
 * Corp. Pre-health Entry (`POST /api/billing/corporate-checkup-invoices`). The cashier picks the
 * company and finds the employee; the server takes the patient (the employee's details with the
 * company's address), the exams and the price (their exam group) from the employee. The referral,
 * delivery, remarks and photo fields keep New Invoice Entry's names, so its fields are reused.
 * There is no payment: the whole bill stays due to the company.
 */
export const corporateCheckupInvoiceSchema = z
  .object({
    corporate_id: z.number({ error: "Select the company." }).int().positive(),
    corporate_employee_id: z
      .number({ error: "Find the employee." })
      .int()
      .positive(),
    /** Self unless a doctor is picked; never a marketing staff reference. */
    referral: referralSchema,
    remarks: z.string().max(1000),
    /** Starts at the group's delivery hours from now; the cashier may change it. */
    delivery_at: deliveryAt,
    /** Prescription photos: optional on a checkup bill. */
    documents: prescriptionPhotosSchema,
  })
  .superRefine((values, ctx) => {
    checkReferral(ctx, values.referral)
  })

export type CorporateCheckupInvoiceValues = z.infer<
  typeof corporateCheckupInvoiceSchema
>

export const emptyCorporateCheckupInvoiceValues: CorporateCheckupInvoiceValues =
  {
    corporate_id: undefined as unknown as number,
    corporate_employee_id: undefined as unknown as number,
    referral: { is_self_referral: true },
    remarks: "",
    delivery_at: "",
    documents: [],
  }
