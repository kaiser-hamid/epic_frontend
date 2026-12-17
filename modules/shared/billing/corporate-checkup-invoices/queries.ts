"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import {
  createCorporateCheckupInvoice,
  getCheckupEmployee,
  listCheckupCompanyOptions,
  searchCheckupEmployees,
} from "@/modules/shared/billing/corporate-checkup-invoices/api"
import { checkupCompanyKeys } from "@/modules/shared/billing/corporate-checkups/queries"
import { invoiceKeys } from "@/modules/shared/billing/invoices/queries"
import type { Invoice } from "@/modules/shared/billing/invoices/types"
import { patientKeys } from "@/modules/shared/patient/queries"

const checkupInvoiceKeys = {
  all: ["shared", "corporate-checkup-invoices"] as const,
  companies: () => [...checkupInvoiceKeys.all, "companies"] as const,
  employees: () => [...checkupInvoiceKeys.all, "employees"] as const,
  employeeSearch: (corporateId: number, search: string) =>
    [...checkupInvoiceKeys.employees(), "search", corporateId, search] as const,
  employee: (id: number) =>
    [...checkupInvoiceKeys.employees(), "detail", id] as const,
}

/** The company picker's list. */
export function useCheckupCompanyOptions() {
  return useQuery({
    queryKey: checkupInvoiceKeys.companies(),
    queryFn: listCheckupCompanyOptions,
    staleTime: 60_000,
  })
}

/** The employee lookup: runs only for a picked company and a typed term (on Enter). */
export function useCheckupEmployeeSearch(
  corporateId: number | undefined,
  search: string
) {
  return useQuery({
    queryKey: checkupInvoiceKeys.employeeSearch(corporateId ?? 0, search),
    queryFn: () => searchCheckupEmployees(corporateId ?? 0, search),
    enabled: corporateId !== undefined && search !== "",
  })
}

/** The picked employee in full (their group's lines and totals at today's rates). */
export function useCheckupEmployee(id: number | undefined) {
  return useQuery({
    queryKey: checkupInvoiceKeys.employee(id ?? 0),
    queryFn: () => getCheckupEmployee(id ?? 0),
    enabled: id !== undefined,
  })
}

/**
 * A saved bill is cached; bill, patient and employee lists refetch (the employee is now checked
 * up, on this screen and on Marketing's).
 */
export function useCreateCorporateCheckupInvoice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createCorporateCheckupInvoice,
    onSuccess: (record: Invoice) => {
      queryClient.setQueryData(invoiceKeys.detail(record.id), record)
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
      queryClient.invalidateQueries({ queryKey: patientKeys.all })
      queryClient.invalidateQueries({
        queryKey: checkupInvoiceKeys.employees(),
      })
      queryClient.invalidateQueries({ queryKey: checkupCompanyKeys.all })
    },
  })
}

/** After a refusal the employee's state is fetched again (a bill saved elsewhere, a group changed). */
export function useRefreshCheckupEmployees() {
  const queryClient = useQueryClient()
  return () =>
    queryClient.invalidateQueries({ queryKey: checkupInvoiceKeys.employees() })
}
