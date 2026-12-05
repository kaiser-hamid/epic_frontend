import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { DiscountApprovalTable } from "@/modules/shared/billing/invoices/components/discount-approval-table"
import { discountApprovalPermissions } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "Discount approvals" }

export default function DiscountApprovalsPage() {
  return (
    <RequirePermission permission={discountApprovalPermissions}>
      <PageHeader title="Discount approvals" />
      <DiscountApprovalTable />
    </RequirePermission>
  )
}
