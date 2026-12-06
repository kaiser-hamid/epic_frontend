"use client"

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"

import {
  createDiscountReference,
  deleteDiscountReference,
  listDiscountReferences,
  updateDiscountReference,
  type DiscountReferenceListParams,
} from "@/modules/shared/billing/discount-references/api"
import type {
  MarketingList,
  MarketingListSlug,
} from "@/modules/shared/billing/discount-references/lists"
import { invoiceKeys } from "@/modules/shared/billing/invoices/queries"

export const discountReferenceKeys = {
  all: ["shared", "discount-references"] as const,
  lists: (slug: MarketingListSlug) =>
    [...discountReferenceKeys.all, slug, "list"] as const,
  list: (slug: MarketingListSlug, params: DiscountReferenceListParams) =>
    [...discountReferenceKeys.lists(slug), params] as const,
}

export function useDiscountReferences(
  list: MarketingList,
  params: DiscountReferenceListParams
) {
  return useQuery({
    queryKey: discountReferenceKeys.list(list.slug, params),
    queryFn: () => listDiscountReferences(list, params),
    placeholderData: keepPreviousData,
  })
}

/** The list is refetched, and so is any code / name search the bill form has cached. */
function refreshAfterChange(queryClient: QueryClient, list: MarketingList) {
  queryClient.invalidateQueries({
    queryKey: discountReferenceKeys.lists(list.slug),
  })
  queryClient.invalidateQueries({
    queryKey: [...invoiceKeys.all, "discount-references"],
  })
}

export function useCreateDiscountReference() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createDiscountReference,
    onSuccess: (_record, { list }) => refreshAfterChange(queryClient, list),
  })
}

export function useUpdateDiscountReference() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updateDiscountReference,
    onSuccess: (_record, { list }) => refreshAfterChange(queryClient, list),
  })
}

export function useDeleteDiscountReference() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deleteDiscountReference,
    onSuccess: (_result, { list }) => refreshAfterChange(queryClient, list),
  })
}
