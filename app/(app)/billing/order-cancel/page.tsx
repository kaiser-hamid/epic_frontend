import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { OrderCancelScreen } from "@/modules/shared/billing/order-cancel/components/order-cancel-screen"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "Order Cancel" }

export default function OrderCancelPage() {
  return (
    <RequirePermission permission={SharedPermission.BillingCancel}>
      <PageHeader title="Order Cancel" />
      <OrderCancelScreen />
    </RequirePermission>
  )
}
