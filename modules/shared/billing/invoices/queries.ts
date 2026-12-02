"use client"

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

import {
  cancelInvoice,
  createInvoice,
  getInvoice,
  listInvoices,
  listPatientTypes,
  lookupDiscountReferences,
  previewInvoice,
  printInvoice,
  quoteInvoice,
  refreshInvoicePayment,
  resendPaymentLink,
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
  quote: (input: QuoteInput) => [...invoiceKeys.all, "quote", input] as const,
  patientTypes: () => [...invoiceKeys.all, "patient-types"] as const,
  discountReferences: (patientType: PatientType, search: string) =>
    [...invoiceKeys.all, "discount-references", patientType, search] as const,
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

/** Reference data: cached for a minute per term. `search` is submitted with Enter; "" runs no request. */
export function useDiscountReferenceLookup(
  patientType: PatientType,
  search: string
) {
  const term = search.trim()
  return useQuery({
    queryKey: invoiceKeys.discountReferences(patientType, term),
    queryFn: () => lookupDiscountReferences(patientType, term),
    enabled: term !== "",
    staleTime: 60_000,
  })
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

export function usePrintInvoice() {
  return useMutation({ mutationFn: printInvoice })
}

/** Fetched on click and never cached: the preview shows the bill as it is now. */
export function usePreviewInvoice() {
  return useMutation({ mutationFn: previewInvoice })
}
