"use client"

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

import {
  approveInvoiceDiscount,
  cancelInvoice,
  cancelInvoiceItems,
  collectInvoiceDue,
  createInvoice,
  findInvoiceByNumber,
  getCollectionItems,
  getInvoice,
  listDiscountApprovals,
  listRefunds,
  refundInvoice,
  listInvoices,
  listPatientTypes,
  lookupDiscountReferences,
  listInvoiceCopies,
  previewInvoice,
  previewInvoiceCopies,
  previewCustomerCopy,
  previewPrescription,
  printInvoice,
  printInvoicePayment,
  quoteInvoice,
  refreshInvoicePayment,
  rejectInvoiceDiscount,
  resendPaymentLink,
  updateInvoice,
  type DiscountApprovalListParams,
  type RefundListParams,
  type InvoiceListParams,
  type QuoteInput,
} from "@/modules/shared/billing/invoices/api"
import { PatientType } from "@/modules/shared/billing/enums"
import type { Invoice } from "@/modules/shared/billing/invoices/types"
import { patientKeys } from "@/modules/shared/patient/queries"

export const invoiceKeys = {
  all: ["shared", "invoices"] as const,
  lists: () => [...invoiceKeys.all, "list"] as const,
  list: (params: InvoiceListParams) =>
    [...invoiceKeys.lists(), params] as const,
  details: () => [...invoiceKeys.all, "detail"] as const,
  detail: (id: number) => [...invoiceKeys.details(), id] as const,
  copies: (id: number) => [...invoiceKeys.details(), id, "copies"] as const,
  quote: (input: QuoteInput) => [...invoiceKeys.all, "quote", input] as const,
  patientTypes: () => [...invoiceKeys.all, "patient-types"] as const,
  discountReferences: (discountPolicyId: number, search: string) =>
    [
      ...invoiceKeys.all,
      "discount-references",
      discountPolicyId,
      search,
    ] as const,
  discountApprovals: () => [...invoiceKeys.all, "discount-approvals"] as const,
  discountApprovalList: (params: DiscountApprovalListParams) =>
    [...invoiceKeys.discountApprovals(), params] as const,
  refunds: () => [...invoiceKeys.all, "refunds"] as const,
  refundList: (params: RefundListParams) =>
    [...invoiceKeys.refunds(), params] as const,
}

export function useInvoices(params: InvoiceListParams) {
  return useQuery({
    queryKey: invoiceKeys.list(params),
    queryFn: () => listInvoices(params),
    placeholderData: keepPreviousData,
  })
}

/**
 * One bill. Not polled: staff press Refresh Invoice to check an online payment (and the backend's
 * minute sync records payments on its own).
 */
export function useInvoice(id: number) {
  return useQuery({
    queryKey: invoiceKeys.detail(id),
    queryFn: () => getInvoice(id),
  })
}

/** Reference data: patient types change rarely. */
export function usePatientTypes() {
  return useQuery({
    queryKey: invoiceKeys.patientTypes(),
    queryFn: listPatientTypes,
    staleTime: 5 * 60_000,
  })
}

/**
 * Records of the policy's reference type matching a code or name, for the bill form. `search` is submitted
 * with Enter; "" runs no request.
 */
export function useDiscountReferenceLookup(
  discountPolicyId: number | undefined,
  search: string
) {
  const term = search.trim()
  return useQuery({
    queryKey: invoiceKeys.discountReferences(discountPolicyId ?? 0, term),
    queryFn: () => lookupDiscountReferences(discountPolicyId ?? 0, term),
    enabled: discountPolicyId !== undefined && term !== "",
    staleTime: 60_000,
  })
}

/** The cash in-charge's list; refetched when a decision is made here. */
export function useDiscountApprovals(params: DiscountApprovalListParams) {
  return useQuery({
    queryKey: invoiceKeys.discountApprovalList(params),
    queryFn: () => listDiscountApprovals(params),
    placeholderData: keepPreviousData,
  })
}

/**
 * Approve / Reject reprice the bill: the returned bill replaces the cached one, and the approval
 * and invoice lists refetch. A refusal (decided meanwhile, more than the due) refetches the bill.
 */
function useInvoiceDiscountDecision<TInput extends { id: number }>(
  mutationFn: (input: TInput) => Promise<Invoice>
) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn,
    onSuccess: (record: Invoice) => {
      queryClient.setQueryData(invoiceKeys.detail(record.id), record)
    },
    onError: (_error, { id }) => {
      queryClient.invalidateQueries({ queryKey: invoiceKeys.detail(id) })
    },
    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: invoiceKeys.discountApprovals(),
      })
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
    },
  })
}

export function useApproveInvoiceDiscount() {
  return useInvoiceDiscountDecision(approveInvoiceDiscount)
}

export function useRejectInvoiceDiscount() {
  return useInvoiceDiscountDecision(rejectInvoiceDiscount)
}

/** Server totals for the lines on the form; off until a test is chosen. */
export function useInvoiceQuote(input: QuoteInput | null) {
  return useQuery({
    queryKey: invoiceKeys.quote(
      input ?? { items: [], patient_type: PatientType.General }
    ),
    queryFn: () => quoteInvoice(input as QuoteInput),
    enabled: input !== null && input.items.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  })
}

