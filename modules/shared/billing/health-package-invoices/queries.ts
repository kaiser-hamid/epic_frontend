"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import {
  createHealthPackageInvoice,
  getHealthPackageInvoiceDefaults,
  listBillableHealthPackages,
} from "@/modules/shared/billing/health-package-invoices/api"
import { invoiceKeys } from "@/modules/shared/billing/invoices/queries"
import type { Invoice } from "@/modules/shared/billing/invoices/types"
import type { Gender } from "@/modules/shared/patient/enums"
import { patientKeys } from "@/modules/shared/patient/queries"

const healthPackageInvoiceKeys = {
  all: ["shared", "health-package-invoices"] as const,
  packages: (gender: Gender | null) =>
    [...healthPackageInvoiceKeys.all, "packages", gender] as const,
  defaults: () => [...healthPackageInvoiceKeys.all, "defaults"] as const,
}

/** The packages offered for the patient's gender (all, until it is known). */
export function useBillableHealthPackages(gender: Gender | null) {
  return useQuery({
    queryKey: healthPackageInvoiceKeys.packages(gender),
    queryFn: () => listBillableHealthPackages(gender),
    staleTime: 60_000,
  })
}

export function useHealthPackageInvoiceDefaults() {
  return useQuery({
    queryKey: healthPackageInvoiceKeys.defaults(),
    queryFn: getHealthPackageInvoiceDefaults,
    staleTime: 5 * 60_000,
  })
}

/** A saved bill is cached; bill and patient lists refetch. */
export function useCreateHealthPackageInvoice() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createHealthPackageInvoice,
    onSuccess: (record: Invoice) => {
      queryClient.setQueryData(invoiceKeys.detail(record.id), record)
      queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() })
      queryClient.invalidateQueries({ queryKey: patientKeys.all })
    },
  })
}
