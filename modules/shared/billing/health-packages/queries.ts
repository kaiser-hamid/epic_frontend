"use client"

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"

import {
  createHealthPackage,
  getHealthPackage,
  getHealthPackageCollectionItems,
  listHealthPackages,
  quoteHealthPackage,
  updateHealthPackage,
  type HealthPackageListParams,
  type HealthPackageQuoteInput,
} from "@/modules/shared/billing/health-packages/api"
import type { HealthPackage } from "@/modules/shared/billing/health-packages/types"

export const healthPackageKeys = {
  all: ["shared", "health-packages"] as const,
  lists: () => [...healthPackageKeys.all, "list"] as const,
  list: (params: HealthPackageListParams) =>
    [...healthPackageKeys.lists(), params] as const,
  detail: (id: number) => [...healthPackageKeys.all, "detail", id] as const,
  quote: (input: HealthPackageQuoteInput) =>
    [...healthPackageKeys.all, "quote", input] as const,
}

export function useHealthPackages(params: HealthPackageListParams) {
  return useQuery({
    queryKey: healthPackageKeys.list(params),
    queryFn: () => listHealthPackages(params),
    placeholderData: keepPreviousData,
  })
}

export function useHealthPackage(id: number) {
  return useQuery({
    queryKey: healthPackageKeys.detail(id),
    queryFn: () => getHealthPackage(id),
  })
}

/** The form's live totals; `input` null (no item yet) runs no request. */
export function useHealthPackageQuote(input: HealthPackageQuoteInput | null) {
  return useQuery({
    queryKey: healthPackageKeys.quote(
      input ?? { items: [], package_price: null }
    ),
    queryFn: () => quoteHealthPackage(input as HealthPackageQuoteInput),
    enabled: input !== null,
    placeholderData: keepPreviousData,
  })
}

/** Add Vacuette on the package form. */
export function useHealthPackageCollectionItems() {
  return useMutation({ mutationFn: getHealthPackageCollectionItems })
}

/** The lists are refetched and the saved package cached. */
function refreshAfterChange(queryClient: QueryClient, saved: HealthPackage) {
  queryClient.setQueryData(healthPackageKeys.detail(saved.id), saved)
  queryClient.invalidateQueries({ queryKey: healthPackageKeys.lists() })
}

export function useCreateHealthPackage() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createHealthPackage,
    onSuccess: (saved) => refreshAfterChange(queryClient, saved),
  })
}

export function useUpdateHealthPackage() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updateHealthPackage,
    onSuccess: (saved) => refreshAfterChange(queryClient, saved),
  })
}
