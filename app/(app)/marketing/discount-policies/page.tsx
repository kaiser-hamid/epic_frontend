import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { DiscountPolicyList } from "@/modules/shared/billing/discount-policies/components/discount-policy-list"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "Discount Policies" }

export default function DiscountPoliciesPage() {
  return (
    <RequirePermission permission={SharedPermission.DiscountPolicyView}>
      <PageHeader
        title="Discount Policies"
        description="The discount table: each policy's percent per discount group. Changes apply to new bills only."
      />
      <DiscountPolicyList />
    </RequirePermission>
  )
}
