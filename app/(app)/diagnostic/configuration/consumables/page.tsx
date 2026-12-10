import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"
import { ConsumableList } from "@/modules/shared/test-catalog/consumables/components/consumable-list"

export const metadata: Metadata = { title: "Consumables" }

export default function ConsumablesPage() {
  return (
    <RequirePermission permission={SharedPermission.TestItemView}>
      <PageHeader
        title="Consumables"
        description="The needles, tubes and containers a bill's Add Vacuette adds. Each is coded from its type (CNT for containers, NDL for needles); only one needle and one butterfly needle can be active at a time."
      />
      <ConsumableList />
    </RequirePermission>
  )
}