/** Add Vacuette; never cached: the tests and the patient change while the bill is filled in. */
export function useCollectionItems() {
  return useMutation({ mutationFn: getCollectionItems })
}

/**
 * The create response already has the detail shape, so it seeds the detail cache. A new
 * patient may have been registered, so patient searches are refetched. A Blood Bank bill opens
 * a case; the Blood Bank lists refetch on their own when opened (they are not cached here).
 */
export function useCreateInvoice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createInvoice,
    onSuccess: (record: Invoice) => {
      queryClient.setQueryData(invoiceKeys.detail(record.id), record)
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
      queryClient.invalidateQueries({ queryKey: patientKeys.all })
    },
  })
}

/** The returned bill replaces the cached one; lists refetch for the new payment status. */
function useInvoicePaymentMutation(
  mutationFn: (id: number) => Promise<Invoice>
) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn,
    onSuccess: (record: Invoice) => {
      queryClient.setQueryData(invoiceKeys.detail(record.id), record)
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
    },
  })
}

export function useRefreshInvoicePayment() {
  return useInvoicePaymentMutation(refreshInvoicePayment)
}

export function useResendPaymentLink() {
  return useInvoicePaymentMutation(resendPaymentLink)
}

/**
 * The cancelled bill replaces the cached one; lists refetch for its status. When the cancel is
 * refused because the patient paid online meanwhile, the backend recorded the payment, so the bill
 * is refetched then too.
 */
export function useCancelInvoice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: cancelInvoice,
    onSuccess: (record: Invoice) => {
      queryClient.setQueryData(invoiceKeys.detail(record.id), record)
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
    },
    onError: (_error, { id }) => {
      queryClient.invalidateQueries({ queryKey: invoiceKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
    },
  })
}

export function useCancelInvoiceItems() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: cancelInvoiceItems,
    onSuccess: (record: Invoice) => {
      queryClient.setQueryData(invoiceKeys.detail(record.id), record)
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
      queryClient.invalidateQueries({ queryKey: invoiceKeys.refunds() })
    },
  })
}

export function usePrintInvoice() {
  return useMutation({ mutationFn: printInvoice })
}

/** Fetched on click and never cached, like the bill preview. */
export function usePreviewCustomerCopy() {
  return useMutation({ mutationFn: previewCustomerCopy })
}

/** Fetched on click and never cached, like the bill preview. */
export function usePreviewPrescription() {
  return useMutation({ mutationFn: previewPrescription })
}

/** Fetched on click and never cached: the preview shows the bill as it is now. */
export function usePreviewInvoice() {
  return useMutation({ mutationFn: previewInvoice })
}

/** Fetched on click and never cached, like the bill preview. */
export function usePreviewInvoiceCopies() {
  return useMutation({ mutationFn: previewInvoiceCopies })
}

/** The bill's copies for Money Receipt's copy selection, fetched once the dialog opens. */
export function useInvoiceCopies(id: number, enabled: boolean) {
  return useQuery({
    queryKey: invoiceKeys.copies(id),
    queryFn: () => listInvoiceCopies(id),
    enabled,
  })
}

/**
 * The Order Update scan: never cached by invoice no (each Enter asks again); the found bill
 * seeds its detail cache.
 */
export function useFindInvoiceByNumber() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: findInvoiceByNumber,
    onSuccess: (record: Invoice) => {
      queryClient.setQueryData(invoiceKeys.detail(record.id), record)
    },
  })
}

/** The saved bill replaces the cached one; lists refetch (remarks, exam names). */
export function useUpdateInvoice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: updateInvoice,
    onSuccess: (record: Invoice) => {
      queryClient.setQueryData(invoiceKeys.detail(record.id), record)
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
    },
  })
}

/** The bill with the new payment replaces the cached one; lists refetch (paid, due, status). */
export function useCollectInvoiceDue() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: collectInvoiceDue,
    onSuccess: (record: Invoice) => {
      queryClient.setQueryData(invoiceKeys.detail(record.id), record)
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
    },
  })
}

/** Refund Only's list; refetched when a refund is paid here. */
export function useRefunds(params: RefundListParams) {
  return useQuery({
    queryKey: invoiceKeys.refundList(params),
    queryFn: () => listRefunds(params),
    placeholderData: keepPreviousData,
  })
}

/** The refunded bill replaces the cached one; the refund and invoice lists refetch. */
export function useRefundInvoice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: refundInvoice,
    onSuccess: (record: Invoice) => {
      queryClient.setQueryData(invoiceKeys.detail(record.id), record)
      queryClient.invalidateQueries({ queryKey: invoiceKeys.refunds() })
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
    },
  })
}

export function usePrintInvoicePayment() {
  return useMutation({ mutationFn: printInvoicePayment })
}

/**
 * The bill's Customer Copy PDF (A5, marked "Preview"; nothing is logged) to show beside a
 * post-order form. `version` changes whenever the bill does (a new payment), so the copy shown
 * is always the latest; an old version is not kept.
 */
export function useCustomerCopyPreview(id: number | null, version: string) {
  return useQuery({
    queryKey: [...invoiceKeys.details(), id, "customer-copy", version] as const,
    queryFn: () => previewCustomerCopy(id ?? 0),
    enabled: id !== null,
    staleTime: Infinity,
    gcTime: 0,
  })
}
