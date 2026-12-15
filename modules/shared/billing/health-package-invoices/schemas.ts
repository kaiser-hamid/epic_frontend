import { TZDate } from "@date-fns/tz"
import { addHours, format } from "date-fns"
import { z } from "zod"

import { wholeNumber } from "@/lib/form-schemas"
import { APP_TIMEZONE } from "@/lib/format"
import {
  checkNewPatient,
  checkOtherPayment,
  checkReferral,
  deliveryAt,
  emptyNewPatient,
  emptyPaymentMethod,
  MAX_TAKA,
  newPatientSchema,
  paymentMethodShape,
  prescriptionPhotosSchema,
  referralSchema,
} from "@/modules/shared/billing/invoices/schemas"

/**
 * Health Package Entry (`POST /api/billing/health-package-invoices`). The field names are New
 * Invoice Entry's, so its patient, referral, delivery, payment, remarks and photo fields are
 * reused as they are. There are no test lines, patient type or discount: the package fixes them.
 */
export const healthPackageInvoiceSchema = z
  .object({
    /** Set when the phone lookup found the patient. */
    patient_id: z.number().int().positive().optional(),
    patient: newPatientSchema,
    referral: referralSchema,
    health_package_id: z
      .number({ error: "Select the health package." })
      .int()
      .positive(),
    /** A free-text note on the bill. */
    remarks: z.string().max(1000),
    /** Starts at the package's delivery hours from now; the cashier may change it. */
    delivery_at: deliveryAt,
    ...paymentMethodShape,
    /** Taka paid now; follows the package price until edited. The rest stays due. */
    paid_amount: wholeNumber(0, MAX_TAKA),
    /** Taka handed over, only to show the change; never sent. */
    given_amount: wholeNumber(0, MAX_TAKA).optional(),
    /** Prescription photos: optional on a package bill. */
    documents: prescriptionPhotosSchema,
  })
  .superRefine((values, ctx) => {
    checkNewPatient(ctx, values)
    checkOtherPayment(ctx, values, values.paid_amount)
    checkReferral(ctx, values.referral)
  })

export type HealthPackageInvoiceValues = z.infer<
  typeof healthPackageInvoiceSchema
>

export const emptyHealthPackageInvoiceValues: HealthPackageInvoiceValues = {
  patient: emptyNewPatient,
  referral: { is_self_referral: false },
  health_package_id: undefined as unknown as number,
  remarks: "",
  delivery_at: "",
  ...emptyPaymentMethod,
  paid_amount: undefined as unknown as number,
  documents: [],
}

const FIVE_MINUTES = 5 * 60_000

/**
 * When a package's reports are due if billed now (`YYYY-MM-DDTHH:mm`, Dhaka): its delivery hours
 * from now, rounded up to the time list's 5-minute steps.
 */
export function packageDeliveryAt(hours: number, now = Date.now()): string {
  const due = addHours(now, hours).getTime()
  return format(
    new TZDate(Math.ceil(due / FIVE_MINUTES) * FIVE_MINUTES, APP_TIMEZONE),
    "yyyy-MM-dd'T'HH:mm"
  )
}
