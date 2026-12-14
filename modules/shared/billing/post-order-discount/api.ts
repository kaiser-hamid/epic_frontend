import { apiClient } from "@/lib/api-client"
import type { ResourceResponse } from "@/lib/api-types"
import type { Invoice } from "@/modules/shared/billing/invoices/types"
import type {
  ExtraDiscountInput,
  InvoiceDiscountQuote,
} from "@/modules/shared/billing/post-order-discount/types"

const basePath = "/api/billing"

/** What this extra discount would make of the bill; nothing is saved. */
export async function quoteInvoiceDiscount(
  invoiceId: number,
  discount: ExtraDiscountInput
): Promise<InvoiceDiscountQuote> {
  const response = await apiClient.post<ResourceResponse<InvoiceDiscountQuote>>(
    `${basePath}/invoices/${invoiceId}/discount/quote`,
    discount
  )
  return response.data.data
}

export type ChangeInvoiceDiscountInput = {
  invoiceId: number
  /** One per form session: a resubmit returns the bill without changing it again. */
  idempotencyKey: string
  discount: ExtraDiscountInput
  reason: string
}

/**
 * Post Order Discount: sets the extra discount on top of the bill's policy (replacing the earlier
 * one) and closes its pending Exam Add discounts as approved. Answers with the bill, its history
 * and payments, and `discount_change_id` to print.
 */
export async function changeInvoiceDiscount({
  invoiceId,
  idempotencyKey,
  discount,
  reason,
}: ChangeInvoiceDiscountInput): Promise<Invoice> {
  const response = await apiClient.put<ResourceResponse<Invoice>>(
    `${basePath}/invoices/${invoiceId}/discount`,
    { idempotency_key: idempotencyKey, ...discount, reason: reason.trim() }
  )
  return response.data.data
}
