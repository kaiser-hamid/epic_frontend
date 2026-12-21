"use client"

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"

import {
  createReportGroup,
  listReportGroups,
  updateReportGroup,
  type ReportGroupListParams,
} from "@/modules/shared/test-catalog/report-groups/api"
import { testItemKeys } from "@/modules/shared/test-catalog/queries"

export const reportGroupKeys = {
  all: ["shared", "report-groups"] as const,
  lists: () => [...reportGroupKeys.all, "list"] as const,
  list: (params: ReportGroupListParams) =>
    [...reportGroupKeys.lists(), params] as const,
}

export function useReportGroups(params: ReportGroupListParams) {
  return useQuery({
    queryKey: reportGroupKeys.list(params),
    queryFn: () => listReportGroups(params),
    placeholderData: keepPreviousData,
  })
}

/** The list is refetched, and so is everything about test items (their settings show the name). */
function refreshAfterChange(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: reportGroupKeys.all })
  queryClient.invalidateQueries({ queryKey: testItemKeys.all })
}

export function useCreateReportGroup() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createReportGroup,
    onSuccess: () => refreshAfterChange(queryClient),
  })
}

export function useUpdateReportGroup() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updateReportGroup,
    onSuccess: () => refreshAfterChange(queryClient),
  })
}
