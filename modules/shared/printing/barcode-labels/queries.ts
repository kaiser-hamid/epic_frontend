"use client"

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

import {
  createBarcodeLabel,
  deleteBarcodeLabel,
  listBarcodeLabels,
  updateBarcodeLabel,
  type BarcodeLabelListParams,
} from "@/modules/shared/printing/barcode-labels/api"

export const barcodeLabelKeys = {
  all: ["shared", "barcode-labels"] as const,
  lists: () => [...barcodeLabelKeys.all, "list"] as const,
  list: (params: BarcodeLabelListParams) =>
    [...barcodeLabelKeys.lists(), params] as const,
}

export function useBarcodeLabels(params: BarcodeLabelListParams) {
  return useQuery({
    queryKey: barcodeLabelKeys.list(params),
    queryFn: () => listBarcodeLabels(params),
    placeholderData: keepPreviousData,
  })
}

function useRefreshAfterChange() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: barcodeLabelKeys.all })
}

export function useCreateBarcodeLabel() {
  const refresh = useRefreshAfterChange()
  return useMutation({ mutationFn: createBarcodeLabel, onSuccess: refresh })
}

export function useUpdateBarcodeLabel() {
  const refresh = useRefreshAfterChange()
  return useMutation({ mutationFn: updateBarcodeLabel, onSuccess: refresh })
}

export function useDeleteBarcodeLabel() {
  const refresh = useRefreshAfterChange()
  return useMutation({ mutationFn: deleteBarcodeLabel, onSuccess: refresh })
}
