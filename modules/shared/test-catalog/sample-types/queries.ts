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
  createSampleType,
  listSampleTypes,
  updateSampleType,
  type SampleTypeListParams,
} from "@/modules/shared/test-catalog/sample-types/api"

export const sampleTypeKeys = {
  all: ["shared", "sample-types"] as const,
  lists: () => [...sampleTypeKeys.all, "list"] as const,
  list: (params: SampleTypeListParams) =>
    [...sampleTypeKeys.lists(), params] as const,
}

export function useSampleTypes(params: SampleTypeListParams) {
  return useQuery({
    queryKey: sampleTypeKeys.list(params),
    queryFn: () => listSampleTypes(params),
    placeholderData: keepPreviousData,
  })
}

/** The list is refetched, and so is everything about test items (their settings show the name). */
function refreshAfterChange(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: sampleTypeKeys.all })
  queryClient.invalidateQueries({ queryKey: testItemKeys.all })
}

export function useCreateSampleType() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createSampleType,
    onSuccess: () => refreshAfterChange(queryClient),
  })
}

export function useUpdateSampleType() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updateSampleType,
    onSuccess: () => refreshAfterChange(queryClient),
  })
}
