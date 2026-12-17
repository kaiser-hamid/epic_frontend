import { z } from "zod"

import type { DiscountPolicy } from "@/modules/shared/billing/discount-policies/types"
import {
  DiscountGroup,
  type DiscountGroup as DiscountGroupValue,
} from "@/modules/shared/test-catalog/enums"

/** The discount groups in table order (the rate inputs' order). */
export const discountGroups = Object.values(DiscountGroup)

/** A percent, up to two decimals; empty (`undefined`) = not discounted. */
const rate = z
  .number({ error: "Enter a number." })
  .min(0, "At least 0%.")
  .max(100, "At most 100%.")
  .optional()

/**
 * A discount policy edit: the rate per discount group and the status, nothing else. A custom
 * policy has no rates (its inputs are locked); the backend also keeps General Patient active.
 */
export const discountPolicySchema = z.object({
  rates: z.object(
    Object.fromEntries(discountGroups.map((group) => [group, rate])) as Record<
      DiscountGroupValue,
      typeof rate
    >
  ),
  is_active: z.boolean(),
})

export type DiscountPolicyValues = z.infer<typeof discountPolicySchema>

/** The edit form's values for a saved policy: a group not discounted (0%) shows empty. */
export function discountPolicyValues(
  policy: DiscountPolicy
): DiscountPolicyValues {
  const rates = Object.fromEntries(
    policy.rates.map((rate) => [
      rate.discount_group,
      rate.discount_percent === 0 ? undefined : rate.discount_percent,
    ])
  ) as DiscountPolicyValues["rates"]

  return { rates, is_active: policy.is_active }
}
