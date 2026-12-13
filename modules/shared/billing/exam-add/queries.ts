import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

import type { BilledLine } from "@/modules/shared/billing/invoices/api"
import { invoiceKeys } from "@/modules/shared/billing/invoices/queries"
import type { Invoice } from "@/modules/shared/billing/invoices/types"
import {
  addInvoiceItems,
  approveItemAddition,
  getAddedCollectionItems,
  listItemAdditionApprovals,
  printInvoiceChange,
  quoteItemAddition,
  rejectItemAddition,
  type ItemAdditionApprovalListParams,
} from "@/modules/shared/billing/exam-add/api"

export const itemAdditionKeys = {
  all: [...invoiceKeys.all, "item-additions"] as const,
  quote: (invoiceId: number, items: BilledLine[]) =>
    [...itemAdditionKeys.all, "quote", invoiceId, items] as const,
  approvals: () => [...itemAdditionKeys.all, "approvals"] as const,
  approvalList: (params: ItemAdditionApprovalListParams) =>
    [...itemAdditionKeys.approvals(), params] as const,
}

/** The quote for the exams on the form; off while no exam is picked. */
export function useItemAdditionQuote(
  invoiceId: number,
  items: BilledLine[] | null
) {
  return useQuery({
    queryKey: itemAdditionKeys.quote(invoiceId, items ?? []),
    queryFn: () => quoteItemAddition(invoiceId, items ?? []),
    enabled: items !== null && items.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  })
}

/** Add Vacuette; never cached. */
export function useAddedCollectionItems() {
  return useMutation({ mutationFn: getAddedCollectionItems })
}

/** The returned bill replaces the cached one; lists and approvals refetch. */
export function useAddInvoiceItems() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: addInvoiceItems,
    onSuccess: (record: Invoice) => {
      queryClient.setQueryData(invoiceKeys.detail(record.id), record)
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
      queryClient.invalidateQueries({ queryKey: itemAdditionKeys.approvals() })
    },
  })
}

export function usePrintInvoiceChange() {
  return useMutation({ mutationFn: printInvoiceChange })
}

export function useItemAdditionApprovals(
  params: ItemAdditionApprovalListParams
) {
  return useQuery({
    queryKey: itemAdditionKeys.approvalList(params),
    queryFn: () => listItemAdditionApprovals(params),
    placeholderData: keepPreviousData,
  })
}

function useItemAdditionDecision<TInput extends { invoiceId: number }>(
  mutationFn: (input: TInput) => Promise<Invoice>
) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn,
    onSettled: (record, _error, input) => {
      if (record) {
        queryClient.setQueryData(invoiceKeys.detail(record.id), record)
      } else {
        queryClient.invalidateQueries({
          queryKey: invoiceKeys.detail(input.invoiceId),
        })
      }
      queryClient.invalidateQueries({ queryKey: itemAdditionKeys.approvals() })
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
    },
  })
}

export function useApproveItemAddition() {
  return useItemAdditionDecision(approveItemAddition)
}

export function useRejectItemAddition() {
  return useItemAdditionDecision(rejectItemAddition)
}
