import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { OrderUpdateScreen } from "@/modules/shared/billing/order-update/components/order-update-screen"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "Order Update" }

export default function OrderUpdatePage() {
  return (
    <RequirePermission permission={SharedPermission.BillingUpdate}>
      <PageHeader title="Order Update" />
      <OrderUpdateScreen />
    </RequirePermission>
  )
}
