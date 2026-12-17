import { apiClient } from "@/lib/api-client"
import type {
  ListParams,
  PaginatedResponse,
  ResourceResponse,
} from "@/lib/api-types"
import {
  discountGroups,
  type DiscountPolicyValues,
} from "@/modules/shared/billing/discount-policies/schemas"
import type {
  DiscountPolicy,
  DiscountPolicyFilters,
} from "@/modules/shared/billing/discount-policies/types"

const basePath = "/api/billing/discount-policies"

export type DiscountPolicyListParams = Omit<
  ListParams,
  "filter" | "include" | "sort"
> & {
  filter?: DiscountPolicyFilters
}

/** Marketing > Discount Policies, in discount table order. */
export async function listDiscountPolicies(
  params: DiscountPolicyListParams
): Promise<PaginatedResponse<DiscountPolicy>> {
  const response = await apiClient.get<PaginatedResponse<DiscountPolicy>>(
    basePath,
    { params }
  )
  return response.data
}

/**
 * Form values → body (PUT): every discount group's percent (null = not discounted) and the
 * status, the only two things edited. A custom policy's rates are always null.
 */
export function toDiscountPolicyPayload(
  values: DiscountPolicyValues,
  isCustom: boolean
) {
  return {
    rates: Object.fromEntries(
      discountGroups.map((group) => [
        group,
        isCustom ? null : (values.rates[group] ?? null),
      ])
    ),
    is_active: values.is_active,
  }
}

export type UpdateDiscountPolicyInput = {
  policy: DiscountPolicy
  values: DiscountPolicyValues
}

/** Applies to bills saved from now on; saved bills keep the policy they used. */
export async function updateDiscountPolicy({
  policy,
  values,
}: UpdateDiscountPolicyInput): Promise<DiscountPolicy> {
  const response = await apiClient.put<ResourceResponse<DiscountPolicy>>(
    `${basePath}/${policy.id}`,
    toDiscountPolicyPayload(values, policy.is_custom)
  )
  return response.data.data
}
