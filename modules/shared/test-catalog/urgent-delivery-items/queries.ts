"use client"

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

import { testItemKeys } from "@/modules/shared/test-catalog/queries"
import {
  createUrgentDeliveryItem,
  listUrgentDeliveryItems,
  updateUrgentDeliveryItem,
  type UrgentDeliveryItemListParams,
} from "@/modules/shared/test-catalog/urgent-delivery-items/api"

/** Under `testItemKeys.all`, so a change also drops the bill form's cached test item lookups. */
export const urgentDeliveryItemKeys = {
  all: [...testItemKeys.all, "urgent-delivery"] as const,
  lists: () => [...urgentDeliveryItemKeys.all, "list"] as const,
  list: (params: UrgentDeliveryItemListParams) =>
    [...urgentDeliveryItemKeys.lists(), params] as const,
}

export function useUrgentDeliveryItems(params: UrgentDeliveryItemListParams) {
  return useQuery({
    queryKey: urgentDeliveryItemKeys.list(params),
    queryFn: () => listUrgentDeliveryItems(params),
    placeholderData: keepPreviousData,
  })
}

/** Every test item query is refetched: this list and the bill form's lookups. */
function useRefreshAfterChange() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: testItemKeys.all })
}

export function useCreateUrgentDeliveryItem() {
  const refresh = useRefreshAfterChange()
  return useMutation({
    mutationFn: createUrgentDeliveryItem,
    onSuccess: refresh,
  })
}

export function useUpdateUrgentDeliveryItem() {
  const refresh = useRefreshAfterChange()
  return useMutation({
    mutationFn: updateUrgentDeliveryItem,
    onSuccess: refresh,
  })
}
