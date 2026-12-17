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
  listHealthPackages,
  updateHealthPackage,
  type HealthPackageListParams,
} from "@/modules/shared/billing/health-packages/api"
import type { HealthPackage } from "@/modules/shared/billing/health-packages/types"

export const healthPackageKeys = {
  all: ["shared", "health-packages"] as const,
  lists: () => [...healthPackageKeys.all, "list"] as const,
  list: (params: HealthPackageListParams) =>
    [...healthPackageKeys.lists(), params] as const,
  detail: (id: number) => [...healthPackageKeys.all, "detail", id] as const,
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
