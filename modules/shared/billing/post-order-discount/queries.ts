import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

import { itemAdditionKeys } from "@/modules/shared/billing/exam-add/queries"
import { invoiceKeys } from "@/modules/shared/billing/invoices/queries"
import type { Invoice } from "@/modules/shared/billing/invoices/types"
import {
  changeInvoiceDiscount,
  quoteInvoiceDiscount,
} from "@/modules/shared/billing/post-order-discount/api"
import type { ExtraDiscountInput } from "@/modules/shared/billing/post-order-discount/types"

export const postOrderDiscountKeys = {
  quote: (invoiceId: number, discount: ExtraDiscountInput | null) =>
    [...invoiceKeys.all, "post-order-discount", invoiceId, discount] as const,
}

/** The quote for the extra discount on the form; off while nothing is typed. */
export function useInvoiceDiscountQuote(
  invoiceId: number,
  discount: ExtraDiscountInput | null
) {
  return useQuery({
    queryKey: postOrderDiscountKeys.quote(invoiceId, discount),
    queryFn: () => quoteInvoiceDiscount(invoiceId, discount ?? { amount: 0 }),
    enabled: discount !== null,
    placeholderData: keepPreviousData,
    retry: false,
  })
}

/** The returned bill replaces the cached one; lists and Exam Add approvals refetch. */
export function useChangeInvoiceDiscount() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: changeInvoiceDiscount,
    onSuccess: (record: Invoice) => {
      queryClient.setQueryData(invoiceKeys.detail(record.id), record)
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
      queryClient.invalidateQueries({ queryKey: itemAdditionKeys.approvals() })
    },
  })
}
