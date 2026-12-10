import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"
import { UrgentDeliveryItemList } from "@/modules/shared/test-catalog/urgent-delivery-items/components/urgent-delivery-item-list"

export const metadata: Metadata = { title: "Urgent Delivery" }

export default function UrgentDeliveryItemsPage() {
  return (
    <RequirePermission permission={SharedPermission.TestItemView}>
      <PageHeader
        title="Urgent Delivery"
        description="The charge a bill carries for its urgent tests: it must match the number of tests marked urgent. Each item is coded from its rate (50 Tk → DC050)."
      />
      <UrgentDeliveryItemList />
    </RequirePermission>
  )
}
