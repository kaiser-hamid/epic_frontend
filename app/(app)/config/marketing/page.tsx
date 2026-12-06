import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { DiscountReferenceLists } from "@/modules/shared/billing/discount-references/components/discount-reference-lists"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "Marketing" }

export default function MarketingPage() {
  return (
    <RequirePermission permission={SharedPermission.DiscountReferenceView}>
      <PageHeader
        title="Marketing"
        description="The lists a discount is given for: the cashier picks an active entry on the bill."
      />
      <DiscountReferenceLists />
    </RequirePermission>
  )
}
