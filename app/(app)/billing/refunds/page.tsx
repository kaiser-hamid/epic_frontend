import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { RefundTable } from "@/modules/shared/billing/refund-only/components/refund-table"
import { refundListPermissions } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "Refunded list" }

export default function RefundedListPage() {
  return (
    <RequirePermission permission={refundListPermissions}>
      <PageHeader title="Refunded list" />
      <RefundTable />
    </RequirePermission>
  )
}
