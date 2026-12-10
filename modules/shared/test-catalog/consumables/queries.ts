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
import type { ConsumableRole } from "@/modules/shared/test-catalog/enums"
import { testItemKeys } from "@/modules/shared/test-catalog/queries"

/** Under `testItemKeys.all`, so a change also drops the Exams form's container options and bill lookups. */
export const consumableKeys = {
  all: [...testItemKeys.all, "consumables"] as const,
  lists: () => [...consumableKeys.all, "list"] as const,
  list: (params: ConsumableListParams) =>
    [...consumableKeys.lists(), params] as const,
  reservedCodeOptions: (role: ConsumableRole) =>
    [...consumableKeys.all, "reserved-code-options", role] as const,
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
  role: ConsumableRole | "",
  enabled: boolean
) {
  return useQuery({
    queryKey: consumableKeys.reservedCodeOptions(role as ConsumableRole),
    queryFn: () => listConsumableReservedCodeOptions(role as ConsumableRole),
    enabled: enabled && role !== "",
  })
}

/** Every test item query is refetched: this list, the Exams form's container options and the bill lookups. */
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
