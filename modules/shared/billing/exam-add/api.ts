import { apiClient } from "@/lib/api-client"
import type {
  ListParams,
  PaginatedResponse,
  ResourceResponse,
} from "@/lib/api-types"
import { emptyToNull } from "@/lib/utils"
import type { PaymentMethodValues } from "@/modules/shared/billing/invoices/schemas"
import type { DiscountApprovalFilter } from "@/modules/shared/billing/invoices/types"
import type { DiscountApprovalBody } from "@/modules/shared/billing/invoices/components/invoice-discount-decision"
import {
  paymentMethodBody,
  type BilledLine,
  type CollectionItem,
} from "@/modules/shared/billing/invoices/api"
import type { Invoice } from "@/modules/shared/billing/invoices/types"
import type {
  ItemAdditionApproval,
  ItemAdditionQuote,
} from "@/modules/shared/billing/exam-add/types"

const basePath = "/api/billing"

/** What adding these exams to the bill would bill, at its discount; nothing is saved. */
export async function quoteItemAddition(
  invoiceId: number,
  items: BilledLine[]
): Promise<ItemAdditionQuote> {
  const response = await apiClient.post<ResourceResponse<ItemAdditionQuote>>(
    `${basePath}/invoices/${invoiceId}/items/quote`,
    { items }
  )
  return response.data.data
}

/**
 * Exam Add's Add Vacuette: the needles and tubes the exams being added need (not those already on
 * the bill), the needle picked by the bill's patient's age.
 */
export async function getAddedCollectionItems({
  invoiceId,
  items,
}: {
  invoiceId: number
  items: { test_item_id: number; quantity: number }[]
}): Promise<CollectionItem[]> {
  const response = await apiClient.post<ResourceResponse<CollectionItem[]>>(
    `${basePath}/invoices/${invoiceId}/items/collection-items`,
    { items }
  )
  return response.data.data
}

export type AddInvoiceItemsInput = {
  invoiceId: number
  /** One per form session: a resubmit returns the bill without adding the exams again. */
  idempotencyKey: string
  items: BilledLine[]
  /** Taken now, in paisa. */
  paidAmount: number
  payment: PaymentMethodValues
  reason: string
}

/**
 * Post Order Exam Add: puts the exams on the bill at its discount and takes what is paid for
 * them, in cash or by Other Payment. Answers with the bill, its history and payments, and `added_change_id` to print.
 */
export async function addInvoiceItems({
  invoiceId,
  idempotencyKey,
  items,
  paidAmount,
  payment,
  reason,
}: AddInvoiceItemsInput): Promise<Invoice> {
  const response = await apiClient.post<ResourceResponse<Invoice>>(
    `${basePath}/invoices/${invoiceId}/items`,
    {
      idempotency_key: idempotencyKey,
      items,
      paid_amount: paidAmount,
      ...paymentMethodBody(payment),
      reason: emptyToNull(reason.trim()),
    }
  )
  return response.data.data
}

/**
 * What a change hands over: the updated Customer Copy, plus the Lab and Non-Lab Copies of the
 * added exams after an Exam Add (a Post Order Discount prints the Customer Copy alone). The first
 * print is the "Original Copy"; later ones need a reason.
 */
export async function printInvoiceChange({
  invoiceId,
  changeId,
  reprintReason,
}: {
  invoiceId: number
  changeId: number
  reprintReason?: string
}): Promise<Blob> {
  const response = await apiClient.post<Blob>(
    `${basePath}/invoices/${invoiceId}/changes/${changeId}/print`,
    { reprint_reason: reprintReason?.trim() || null },
    { responseType: "blob" }
  )
  return response.data
}

export type ItemAdditionApprovalListParams = Omit<
  ListParams,
  "filter" | "include" | "sort"
> & {
  filter?: { status?: DiscountApprovalFilter }
}

/** This branch's Exam Adds whose discount needed approval, by status (pending by default). */
export async function listItemAdditionApprovals(
  params: ItemAdditionApprovalListParams
): Promise<PaginatedResponse<ItemAdditionApproval>> {
  const response = await apiClient.get<PaginatedResponse<ItemAdditionApproval>>(
    `${basePath}/item-addition-approvals`,
    { params }
  )
  return response.data
}

/**
 * Approve an Exam Add's discount: as requested, or another `amount` (paisa) or `rate_bp` of the
 * added exams. Returns the repriced bill.
 */
export async function approveItemAddition({
  invoiceId,
  changeId,
  ...body
}: {
  invoiceId: number
  changeId: number
} & Partial<DiscountApprovalBody>): Promise<Invoice> {
  const response = await apiClient.post<ResourceResponse<Invoice>>(
    `${basePath}/invoices/${invoiceId}/changes/${changeId}/approve`,
    { ...body, remark: body.remark?.trim() || undefined }
  )
  return response.data.data
}

/** Reject an Exam Add's discount with a remark: the added exams are billed at full price. */
export async function rejectItemAddition({
  invoiceId,
  changeId,
  remark,
}: {
  invoiceId: number
  changeId: number
  remark: string
}): Promise<Invoice> {
  const response = await apiClient.post<ResourceResponse<Invoice>>(
    `${basePath}/invoices/${invoiceId}/changes/${changeId}/reject`,
    { remark: remark.trim() }
  )
  return response.data.data
}
