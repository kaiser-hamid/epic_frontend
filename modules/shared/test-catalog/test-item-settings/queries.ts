"use client"

import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"

import { testItemKeys } from "@/modules/shared/test-catalog/queries"
import {
  getTestItemSettings,
  listCollectionTimeOptions,
  listReportGroupOptions,
  listSampleTypeOptions,
  updateCollections,
  updateSampleReport,
  updateVacuette,
} from "@/modules/shared/test-catalog/test-item-settings/api"
import type { TestItemSettings } from "@/modules/shared/test-catalog/test-item-settings/types"

/** Under `testItemKeys.all`, so a change to a test item or an exam setup list refetches them. */
export const testItemSettingsKeys = {
  all: [...testItemKeys.all, "settings"] as const,
  details: () => [...testItemSettingsKeys.all, "detail"] as const,
  detail: (id: number) => [...testItemSettingsKeys.details(), id] as const,
  sampleTypeOptions: () =>
    [...testItemSettingsKeys.all, "sample-type-options"] as const,
  collectionTimeOptions: () =>
    [...testItemSettingsKeys.all, "collection-time-options"] as const,
  reportGroupOptions: () =>
    [...testItemSettingsKeys.all, "report-group-options"] as const,
}

export function useTestItemSettings(id: number) {
  return useQuery({
    queryKey: testItemSettingsKeys.detail(id),
    queryFn: () => getTestItemSettings(id),
  })
}

export function useSampleTypeOptions() {
  return useQuery({
    queryKey: testItemSettingsKeys.sampleTypeOptions(),
    queryFn: listSampleTypeOptions,
    staleTime: 60_000,
  })
}

export function useCollectionTimeOptions() {
  return useQuery({
    queryKey: testItemSettingsKeys.collectionTimeOptions(),
    queryFn: listCollectionTimeOptions,
    staleTime: 60_000,
  })
}

export function useReportGroupOptions() {
  return useQuery({
    queryKey: testItemSettingsKeys.reportGroupOptions(),
    queryFn: listReportGroupOptions,
    staleTime: 60_000,
  })
}

/**
 * The saved settings replace the cached ones. Other exams' settings are refetched, as they show
 * this exam's sample type and container when it is one of their sample collections.
 */
function refreshAfterChange(queryClient: QueryClient, saved: TestItemSettings) {
  queryClient.setQueryData(testItemSettingsKeys.detail(saved.id), saved)
  queryClient.invalidateQueries({
    queryKey: testItemSettingsKeys.details(),
    predicate: (query) => query.queryKey.at(-1) !== saved.id,
  })
}

export function useUpdateSampleReport() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updateSampleReport,
    onSuccess: (saved) => refreshAfterChange(queryClient, saved),
  })
}

export function useUpdateVacuette() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updateVacuette,
    onSuccess: (saved) => refreshAfterChange(queryClient, saved),
  })
}

export function useUpdateCollections() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updateCollections,
    onSuccess: (saved) => refreshAfterChange(queryClient, saved),
  })
}
