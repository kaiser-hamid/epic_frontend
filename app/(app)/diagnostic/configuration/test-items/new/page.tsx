import type { Metadata } from "next"

import { PageHeader } from "@/components/page-header"
import { SharedPermission } from "@/modules/shared/rbac/permissions"
import { RequirePermission } from "@/modules/shared/rbac/require-permission"
import { CreateTestItemForm } from "@/modules/shared/test-catalog/test-items/components/test-item-form"

export const metadata: Metadata = { title: "New exam" }

export default function NewTestItemPage() {
  return (
    <RequirePermission permission={SharedPermission.TestItemCreate}>
      <PageHeader
        title="New exam"
        description="The code and kind cannot be changed once saved."
      />
      <CreateTestItemForm />
    </RequirePermission>
  )
}
