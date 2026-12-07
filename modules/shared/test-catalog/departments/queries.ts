"use client"

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"

import {
  createDepartment,
  listDepartments,
  updateDepartment,
  type DepartmentListParams,
} from "@/modules/shared/test-catalog/departments/api"
import { testItemKeys } from "@/modules/shared/test-catalog/queries"

export const departmentKeys = {
  all: ["shared", "departments"] as const,
  lists: () => [...departmentKeys.all, "list"] as const,
  list: (params: DepartmentListParams) =>
    [...departmentKeys.lists(), params] as const,
}

export function useDepartments(params: DepartmentListParams) {
  return useQuery({
    queryKey: departmentKeys.list(params),
    queryFn: () => listDepartments(params),
    placeholderData: keepPreviousData,
  })
}

/**
 * The department list is refetched, and so is everything about test items: a rename is copied to
 * their department name, and the test item form's department options follow the status.
 */
function refreshAfterChange(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: departmentKeys.all })
  queryClient.invalidateQueries({ queryKey: testItemKeys.all })
}

export function useCreateDepartment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createDepartment,
    onSuccess: () => refreshAfterChange(queryClient),
  })
}

export function useUpdateDepartment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updateDepartment,
    onSuccess: () => refreshAfterChange(queryClient),
  })
}
