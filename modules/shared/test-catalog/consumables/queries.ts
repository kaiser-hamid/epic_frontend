"use client"

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

import {
  createConsumable,
  listConsumableReservedCodeOptions,
  listConsumables,
  updateConsumable,
  type ConsumableListParams,
} from "@/modules/shared/test-catalog/consumables/api"
import type { ConsumableType } from "@/modules/shared/test-catalog/enums"
import { testItemKeys } from "@/modules/shared/test-catalog/queries"

/** Under `testItemKeys.all`, so a change also drops the exams' tube options and bill lookups. */
export const consumableKeys = {
  all: [...testItemKeys.all, "consumables"] as const,
  lists: () => [...consumableKeys.all, "list"] as const,
  list: (params: ConsumableListParams) =>
    [...consumableKeys.lists(), params] as const,
  reservedCodeOptions: (type: ConsumableType) =>
    [...consumableKeys.all, "reserved-code-options", type] as const,
}

export function useConsumables(params: ConsumableListParams) {
  return useQuery({
    queryKey: consumableKeys.list(params),
    queryFn: () => listConsumables(params),
    placeholderData: keepPreviousData,
  })
}

/** The type's free reserved codes, once a type is picked and a reserved code is wanted. */
export function useConsumableReservedCodeOptions(
  type: ConsumableType | "",
  enabled: boolean
) {
  return useQuery({
    queryKey: consumableKeys.reservedCodeOptions(type as ConsumableType),
    queryFn: () => listConsumableReservedCodeOptions(type as ConsumableType),
    enabled: enabled && type !== "",
  })
}

/** Every test item query is refetched: this list, the exams' tube options and the bill lookups. */
function useRefreshAfterChange() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: testItemKeys.all })
}

export function useCreateConsumable() {
  const refresh = useRefreshAfterChange()
  return useMutation({ mutationFn: createConsumable, onSuccess: refresh })
}

export function useUpdateConsumable() {
  const refresh = useRefreshAfterChange()
  return useMutation({ mutationFn: updateConsumable, onSuccess: refresh })
}
