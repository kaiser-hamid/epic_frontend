"use client"

import {
  keepPreviousData,
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

import {
  collectLabSamples,
  findLabSampleCollection,
  listLabSamples,
  printLabSampleLabels,
  splitLabSample,
  type LabSampleListParams,
} from "@/modules/lab/samples/api"
import type { LabSampleCollection } from "@/modules/lab/samples/types"

export const labSampleKeys = {
  all: ["lab", "samples"] as const,
  lists: () => [...labSampleKeys.all, "list"] as const,
  list: (params: LabSampleListParams) =>
    [...labSampleKeys.lists(), params] as const,
  collections: () => [...labSampleKeys.all, "collection"] as const,
  collection: (invoiceNo: string | null) =>
    [...labSampleKeys.collections(), invoiceNo] as const,
}

/** A bill's Sample Collection screen, by invoice no; idle while none is loaded. */
export function useLabSampleCollection(invoiceNo: string | null) {
  return useQuery({
    queryKey: labSampleKeys.collection(invoiceNo),
    queryFn:
      invoiceNo === null ? skipToken : () => findLabSampleCollection(invoiceNo),
  })
}

/** Saves a response (the whole refreshed screen) as its bill's screen. */
function useSaveCollection() {
  const queryClient = useQueryClient()

  return (view: LabSampleCollection) =>
    queryClient.setQueryData(
      labSampleKeys.collection(view.invoice.invoice_no),
      view
    )
}

/**
 * Invoice or LAB No scan. An action rather than a query: each Enter asks the server again.
 * The result seeds the bill's screen cache, so loading it needs no second request.
 */
export function useFindLabSampleCollection() {
  const save = useSaveCollection()

  return useMutation({ mutationFn: findLabSampleCollection, onSuccess: save })
}

/**
 * The response replaces the screen without a refetch. On failure (a tube collected or the
 * bill changed meanwhile) the screen is refetched.
 */
export function useCollectLabSamples(invoiceNo: string, orderId: number) {
  const queryClient = useQueryClient()
  const save = useSaveCollection()

  return useMutation({
    mutationFn: ({
      sampleIds,
      idempotencyKey,
    }: {
      sampleIds: number[]
      idempotencyKey: string
    }) => collectLabSamples(orderId, sampleIds, idempotencyKey),
    onSuccess: (view) => {
      save(view)
      queryClient.invalidateQueries({ queryKey: labSampleKeys.lists() })
    },
    onError: () => {
      queryClient.invalidateQueries({
        queryKey: labSampleKeys.collection(invoiceNo),
      })
    },
  })
}

export function useSplitLabSample(invoiceNo: string) {
  const queryClient = useQueryClient()
  const save = useSaveCollection()

  return useMutation({
    mutationFn: ({
      sampleId,
      testIds,
    }: {
      sampleId: number
      testIds: number[]
    }) => splitLabSample(sampleId, testIds),
    onSuccess: (view) => {
      save(view)
      queryClient.invalidateQueries({ queryKey: labSampleKeys.lists() })
    },
    onError: () => {
      queryClient.invalidateQueries({
        queryKey: labSampleKeys.collection(invoiceNo),
      })
    },
  })
}

/**
 * Logs label prints. The response carries each printed label's new `label_print_count`, so the
 * next print of it asks for a reprint reason without a refetch.
 */
export function usePrintLabSampleLabels() {
  const save = useSaveCollection()

  return useMutation({ mutationFn: printLabSampleLabels, onSuccess: save })
}

export function useLabSamples(params: LabSampleListParams) {
  return useQuery({
    queryKey: labSampleKeys.list(params),
    queryFn: () => listLabSamples(params),
    placeholderData: keepPreviousData,
  })
}
