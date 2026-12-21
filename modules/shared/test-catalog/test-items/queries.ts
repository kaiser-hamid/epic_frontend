"use client"

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"

import { testItemKeys } from "@/modules/shared/test-catalog/queries"
import {
  createTestItem,
  getTestItem,
  listDepartmentOptions,
  listReservedCodeOptions,
  listTestItems,
  searchServiceItemOptions,
  updateTestItem,
  type TestItemListParams,
} from "@/modules/shared/test-catalog/test-items/api"
import type { TestItemRecord } from "@/modules/shared/test-catalog/test-items/types"

/** Under `testItemKeys.all`, so a change also drops the bill form's cached test item lookups. */
export const testItemCatalogKeys = {
  all: [...testItemKeys.all, "catalog"] as const,
  lists: () => [...testItemCatalogKeys.all, "list"] as const,
  list: (params: TestItemListParams) =>
    [...testItemCatalogKeys.lists(), params] as const,
  detail: (id: number) => [...testItemCatalogKeys.all, "detail", id] as const,
  departmentOptions: () =>
    [...testItemCatalogKeys.all, "department-options"] as const,
  serviceItemOptions: (search: string) =>
    [...testItemCatalogKeys.all, "service-item-options", search] as const,
  reservedCodeOptions: (departmentId: number) =>
    [
      ...testItemCatalogKeys.all,
      "reserved-code-options",
      departmentId,
    ] as const,
}

export function useTestItems(params: TestItemListParams) {
  return useQuery({
    queryKey: testItemCatalogKeys.list(params),
    queryFn: () => listTestItems(params),
    placeholderData: keepPreviousData,
  })
}

export function useTestItem(id: number) {
  return useQuery({
    queryKey: testItemCatalogKeys.detail(id),
    queryFn: () => getTestItem(id),
  })
}

export function useTestItemDepartmentOptions() {
  return useQuery({
    queryKey: testItemCatalogKeys.departmentOptions(),
    queryFn: listDepartmentOptions,
    staleTime: 60_000,
  })
}

/**
 * The Vacuette & Needle tab's tube and needle search: `search` is the term submitted with Enter;
 * "" runs no request.
 */
export function useServiceItemOptions(search: string) {
  const term = search.trim().slice(0, 100)
  return useQuery({
    queryKey: testItemCatalogKeys.serviceItemOptions(term),
    queryFn: () => searchServiceItemOptions(term),
    enabled: term !== "",
    staleTime: 60_000,
  })
}

/** The department's free reserved codes, once a department is picked (`departmentId` 0 = none). */
export function useReservedCodeOptions(departmentId: number, enabled: boolean) {
  return useQuery({
    queryKey: testItemCatalogKeys.reservedCodeOptions(departmentId),
    queryFn: () => listReservedCodeOptions(departmentId),
    enabled: enabled && departmentId > 0,
  })
}

/** Every test item query is refetched: lists, the saved item, tube options and bill lookups. */
function refreshAfterChange(queryClient: QueryClient, saved: TestItemRecord) {
  queryClient.setQueryData(testItemCatalogKeys.detail(saved.id), saved)
  queryClient.invalidateQueries({ queryKey: testItemKeys.all })
}

export function useCreateTestItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createTestItem,
    onSuccess: (saved) => refreshAfterChange(queryClient, saved),
  })
}

export function useUpdateTestItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updateTestItem,
    onSuccess: (saved) => refreshAfterChange(queryClient, saved),
  })
}
