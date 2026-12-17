"use client"

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

import {
  listDiscountPolicies,
  updateDiscountPolicy,
  type DiscountPolicyListParams,
} from "@/modules/shared/billing/discount-policies/api"
import { healthPackageKeys } from "@/modules/shared/billing/health-packages/queries"
import { invoiceKeys } from "@/modules/shared/billing/invoices/queries"

export const discountPolicyKeys = {
  all: ["shared", "discount-policies"] as const,
  lists: () => [...discountPolicyKeys.all, "list"] as const,
  list: (params: DiscountPolicyListParams) =>
    [...discountPolicyKeys.lists(), params] as const,
}

export function useDiscountPolicies(params: DiscountPolicyListParams) {
  return useQuery({
    queryKey: discountPolicyKeys.list(params),
    queryFn: () => listDiscountPolicies(params),
    placeholderData: keepPreviousData,
  })
}

/**
 * After an edit the list is refetched, and so are the bill form's patient types (they carry the
 * policies and their rates) and the health packages (their discount follows today's rates).
 */
export function useUpdateDiscountPolicy() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updateDiscountPolicy,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: discountPolicyKeys.lists() })
      queryClient.invalidateQueries({ queryKey: invoiceKeys.patientTypes() })
      queryClient.invalidateQueries({ queryKey: healthPackageKeys.all })
    },
  })
}
