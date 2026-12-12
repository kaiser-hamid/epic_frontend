import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { DueCollectionScreen } from "@/modules/shared/billing/due-collection/components/due-collection-screen"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"

export const metadata: Metadata = { title: "Due Collection" }

export default function DueCollectionPage() {
  return (
    <RequirePermission permission={SharedPermission.BillingDueCollect}>
      <PageHeader title="Due Collection" />
      <DueCollectionScreen />
    </RequirePermission>
  )
}
