import { useMutation, useQueryClient } from "@tanstack/react-query"

import { invoiceKeys } from "@/modules/shared/billing/invoices/queries"
import type { Invoice } from "@/modules/shared/billing/invoices/types"
import { changeInvoiceReferral } from "@/modules/shared/billing/referral-change/api"

/** The returned bill replaces the cached one; lists refetch. */
export function useChangeInvoiceReferral() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: changeInvoiceReferral,
    onSuccess: (record: Invoice) => {
      queryClient.setQueryData(invoiceKeys.detail(record.id), record)
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
    },
  })
}
