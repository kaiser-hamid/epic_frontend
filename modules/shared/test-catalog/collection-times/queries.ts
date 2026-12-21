"use client"

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"

import {
  createCollectionTime,
  listCollectionTimes,
  updateCollectionTime,
  type CollectionTimeListParams,
} from "@/modules/shared/test-catalog/collection-times/api"
import { testItemKeys } from "@/modules/shared/test-catalog/queries"

export const collectionTimeKeys = {
  all: ["shared", "collection-times"] as const,
  lists: () => [...collectionTimeKeys.all, "list"] as const,
  list: (params: CollectionTimeListParams) =>
    [...collectionTimeKeys.lists(), params] as const,
}

export function useCollectionTimes(params: CollectionTimeListParams) {
  return useQuery({
    queryKey: collectionTimeKeys.list(params),
    queryFn: () => listCollectionTimes(params),
    placeholderData: keepPreviousData,
  })
}

/** The list is refetched, and so is everything about test items (their settings show the name). */
function refreshAfterChange(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: collectionTimeKeys.all })
  queryClient.invalidateQueries({ queryKey: testItemKeys.all })
}

export function useCreateCollectionTime() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createCollectionTime,
    onSuccess: () => refreshAfterChange(queryClient),
  })
}

export function useUpdateCollectionTime() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updateCollectionTime,
    onSuccess: () => refreshAfterChange(queryClient),
  })
}
