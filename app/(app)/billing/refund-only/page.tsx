import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { RefundScreen } from "@/modules/shared/billing/refund-only/components/refund-screen"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "Refund Only" }

export default function RefundOnlyPage() {
  return (
    <RequirePermission permission={SharedPermission.BillingRefund}>
      <PageHeader title="Refund Only" />
      <RefundScreen />
    </RequirePermission>
  )
}
