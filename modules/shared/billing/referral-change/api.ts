import { apiClient } from "@/lib/api-client"
import type { ResourceResponse } from "@/lib/api-types"
import type { Invoice } from "@/modules/shared/billing/invoices/types"

export type ChangeInvoiceReferralInput = {
  invoiceId: number
  isSelfReferral: boolean
  /** Null on a self referral (sent as null then, whatever is passed). */
  doctorId: number | null
  /** Sent as null on a self referral, which has no second doctor. */
  secondDoctorId: number | null
  reason: string
}

/**
 * Post Order Referral Change: the bill's referring doctor (or self referral) and second doctor,
 * with a reason. Answers with the bill, its history and payments.
 */
export async function changeInvoiceReferral({
  invoiceId,
  isSelfReferral,
  doctorId,
  secondDoctorId,
  reason,
}: ChangeInvoiceReferralInput): Promise<Invoice> {
  const response = await apiClient.put<ResourceResponse<Invoice>>(
    `/api/billing/invoices/${invoiceId}/referral`,
    {
      is_self_referral: isSelfReferral,
      doctor_id: isSelfReferral ? null : doctorId,
      second_doctor_id: isSelfReferral ? null : secondDoctorId,
      reason: reason.trim(),
    }
  )
  return response.data.data
}
