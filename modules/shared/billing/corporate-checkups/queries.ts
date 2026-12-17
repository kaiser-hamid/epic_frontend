"use client"

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"

import {
  createCheckupCompany,
  createCheckupGroup,
  createCorporateEmployee,
  deleteCorporateEmployee,
  downloadCorporateEmployeeTemplate,
  getCheckupCompany,
  getCheckupGroup,
  importCorporateEmployees,
  listCheckupCompanies,
  listCheckupGroups,
  listCorporateEmployees,
  updateCheckupCompany,
  updateCheckupGroup,
  updateCorporateEmployee,
  type CheckupCompanyListParams,
  type CheckupGroupListParams,
  type CorporateEmployeeListParams,
} from "@/modules/shared/billing/corporate-checkups/api"
import type {
  CheckupCompany,
  CheckupGroup,
} from "@/modules/shared/billing/corporate-checkups/types"
import { discountReferenceKeys } from "@/modules/shared/billing/discount-references/queries"

export const checkupCompanyKeys = {
  all: ["shared", "corporate-checkups"] as const,
  lists: () => [...checkupCompanyKeys.all, "list"] as const,
  list: (params: CheckupCompanyListParams) =>
    [...checkupCompanyKeys.lists(), params] as const,
  detail: (id: number) => [...checkupCompanyKeys.all, "detail", id] as const,
  /** Everything under one company: its groups and employees. */
  company: (companyId: number) =>
    [...checkupCompanyKeys.all, "company", companyId] as const,
  groups: (companyId: number, params: CheckupGroupListParams = {}) =>
    [...checkupCompanyKeys.company(companyId), "groups", params] as const,
  group: (companyId: number, groupId: number) =>
    [...checkupCompanyKeys.company(companyId), "group", groupId] as const,
  employees: (companyId: number) =>
    [...checkupCompanyKeys.company(companyId), "employees"] as const,
  employeeList: (companyId: number, params: CorporateEmployeeListParams) =>
    [...checkupCompanyKeys.employees(companyId), params] as const,
  /** Prefix of the group form's live quotes (see `PackageEndpoints`). */
  groupQuotes: () => [...checkupCompanyKeys.all, "group-quote"] as const,
}

export function useCheckupCompanies(params: CheckupCompanyListParams) {
  return useQuery({
    queryKey: checkupCompanyKeys.list(params),
    queryFn: () => listCheckupCompanies(params),
    placeholderData: keepPreviousData,
  })
}

export function useCheckupCompany(id: number) {
  return useQuery({
    queryKey: checkupCompanyKeys.detail(id),
    queryFn: () => getCheckupCompany(id),
  })
}

/**
 * The company lists (here and Discount Beneficiaries > Corporates, the same records) are
 * refetched, and the company page's counts with them.
 */
function refreshCompanies(queryClient: QueryClient, companyId?: number) {
  queryClient.invalidateQueries({ queryKey: checkupCompanyKeys.lists() })
  queryClient.invalidateQueries({ queryKey: discountReferenceKeys.all })
  if (companyId !== undefined) {
    queryClient.invalidateQueries({
      queryKey: checkupCompanyKeys.detail(companyId),
    })
  }
}

export function useCreateCheckupCompany() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createCheckupCompany,
    onSuccess: () => refreshCompanies(queryClient),
  })
}

export function useUpdateCheckupCompany() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updateCheckupCompany,
    onSuccess: (saved: CheckupCompany) => {
      refreshCompanies(queryClient, saved.id)
    },
  })
}

export function useCheckupGroups(
  companyId: number,
  params: CheckupGroupListParams = {}
) {
  return useQuery({
    queryKey: checkupCompanyKeys.groups(companyId, params),
    queryFn: () => listCheckupGroups(companyId, params),
  })
}

export function useCheckupGroup(companyId: number, groupId: number) {
  return useQuery({
    queryKey: checkupCompanyKeys.group(companyId, groupId),
    queryFn: () => getCheckupGroup(companyId, groupId),
  })
}

/** Everything of the company is refetched (its groups, its employees' group names), and its counts. */
function refreshCompany(queryClient: QueryClient, companyId: number) {
  queryClient.invalidateQueries({
    queryKey: checkupCompanyKeys.company(companyId),
  })
  refreshCompanies(queryClient, companyId)
}

function refreshAfterGroupChange(
  queryClient: QueryClient,
  saved: CheckupGroup
) {
  refreshCompany(queryClient, saved.corporate_id)
  queryClient.setQueryData(
    checkupCompanyKeys.group(saved.corporate_id, saved.id),
    saved
  )
}

export function useCreateCheckupGroup() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createCheckupGroup,
    onSuccess: (saved) => refreshAfterGroupChange(queryClient, saved),
  })
}

export function useUpdateCheckupGroup() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updateCheckupGroup,
    onSuccess: (saved) => refreshAfterGroupChange(queryClient, saved),
  })
}

export function useCorporateEmployees(
  companyId: number,
  params: CorporateEmployeeListParams
) {
  return useQuery({
    queryKey: checkupCompanyKeys.employeeList(companyId, params),
    queryFn: () => listCorporateEmployees(companyId, params),
    placeholderData: keepPreviousData,
  })
}

export function useCreateCorporateEmployee() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createCorporateEmployee,
    onSuccess: (saved) => refreshCompany(queryClient, saved.corporate_id),
  })
}

export function useUpdateCorporateEmployee() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updateCorporateEmployee,
    onSuccess: (saved) => refreshCompany(queryClient, saved.corporate_id),
  })
}

export function useDeleteCorporateEmployee() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deleteCorporateEmployee,
    onSuccess: (_, { companyId }) => refreshCompany(queryClient, companyId),
  })
}

export function useImportCorporateEmployees() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: importCorporateEmployees,
    onSuccess: (_, { companyId }) => refreshCompany(queryClient, companyId),
  })
}

export function useDownloadCorporateEmployeeTemplate() {
  return useMutation({ mutationFn: downloadCorporateEmployeeTemplate })
}
